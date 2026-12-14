// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the `config_schema` of
// `gladys-assistant-integration.json`. Defaults MUST stay consistent with the
// `default` values of the manifest (test/manifest.test.js checks it).
// -----------------------------------------------------------------------------

export const DEFAULT_CONFIG = {
  origin: 'Paris-Nord',
  destination: 'St-Pancras-International',
  // Minutes before a departure at which the `departure_soon` trigger fires.
  soon_minutes: 30,
  // Seconds between two refreshes (Gladys polls at most once a minute).
  poll_frequency: 300,
};

/**
 * Merge the user config with the defaults and force the types.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const text = (value, fallback) => (typeof value === 'string' ? value.trim() : fallback);
  const number = (value, fallback) => {
    const n = Number(value ?? fallback);
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    origin: text(raw.origin, DEFAULT_CONFIG.origin) || DEFAULT_CONFIG.origin,
    // An empty destination is valid: every train leaving the origin.
    destination: text(raw.destination, DEFAULT_CONFIG.destination),
    soon_minutes: number(raw.soon_minutes, DEFAULT_CONFIG.soon_minutes),
    poll_frequency: number(raw.poll_frequency, DEFAULT_CONFIG.poll_frequency),
  };
}
