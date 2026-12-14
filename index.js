// -----------------------------------------------------------------------------
// Entry point of the Eurostar integration: SDK wiring only. Handlers are
// registered BEFORE connect(); the logic lives in src/.
// -----------------------------------------------------------------------------

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { createFeedStore } from './src/gtfs.js';
import { DEVICE_BLUEPRINTS, buildDiscoveredDevices, createPoller } from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
let config = normalizeConfig();

// The timetable is cached on /data, the only writable volume of the container.
const CACHE_DIR = '/data';
const CACHE_FILE = `${CACHE_DIR}/eurostar-gtfs.zip`;
const feedStore = createFeedStore({
  readFile: () => readFile(CACHE_FILE),
  writeFile: async (zip) => {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(CACHE_FILE, zip);
  },
});

const pollDevice = createPoller();
const pollAll = () =>
  Promise.all(
    buildDiscoveredDevices(gladys, config).map((device) =>
      pollDevice(gladys, device, { ...config, poll_frequency: 0 }, { feedStore }),
    ),
  );

gladys.onScanRequest(async () => {
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
});

gladys.onPoll(async (device) => {
  if (!(await pollDevice(gladys, device, config, { feedStore }))) {
    logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
  }
});

// Manifest actions (buttons of the Configuration screen).
for (const blueprint of DEVICE_BLUEPRINTS) {
  for (const [actionKey, handler] of Object.entries(blueprint.actions ?? {})) {
    gladys.onAction(actionKey, () => handler(gladys, { config, feedStore }));
  }
}

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) =>
    handler(gladys, { fields, config, feedStore, refresh: pollAll }),
  );
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config, feedStore }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config, feedStore }),
  );
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  refreshWidgets(gladys);
});

gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
    refreshWidgets(gladys);
    // Application-level status: is the online timetable reachable?
    await feedStore.get();
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Could not load the Eurostar timetable, check the integration logs.',
        fr: "Impossible de charger les horaires Eurostar, consultez les logs de l'intégration.",
        de: 'Eurostar-Fahrplan konnte nicht geladen werden, siehe Logs der Integration.',
        es: 'No se pudieron cargar los horarios de Eurostar, consulte los logs de la integración.',
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Eurostar integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
