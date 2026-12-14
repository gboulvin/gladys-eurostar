// -----------------------------------------------------------------------------
// Device registry: one blueprint per device type (src/devices/<type>.js), each
// exposing key, deviceExternalId, buildDevice, onPoll, actions, sceneTriggers.
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { departures } from './departures.js';

export const DEVICE_BLUEPRINTS = [departures];

// Every scene trigger key the devices fire: each one must be declared in the
// manifest `scene_triggers` field, or the core answers 404 (see the tests).
export const SCENE_TRIGGER_KEYS = DEVICE_BLUEPRINTS.flatMap((bp) => bp.sceneTriggers ?? []);

export function buildDiscoveredDevices(gladys, config) {
  return DEVICE_BLUEPRINTS.map((bp) => bp.buildDevice(gladys, config));
}

export function findBlueprintByDevice(gladys, device) {
  return DEVICE_BLUEPRINTS.find((bp) => bp.deviceExternalId(gladys) === device.external_id);
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the `onPoll` dispatcher: route the poll to the owner blueprint, at the
 * interval the user chose (`poll_frequency`, seconds) by skipping the polls in
 * between. Resolves `true` when read, `false` when skipped. `context` carries
 * the shared services (feedStore, clock).
 */
export function createPoller() {
  const lastReads = new Map();
  return async function pollDevice(gladys, device, config, context = {}) {
    const blueprint = findBlueprintByDevice(gladys, device);
    if (!blueprint || typeof blueprint.onPoll !== 'function') {
      return false;
    }
    const now = context.now ?? Date.now();
    const lastRead = lastReads.get(device.external_id);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await blueprint.onPoll(gladys, config, context);
    lastReads.set(device.external_id, now);
    return true;
  };
}
