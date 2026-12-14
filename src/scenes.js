// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the manifest `key`.
// Fields arrive resolved; the resolved object carries the declared outputs.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { nextDepartures } from './gtfs.js';
import { formatTime, routeOf } from './devices/departures.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Look up the next train of a route (the configured one by default).
  async get_next_departure(gladys, { fields, config, feedStore, now = Date.now() }) {
    logger.info('Scene action get_next_departure');
    const route = fields.origin
      ? { origin: fields.origin, destination: fields.destination || undefined }
      : routeOf(config);
    const feed = await feedStore.get();
    const [next] = nextDepartures(feed, { ...route, now, limit: 1 });
    if (!next) {
      return { found: false, train: '', departure_time: '', minutes: 0 };
    }
    return {
      found: true,
      train: next.number,
      departure_time: formatTime(next.departure),
      minutes: Math.max(0, Math.round((next.departure - now) / 60_000)),
    };
  },

  // Force a timetable download and a refresh of the device.
  async refresh_timetable(gladys, { feedStore, refresh }) {
    logger.info('Scene action refresh_timetable');
    await feedStore.get({ force: true });
    await refresh?.();
    return { refreshed: true };
  },
};
