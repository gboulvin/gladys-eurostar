// -----------------------------------------------------------------------------
// Eurostar timetable: reads the open GTFS feed that Eurostar publishes (no
// account, no key) and answers "what are the next trains from A to B".
//
// No dependency: a GTFS feed is a zip of CSV files, read here with node:zlib.
// All times of a GTFS feed are LOCAL to the stop they belong to (London 07:31,
// Paris 09:49 for a 2 h 18 train), so every time is converted with the time
// zone of its own stop.
// -----------------------------------------------------------------------------

import { inflateRawSync } from 'node:zlib';

export const GTFS_URL =
  'https://integration-storage.dm.eurostar.com/gtfs-prod/gtfs_static_commercial_v2.zip';

// Common city names people type, mapped to the station name of the feed.
const ALIASES = {
  london: 'st pancras international',
  londres: 'st pancras international',
  brussels: 'bruxelles midi',
  bruxelles: 'bruxelles midi',
  brussel: 'bruxelles midi',
  bruessel: 'bruxelles midi',
  paris: 'paris nord',
  lille: 'lille europe',
  cologne: 'koln hbf',
  koln: 'koln hbf',
  koeln: 'koln hbf',
  dusseldorf: 'dusseldorf hbf',
  antwerp: 'antwerpen centraal',
  anvers: 'antwerpen centraal',
  antwerpen: 'antwerpen centraal',
  amsterdam: 'amsterdam centraal',
  rotterdam: 'rotterdam centraal',
  liege: 'liege guillemins',
  disneyland: 'marne la vallee chessy',
  schiphol: 'schiphol airport',
  roissy: 'roissy airport cdg 2',
};

/** Lowercase, no accent, letters and digits separated by single spaces. */
export function normalizeName(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// --- Zip -----------------------------------------------------------------

/**
 * Extract the files of a zip archive (stored or deflated entries).
 * @param {Buffer} buffer
 * @returns {Map<string, Buffer>} file name -> content
 */
export function readZip(buffer) {
  const files = new Map();
  let end = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65_557); i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) {
    throw new Error('Not a zip archive');
  }
  const count = buffer.readUInt16LE(end + 10);
  let offset = buffer.readUInt32LE(end + 16);
  for (let n = 0; n < count; n += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error('Corrupted zip directory');
    }
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);
    const dataStart =
      localOffset +
      30 +
      buffer.readUInt16LE(localOffset + 26) +
      buffer.readUInt16LE(localOffset + 28);
    const raw = buffer.subarray(dataStart, dataStart + compressedSize);
    if (method === 0) {
      files.set(name, Buffer.from(raw));
    } else if (method === 8) {
      files.set(name, inflateRawSync(raw));
    } else {
      throw new Error(`Unsupported zip compression ${method} for ${name}`);
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

// --- CSV -----------------------------------------------------------------

/** Parse a CSV text (quotes supported) into an array of objects. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') {
        i += 1;
      }
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') {
        rows.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const [header = [], ...body] = rows;
  return body.map((values) => Object.fromEntries(header.map((key, i) => [key, values[i] ?? ''])));
}

// --- Time zones ----------------------------------------------------------

const formatters = new Map();
function zoneFormatter(timeZone) {
  if (!formatters.has(timeZone)) {
    formatters.set(
      timeZone,
      new Intl.DateTimeFormat('en-GB', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    );
  }
  return formatters.get(timeZone);
}

function zoneParts(epochMs, timeZone) {
  const parts = Object.fromEntries(
    zoneFormatter(timeZone)
      .formatToParts(new Date(epochMs))
      .map((p) => [p.type, Number(p.value)]),
  );
  return parts;
}

/** Local calendar date of an instant in a time zone, as "YYYYMMDD". */
export function localDate(epochMs, timeZone) {
  const p = zoneParts(epochMs, timeZone);
  return `${p.year}${String(p.month).padStart(2, '0')}${String(p.day).padStart(2, '0')}`;
}

function offsetAt(epochMs, timeZone) {
  const p = zoneParts(epochMs - (epochMs % 1000), timeZone);
  return (
    Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - (epochMs - (epochMs % 1000))
  );
}

/** Instant of `secondsOfDay` (may exceed 86400) on a "YYYYMMDD" local date. */
export function zonedToEpoch(date, secondsOfDay, timeZone) {
  const asUtc =
    Date.UTC(Number(date.slice(0, 4)), Number(date.slice(4, 6)) - 1, Number(date.slice(6, 8))) +
    secondsOfDay * 1000;
  let epoch = asUtc - offsetAt(asUtc, timeZone);
  epoch = asUtc - offsetAt(epoch, timeZone);
  return epoch;
}

function addDays(date, days) {
  const d = new Date(
    Date.UTC(
      Number(date.slice(0, 4)),
      Number(date.slice(4, 6)) - 1,
      Number(date.slice(6, 8)) + days,
    ),
  );
  return d.toISOString().slice(0, 10).replaceAll('-', '');
}

function toSeconds(time) {
  const [h, m, s] = time.split(':').map(Number);
  return h * 3600 + m * 60 + (s || 0);
}

// --- Feed ----------------------------------------------------------------

/**
 * Index a GTFS zip.
 * @param {Buffer} zipBuffer
 */
export function parseFeed(zipBuffer) {
  const files = readZip(zipBuffer);
  const read = (name) => {
    const content = files.get(name);
    if (!content) {
      throw new Error(`GTFS feed without ${name}`);
    }
    return parseCsv(content.toString('utf8'));
  };

  // Stops: every platform maps to its station (location_type 1).
  const stations = new Map();
  const stationOf = new Map();
  const stops = read('stops.txt');
  for (const stop of stops) {
    if (stop.location_type === '1') {
      stations.set(stop.stop_id, {
        id: stop.stop_id,
        name: stop.stop_name,
        timeZone: stop.stop_timezone || 'Europe/Paris',
      });
    }
  }
  for (const stop of stops) {
    const station = stop.location_type === '1' ? stop.stop_id : stop.parent_station;
    if (stations.has(station)) {
      stationOf.set(stop.stop_id, station);
    }
  }

  // Service days: calendar_dates adds (1) or removes (2) a service on a date.
  const services = new Map();
  for (const row of read('calendar_dates.txt')) {
    if (!services.has(row.service_id)) {
      services.set(row.service_id, new Set());
    }
    const days = services.get(row.service_id);
    if (row.exception_type === '1') {
      days.add(row.date);
    } else if (row.exception_type === '2') {
      days.delete(row.date);
    }
  }

  const trips = new Map();
  for (const trip of read('trips.txt')) {
    trips.set(trip.trip_id, {
      id: trip.trip_id,
      service: trip.service_id,
      number: trip.trip_short_name || trip.trip_id,
      headsign: trip.trip_headsign,
      stops: [],
    });
  }
  for (const row of read('stop_times.txt')) {
    const trip = trips.get(row.trip_id);
    const station = stationOf.get(row.stop_id);
    if (!trip || !station) {
      continue;
    }
    trip.stops.push({
      station,
      sequence: Number(row.stop_sequence),
      arrival: toSeconds(row.arrival_time || row.departure_time),
      departure: toSeconds(row.departure_time || row.arrival_time),
      canBoard: row.pickup_type !== '1',
      canAlight: row.drop_off_type !== '1',
    });
  }
  for (const trip of trips.values()) {
    trip.stops.sort((a, b) => a.sequence - b.sequence);
  }
  return { stations, services, trips: [...trips.values()] };
}

/**
 * Find a station from what the user typed: station id, exact name, city alias,
 * then a name containing every typed word. Returns undefined when unknown or
 * ambiguous.
 */
export function findStation(feed, query) {
  const wanted = normalizeName(query);
  if (!wanted) {
    return undefined;
  }
  const all = [...feed.stations.values()].map((s) => ({ ...s, key: normalizeName(s.name) }));
  const exact = all.find((s) => s.key === wanted || normalizeName(s.id) === wanted);
  if (exact) {
    return exact;
  }
  const alias = ALIASES[wanted] && all.find((s) => s.key === ALIASES[wanted]);
  if (alias) {
    return alias;
  }
  const words = wanted.split(' ');
  const matches = all.filter((s) => words.every((w) => s.key.includes(w)));
  return matches.length === 1 ? matches[0] : undefined;
}

/**
 * Next departures from `origin`, optionally only the trains that serve
 * `destination` afterwards. Scheduled times: the open feed carries no delays.
 *
 * @returns {Array<{ trip, number, headsign, departure, arrival, origin, destination }>}
 *   `departure`/`arrival` are epoch milliseconds (`arrival` null without destination).
 */
export function nextDepartures(feed, { origin, destination, now = Date.now(), limit = 5 }) {
  const from = findStation(feed, origin);
  if (!from) {
    throw new Error(`Unknown station: ${origin}`);
  }
  const to = destination ? findStation(feed, destination) : undefined;
  if (destination && !to) {
    throw new Error(`Unknown station: ${destination}`);
  }
  const today = localDate(now, from.timeZone);
  const dates = [addDays(today, -1), today, addDays(today, 1), addDays(today, 2)];
  const results = [];
  for (const trip of feed.trips) {
    const days = feed.services.get(trip.service);
    if (!days) {
      continue;
    }
    const start = trip.stops.findIndex((s) => s.station === from.id && s.canBoard);
    if (start < 0) {
      continue;
    }
    let end;
    if (to) {
      end = trip.stops.findIndex((s, i) => i > start && s.station === to.id && s.canAlight);
      if (end < 0) {
        continue;
      }
    }
    for (const date of dates) {
      // `date` is the service day, expressed in the time zone of the first stop.
      const serviceDay = date;
      if (!days.has(serviceDay)) {
        continue;
      }
      const base = (stop) => feed.stations.get(stop.station).timeZone;
      const departure = zonedToEpoch(
        serviceDay,
        trip.stops[start].departure,
        base(trip.stops[start]),
      );
      if (departure < now) {
        continue;
      }
      results.push({
        trip: trip.id,
        number: trip.number,
        headsign: trip.headsign,
        departure,
        arrival: to
          ? zonedToEpoch(serviceDay, trip.stops[end].arrival, base(trip.stops[end]))
          : null,
        origin: from.name,
        destination: to ? to.name : feed.stations.get(trip.stops.at(-1).station)?.name,
      });
    }
  }
  results.sort((a, b) => a.departure - b.departure);
  return results.slice(0, limit);
}

// --- Download and cache --------------------------------------------------

/**
 * Keep the parsed feed in memory and a copy of the zip on disk (`/data`, the
 * only writable place), refreshed once a day. Falls back to the disk copy
 * when the network is down.
 */
export function createFeedStore({
  fetchImpl = fetch,
  readFile,
  writeFile,
  ttlMs = 24 * 3600_000,
  now = Date.now,
} = {}) {
  let feed;
  let loadedAt = 0;
  return {
    async get({ force = false } = {}) {
      if (!force && feed && now() - loadedAt < ttlMs) {
        return feed;
      }
      let zip;
      try {
        const response = await fetchImpl(GTFS_URL, { signal: AbortSignal.timeout(20_000) });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        zip = Buffer.from(await response.arrayBuffer());
        feed = parseFeed(zip);
        await writeFile?.(zip).catch(() => {});
      } catch (err) {
        const saved = await readFile?.().catch(() => undefined);
        if (saved) {
          feed = parseFeed(saved);
        } else if (!feed) {
          throw err;
        }
      }
      loadedAt = now();
      return feed;
    },
  };
}
