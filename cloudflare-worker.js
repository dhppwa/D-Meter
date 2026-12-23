// Public API: bind D1 as DB.
const origin = 'https://dhppwa.github.io';
const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Vary': 'Origin' };
function reply(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }); }
const GPS_RADIUS_METERS = 30;
function coordinates(value) {
  const match = /^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*,\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*$/.exec(value || '');
  if (!match) return null;
  const latitude = Number(match[1]), longitude = Number(match[2]);
  return latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180 ? { latitude, longitude } : null;
}
function distance(a, b) {
  const rad = Math.PI / 180, dlat = (b.latitude - a.latitude) * rad, dlon = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dlat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dlon / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);
    const tables = { water: 'water_meter', electric: 'electric_meter' };
    const type = url.searchParams.get('type');
    if (!Object.hasOwn(tables, type)) return reply({ error: 'Invalid meter type' }, 400);
    const table = tables[type];
    try {
      if (request.method === 'GET') {
        const location = url.searchParams.get('location');
        if (location) {
          const point = coordinates(location);
          if (!point) {
            const result = await env.DB.prepare(`SELECT id, location, reading, recorder, recorded_at FROM ${table} WHERE location = ? ORDER BY id DESC LIMIT 1`).bind(location).all();
            return reply({ records: result.results });
          }
          // Conservative bounding box, then exact distance. Date line and poles are handled by omitting longitude bounds.
          const latRange = GPS_RADIUS_METERS / 110000;
          const cosLat = Math.cos(point.latitude * Math.PI / 180);
          const lngRange = cosLat > 0.001 ? Math.min(180, GPS_RADIUS_METERS / (110000 * cosLat)) : 180;
          const sql = `SELECT id, location, reading, recorder, recorded_at FROM ${table} WHERE instr(location, ',') > 0 AND CAST(trim(substr(location, 1, instr(location, ',') - 1)) AS REAL) BETWEEN ? AND ? ORDER BY id DESC`;
          const result = await env.DB.prepare(sql).bind(point.latitude - latRange, point.latitude + latRange).all();
          const found = result.results.find(row => { const candidate = coordinates(row.location); return candidate && (lngRange >= 180 || Math.abs(candidate.longitude - point.longitude) <= lngRange || Math.abs(candidate.longitude - point.longitude) >= 360 - lngRange) && distance(point, candidate) <= GPS_RADIUS_METERS; });
          return reply({ records: found ? [found] : [] });
        }
        const result = await env.DB.prepare(`SELECT id, location, reading, recorder, recorded_at FROM ${table} ORDER BY id DESC LIMIT 100`).all();
        return reply({ records: result.results });
      }
      if (request.method === 'POST') {
        if (Number(request.headers.get('Content-Length')) > 2000000) return reply({ error: 'Image too large' }, 413);
        const data = await request.json();
        if (typeof data.location !== 'string' || !data.location.trim() || data.location.length > 200 || typeof data.recorder !== 'string' || !data.recorder.trim() || data.recorder.length > 200 || typeof data.reading !== 'number' || !Number.isFinite(data.reading) || data.reading < 0 || (data.photo && (typeof data.photo !== 'string' || data.photo.length > 1500000 || !/^data:image\/(jpeg|png|webp);base64,/.test(data.photo)))) return reply({ error: 'Invalid data or image too large' }, 400);
        const result = await env.DB.prepare(`INSERT INTO ${table} (meter_type, colum1, colum2, location, reading, recorder, photo) VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(type, '1', '2', data.location.trim(), data.reading, data.recorder.trim(), data.photo || null).run();
        return reply({ id: result.meta.last_row_id }, 201);
      }
      return reply({ error: 'Method not allowed' }, 405);
    } catch { return reply({ error: 'Database error' }, 500); }
  }
};
