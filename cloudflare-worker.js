// Bind D1 as DB and configure API_TOKEN as a Worker secret.
const origin = 'https://dhppwa.github.io';
const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Vary': 'Origin' };
function reply(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }); }
export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!env.API_TOKEN || request.headers.get('Authorization') !== `Bearer ${env.API_TOKEN}`) return reply({ error: 'Unauthorized' }, 401);
    const url = new URL(request.url);
    const tables = { water: 'water_meter', electric: 'electric_meter' };
    const type = url.searchParams.get('type');
    if (!Object.hasOwn(tables, type)) return reply({ error: 'Invalid meter type' }, 400);
    const table = tables[type];
    try {
      if (request.method === 'GET') {
        const location = url.searchParams.get('location');
        const result = location ? await env.DB.prepare(`SELECT id, location, reading, recorder, recorded_at FROM ${table} WHERE location = ? ORDER BY id DESC LIMIT 100`).bind(location).all() : await env.DB.prepare(`SELECT id, location, reading, recorder, recorded_at FROM ${table} ORDER BY id DESC LIMIT 100`).all();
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
