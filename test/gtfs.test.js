import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createFeedStore,
  findStation,
  nextDepartures,
  normalizeName,
  parseCsv,
  parseFeed,
  readZip,
  zonedToEpoch,
} from '../src/gtfs.js';
import { feedZip } from './fixtures.js';

const feed = parseFeed(feedZip());
// 1 March 2027, 06:00 in London (UTC+0).
const now = Date.UTC(2027, 2, 1, 6, 0, 0);

test('readZip extracts deflated files', () => {
  assert.ok(readZip(feedZip()).get('trips.txt').toString().startsWith('route_id'));
  assert.throws(() => readZip(Buffer.from('nope')), /Not a zip/);
});

test('parseCsv handles quotes, BOM and CRLF', () => {
  assert.deepEqual(parseCsv('﻿a,b\r\n"x,1","y ""q"""\r\n'), [{ a: 'x,1', b: 'y "q"' }]);
});

test('normalizeName drops accents and punctuation', () => {
  assert.equal(normalizeName('  Köln-Hbf '), 'koln hbf');
});

test('findStation matches id, name, aliases and partial names', () => {
  assert.equal(findStation(feed, 'Paris-Nord').id, 'paris_nord_station_area');
  assert.equal(findStation(feed, 'london').name, 'St-Pancras-International');
  assert.equal(findStation(feed, 'brussels').name, 'Bruxelles-Midi');
  assert.equal(findStation(feed, 'pancras').name, 'St-Pancras-International');
  assert.equal(findStation(feed, 'atlantis'), undefined);
  assert.equal(findStation(feed, ''), undefined);
});

test('zonedToEpoch honours the time zone, also across a DST change', () => {
  assert.equal(zonedToEpoch('20270301', 9 * 3600, 'Europe/Paris'), Date.UTC(2027, 2, 1, 8));
  assert.equal(zonedToEpoch('20270701', 9 * 3600, 'Europe/Paris'), Date.UTC(2027, 6, 1, 7));
});

test('nextDepartures lists the trains of a route with local times converted', () => {
  const [train] = nextDepartures(feed, { origin: 'London', destination: 'Paris', now });
  assert.equal(train.number, '9002');
  assert.equal(train.departure, Date.UTC(2027, 2, 1, 7, 31));
  assert.equal(train.arrival, Date.UTC(2027, 2, 1, 8, 49));
  assert.equal(train.destination, 'Paris-Nord');
});

test('nextDepartures skips past trains, removed service days and wrong directions', () => {
  const later = Date.UTC(2027, 2, 1, 8, 0);
  const all = nextDepartures(feed, { origin: 'Paris-Nord', now: later });
  // t2 (09:13 UTC) runs on 1 March only, not on 2 March; t3 at 17:13 UTC.
  assert.deepEqual(
    all.map((t) => t.number),
    ['9007', '9100'],
  );
  assert.equal(
    nextDepartures(feed, { origin: 'Paris-Nord', destination: 'London', now: later }).length,
    1,
  );
  assert.equal(
    nextDepartures(feed, { origin: 'Paris-Nord', destination: 'Bruxelles', limit: 1, now: later })
      .length,
    1,
  );
  assert.deepEqual(nextDepartures(feed, { origin: 'Bruxelles', destination: 'Paris', now }), []);
});

test('nextDepartures rejects an unknown station', () => {
  assert.throws(() => nextDepartures(feed, { origin: 'Atlantis', now }), /Unknown station/);
  assert.throws(
    () => nextDepartures(feed, { origin: 'Paris', destination: 'Atlantis', now }),
    /Unknown station/,
  );
});

test('the feed store caches, falls back to the disk copy, and fails without it', async () => {
  let calls = 0;
  let clock = 0;
  const zip = feedZip();
  const ok = async () => {
    calls += 1;
    return { ok: true, arrayBuffer: async () => zip };
  };
  let saved;
  const store = createFeedStore({
    fetchImpl: ok,
    writeFile: async (buf) => {
      saved = buf;
    },
    now: () => clock,
  });
  await store.get();
  await store.get();
  assert.equal(calls, 1, 'cached');
  await store.get({ force: true });
  assert.equal(calls, 2, 'forced');
  assert.ok(saved, 'copy written to disk');

  const offline = createFeedStore({
    fetchImpl: async () => {
      throw new Error('offline');
    },
    readFile: async () => saved,
  });
  assert.ok((await offline.get()).stations.size > 0);
  clock = 0;
  const failing = createFeedStore({ fetchImpl: async () => ({ ok: false, status: 500 }) });
  await assert.rejects(failing.get(), /HTTP 500/);
});
