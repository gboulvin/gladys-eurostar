// -----------------------------------------------------------------------------
// Device: the next Eurostar departure of the configured route.
//
// One device for the whole integration, with a fixed platform id: the route
// (origin, destination) lives in the config, so changing it never creates a new
// device nor orphans its history.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { nextDepartures } from '../gtfs.js';

const DEVICE_TYPE = 'next-departure';
const PLATFORM_DEVICE_ID = 'route';
export const DEPARTURE_SOON_TRIGGER = 'departure_soon';

const logger = createLogger({ name: DEVICE_TYPE });

const FEATURE = { MINUTES: 'minutes-until-departure', NEXT: 'next-departure' };

// Trips already announced by the trigger, so one train fires one event.
const announced = new Set();

// One formatter per time zone, built once and reused: each holds native memory
// the garbage collector does not see, so one per call grows the container's
// memory.
const timeFormatters = new Map();

/** Format an instant as "HH:MM" in a time zone. */
export function formatTime(epochMs, timeZone = 'Europe/Paris') {
  let formatter = timeFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    timeFormatters.set(timeZone, formatter);
  }
  return formatter.format(new Date(epochMs));
}

export const departures = {
  key: DEVICE_TYPE,

  deviceExternalId(gladys) {
    return gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID).device;
  },

  buildDevice(gladys) {
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    return {
      name: 'Eurostar next departure',
      external_id: ids.device,
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        {
          name: 'Minutes until departure',
          external_id: ids.feature(FEATURE.MINUTES),
          category: DEVICE_FEATURE_CATEGORIES.DURATION,
          type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
          unit: DEVICE_FEATURE_UNITS.MINUTES,
          min: 0,
          max: 10080,
          read_only: true,
          has_feedback: false,
          keep_history: false,
        },
        {
          name: 'Next departure',
          external_id: ids.feature(FEATURE.NEXT),
          category: DEVICE_FEATURE_CATEGORIES.TEXT,
          type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
          min: 0,
          max: 0,
          read_only: true,
          has_feedback: false,
          keep_history: false,
        },
      ],
    };
  },

  actions: {
    async test_feed(gladys, { config, feedStore }) {
      const feed = await feedStore.get();
      const [next] = nextDepartures(feed, { ...routeOf(config), limit: 1 });
      return next
        ? {
            en: `Timetable OK: next train ${next.number} at ${formatTime(next.departure)} (${next.origin} → ${next.destination}).`,
            fr: `Horaires OK : prochain train ${next.number} à ${formatTime(next.departure)} (${next.origin} → ${next.destination}).`,
            de: `Fahrplan OK: nächster Zug ${next.number} um ${formatTime(next.departure)} (${next.origin} → ${next.destination}).`,
            es: `Horarios OK: próximo tren ${next.number} a las ${formatTime(next.departure)} (${next.origin} → ${next.destination}).`,
          }
        : {
            en: 'Timetable OK, but no upcoming train on this route.',
            fr: 'Horaires OK, mais aucun train à venir sur ce trajet.',
            de: 'Fahrplan OK, aber kein bevorstehender Zug auf dieser Strecke.',
            es: 'Horarios OK, pero no hay trenes próximos en este trayecto.',
          };
    },
  },

  sceneTriggers: [DEPARTURE_SOON_TRIGGER],

  /**
   * Refresh the two states and fire `departure_soon` once per train, when it
   * enters the configured window.
   */
  async onPoll(gladys, config, { feedStore, now = Date.now() }) {
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    const feed = await feedStore.get();
    const [next] = nextDepartures(feed, { ...routeOf(config), now, limit: 1 });
    if (!next) {
      logger.info('No upcoming train on this route');
      await gladys.publishState(ids.feature(FEATURE.NEXT), { text: '-' });
      return;
    }
    const minutes = Math.max(0, Math.round((next.departure - now) / 60_000));
    await gladys.publishStates([
      { device_feature_external_id: ids.feature(FEATURE.MINUTES), state: minutes },
      {
        device_feature_external_id: ids.feature(FEATURE.NEXT),
        text: describe(next),
      },
    ]);
    if (minutes <= config.soon_minutes && !announced.has(`${next.trip}@${next.departure}`)) {
      announced.add(`${next.trip}@${next.departure}`);
      await gladys.publishSceneEvent(DEPARTURE_SOON_TRIGGER, {
        device: ids.device,
        train: next.number,
        origin: next.origin,
        destination: next.destination,
        departure_time: formatTime(next.departure),
        minutes,
      });
    }
  },
};

export function routeOf(config) {
  return { origin: config.origin, destination: config.destination || undefined };
}

export function describe(train) {
  return `${formatTime(train.departure)} · ${train.number} → ${train.destination}`;
}
