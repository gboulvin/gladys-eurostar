// -----------------------------------------------------------------------------
// Dashboard widget: the next Eurostar departures of the configured route.
// Content is declarative (see the SDK README, "Dashboard widgets").
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { nextDepartures } from './gtfs.js';
import { formatTime, routeOf } from './devices/departures.js';

const logger = createLogger({ name: 'widgets' });

export const NEXT_DEPARTURES_WIDGET = 'next_departures';
const ACTIONS = { REFRESH: 'refresh' };

export const WIDGETS = {
  [NEXT_DEPARTURES_WIDGET]: {
    async get(gladys, { config, feedStore, now = Date.now() }) {
      logger.debug(`onWidgetGet <- ${NEXT_DEPARTURES_WIDGET}`);
      let trains;
      try {
        trains = nextDepartures(await feedStore.get(), { ...routeOf(config), now, limit: 4 });
      } catch (err) {
        logger.error('Widget timetable failed', err);
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'status',
              items: [
                {
                  label: { en: 'Timetable', fr: 'Horaires', de: 'Fahrplan', es: 'Horarios' },
                  value: {
                    en: 'Unavailable',
                    fr: 'Indisponible',
                    de: 'Nicht verfügbar',
                    es: 'No disponible',
                  },
                  color: WIDGET_COLORS.DANGER,
                },
              ],
            },
          ],
        };
      }
      if (trains.length === 0) {
        return {
          ttl_seconds: 300,
          components: [
            {
              type: 'text',
              text: {
                en: 'No upcoming train on this route.',
                fr: 'Aucun train à venir sur ce trajet.',
                de: 'Kein bevorstehender Zug auf dieser Strecke.',
                es: 'No hay trenes próximos en este trayecto.',
              },
            },
          ],
        };
      }
      return {
        ttl_seconds: 60,
        components: [
          {
            type: 'text',
            variant: 'heading',
            text: `${trains[0].origin} → ${trains[0].destination}`,
          },
          {
            type: 'card-list',
            items: trains.map((train) => ({
              title: `${formatTime(train.departure)} · ${train.number}`,
              subtitle: `${train.origin} → ${train.destination}`,
              badge: {
                text: `${Math.max(0, Math.round((train.departure - now) / 60_000))} min`,
                color: WIDGET_COLORS.PRIMARY,
              },
            })),
          },
          {
            type: 'button',
            label: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH },
          },
        ],
      };
    },

    async action(gladys, { actionKey, feedStore }) {
      logger.info(`onWidgetAction <- ${NEXT_DEPARTURES_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await feedStore.get({ force: true });
        return {
          en: 'Timetable refreshed.',
          fr: 'Horaires actualisés.',
          de: 'Fahrplan aktualisiert.',
          es: 'Horarios actualizados.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
