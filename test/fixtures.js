// A tiny GTFS feed built in memory (stored zip), so the tests never touch the network.
import { deflateRawSync } from 'node:zlib';

function crc32(buf) {
  let c;
  let crc = 0xffffffff;
  for (const byte of buf) {
    c = (crc ^ byte) & 0xff;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function makeZip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = Buffer.from(text);
    const packed = deflateRawSync(data);
    const nameBuf = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc32(data), 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc32(data), 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, packed);
    centrals.push(central, nameBuf);
    offset += 30 + nameBuf.length + packed.length;
  }
  const dir = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, dir, end]);
}

// London -> Paris (07:31 local -> 09:49 local), Paris -> London at 10:13 and 18:13.
export const FEED_FILES = {
  'stops.txt': [
    'stop_id,stop_code,stop_name,stop_lon,stop_lat,stop_timezone,location_type,parent_station,platform_code',
    'st_pancras_international,1,St-Pancras-International,0,0,Europe/London,0,st_pancras_international_station_area,',
    'st_pancras_international_station_area,1,St-Pancras-International,0,0,Europe/London,1,,',
    'paris_nord,2,Paris-Nord,0,0,Europe/Paris,0,paris_nord_station_area,',
    'paris_nord_station_area,2,Paris-Nord,0,0,Europe/Paris,1,,',
    'bruxelles_midi,3,Bruxelles-Midi,0,0,Europe/Brussels,0,bruxelles_midi_station_area,',
    'bruxelles_midi_station_area,3,Bruxelles-Midi,0,0,Europe/Brussels,1,,',
  ].join('\n'),
  'calendar_dates.txt': [
    'service_id,date,exception_type',
    'A,20270301,1',
    'B,20270301,1',
    'B,20270302,2',
    'C,20270301,1',
  ].join('\n'),
  'trips.txt': [
    'route_id,service_id,trip_id,trip_headsign,trip_short_name,direction_id,shape_id,wheelchair_accessible',
    'r,A,t1,Paris-Nord,9002,0,,1',
    'r,B,t2,London,9007,1,,1',
    'r,C,t3,Brussels,9100,1,,1',
  ].join('\n'),
  'stop_times.txt': [
    'trip_id,arrival_time,departure_time,stop_id,stop_sequence,drop_off_type,pickup_type',
    't1,07:31:00,07:31:00,st_pancras_international,1,1,0',
    't1,09:49:00,09:49:00,paris_nord,2,0,1',
    't2,10:13:00,10:13:00,paris_nord,1,1,0',
    't2,11:30:00,11:30:00,st_pancras_international,2,0,1',
    't3,18:13:00,18:13:00,paris_nord,1,1,0',
    't3,19:30:00,19:30:00,bruxelles_midi,2,0,1',
  ].join('\n'),
};

export const feedZip = () => makeZip(FEED_FILES);
