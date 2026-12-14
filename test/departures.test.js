import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DEVICE_POLL_FREQUENCIES, validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, createPoller, DEVICE_BLUEPRINTS } from '../src/devices/index.js';
import { DEPARTURE_SOON_TRIGGER, departures } from '../src/devices/departures.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { NEXT_DEPARTURES_WIDGET, WIDGETS } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { createFeedStore } from '../src/gtfs.js';
import { feedZip } from './fixtures.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const now = Date.UTC(2027, 2, 1, 6, 0, 0);
const zip = feedZip();
const makeStore = () =>
  createFeedStore({ fetchImpl: async () => ({ ok: true, arrayBuffer: async () => zip }) });
const config = normalizeConfig({ origin: 'London', destination: 'Paris', soon_minutes: 120 });

test('the device carries every mandatory feature field and a stable external id', () => {
  const gladys = createFakeGladys();
  const [device] = buildDiscoveredDevices(gladys, config);
  assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(device.external_id, departures.deviceExternalId(gladys));
  for (const f of device.features) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(f[key], undefined, `${f.external_id}.${key}`);
    }
  }
  assert.equal(DEVICE_BLUEPRINTS.length, 1);
});

test('onPoll publishes the states and fires departure_soon once per train', async () => {
  const gladys = createFakeGladys();
  const feedStore = makeStore();
  await departures.onPoll(gladys, config, { feedStore, now });
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const event = gladys.fake.sceneEvents[0];
  assert.equal(event.key, DEPARTURE_SOON_TRIGGER);
  assert.equal(event.data.train, '9002');
  assert.equal(event.data.minutes, 91);
  // Declared variables only.
  const declared = manifest.scene_triggers[0].variables.map((v) => v.key);
  for (const key of Object.keys(event.data).filter((k) => k !== 'device')) {
    assert.ok(declared.includes(key), `${key} is declared`);
  }
  await departures.onPoll(gladys, config, { feedStore, now: now + 60_000 });
  assert.equal(gladys.fake.sceneEvents.length, 1, 'same train, no second event');
  assert.ok(gladys.fake.states.length >= 2);
});

test('onPoll stays quiet outside the alert window', async () => {
  const gladys = createFakeGladys();
  await departures.onPoll(gladys, { ...config, soon_minutes: 10 }, { feedStore: makeStore(), now });
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('the poller honours the refresh interval', async () => {
  const gladys = createFakeGladys();
  const feedStore = makeStore();
  const poll = createPoller();
  const [device] = buildDiscoveredDevices(gladys, config);
  assert.equal(await poll(gladys, device, config, { feedStore, now }), true);
  assert.equal(await poll(gladys, device, config, { feedStore, now: now + 60_000 }), false);
  assert.equal(await poll(gladys, device, config, { feedStore, now: now + 300_000 }), true);
  assert.equal(await poll(gladys, { external_id: 'other' }, config, { feedStore }), false);
});

test('the test_feed action answers in four languages', async () => {
  const gladys = createFakeGladys();
  const message = await departures.actions.test_feed(gladys, { config, feedStore: makeStore() });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.ok(message[lang]);
  }
});

test('scene actions return the declared outputs', async () => {
  const gladys = createFakeGladys();
  const feedStore = makeStore();
  const out = await SCENE_ACTIONS.get_next_departure(gladys, {
    fields: {},
    config,
    feedStore,
    now,
  });
  assert.equal(out.found, true);
  assert.equal(out.train, '9002');
  const declared = manifest.scene_actions
    .find((a) => a.key === 'get_next_departure')
    .outputs.map((o) => o.key);
  assert.deepEqual(Object.keys(out).sort(), [...declared].sort());
  const custom = await SCENE_ACTIONS.get_next_departure(gladys, {
    fields: { origin: 'Paris', destination: 'Brussels' },
    config,
    feedStore,
    now,
  });
  assert.equal(custom.train, '9100');
  const none = await SCENE_ACTIONS.get_next_departure(gladys, {
    fields: { origin: 'Brussels', destination: 'Paris' },
    config,
    feedStore,
    now,
  });
  assert.equal(none.found, false);
  let refreshed = false;
  const result = await SCENE_ACTIONS.refresh_timetable(gladys, {
    feedStore,
    refresh: async () => {
      refreshed = true;
    },
  });
  assert.deepEqual(result, { refreshed: true });
  assert.ok(refreshed);
});

test('the widget content is valid, and handles empty and failing timetables', async () => {
  const gladys = createFakeGladys();
  const widget = WIDGETS[NEXT_DEPARTURES_WIDGET];
  const content = await widget.get(gladys, { config, feedStore: makeStore(), now });
  assert.deepEqual(validateWidgetContent(content), []);
  assert.ok(content.components.some((c) => c.type === 'card-list'));

  const empty = await widget.get(gladys, {
    config: { ...config, origin: 'Brussels', destination: 'Paris' },
    feedStore: makeStore(),
    now,
  });
  assert.deepEqual(validateWidgetContent(empty), []);

  const broken = await widget.get(gladys, {
    config,
    feedStore: createFeedStore({ fetchImpl: async () => ({ ok: false, status: 503 }) }),
    now,
  });
  assert.deepEqual(validateWidgetContent(broken), []);

  const toast = await widget.action(gladys, { actionKey: 'refresh', feedStore: makeStore() });
  assert.ok(toast.en);
  await assert.rejects(
    widget.action(gladys, { actionKey: 'nope', feedStore: makeStore() }),
    /Unknown/,
  );
});
