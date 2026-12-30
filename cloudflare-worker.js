// Public API: bind D1 as DB.
const siteOrigin = 'https://dhppwa.github.io';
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
async function hashUserPassword(password) {
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256));
  const hex = bytes => Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('');
  return 'pbkdf2-sha256$100000$' + hex(salt) + '$' + hex(bits);
}
async function verifyUserPassword(password, stored) {
  const [scheme, rounds, saltHex, expected] = String(stored || '').split('$');
  if (scheme !== 'pbkdf2-sha256' || !/^\d+$/.test(rounds) || Number(rounds) < 100000 || Number(rounds) > 1000000 || !/^[0-9a-f]{32}$/.test(saltHex || '') || !/^[0-9a-f]{64}$/.test(expected || '')) return false;
  const salt = Uint8Array.from(saltHex.match(/../g), x => parseInt(x, 16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: Number(rounds) }, key, 256));
  const actual = Array.from(bits, x => x.toString(16).padStart(2, '0')).join('');
  let diff = 0; for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
export default {
  async fetch(request, env) {
    // file:// pages send Origin: null; retain the GitHub origin for all other requests.
    const origin = request.headers.get('Origin') === 'null' ? 'null' : siteOrigin;
    const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Vary': 'Origin' };
    function reply(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }); }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);
    const tables = { water: 'water_meter', electric: 'electric_meter' };
    const type = url.searchParams.get('type');
    if (!Object.hasOwn(tables, type)) return reply({ error: 'Invalid meter type' }, 400);
    const table = tables[type];
    try {
      if (url.searchParams.get('resource') === 'auth') {
        if (request.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
        const data = await request.json();
        const username = typeof data.username === 'string' ? data.username.trim() : '';
        if (!username || username.length > 100 || typeof data.password !== 'string' || data.password.length > 1024) return reply({ error: 'Invalid credentials' }, 401);
        const user = await env.DB.prepare('SELECT Username, Password, Type FROM "User" WHERE Username = ?').bind(username).first();
        if (!user || !await verifyUserPassword(data.password, user.Password)) return reply({ error: 'Invalid credentials' }, 401);
        if (url.searchParams.get('action') === 'change-password') {
          if (data.password !== '1234' || typeof data.newPassword !== 'string' || data.newPassword.length < 4 || data.newPassword.length > 1024 || data.newPassword === '1234') return reply({ error: 'Invalid new password' }, 400);
          const replacement = await hashUserPassword(data.newPassword);
          const updated = await env.DB.prepare('UPDATE "User" SET Password = ? WHERE Username = ? AND Password = ?').bind(replacement, username, user.Password).run();
          return updated.meta.changes ? reply({ ok: true }) : reply({ error: 'Password changed' }, 409);
        }
        if (url.searchParams.get('action') !== 'login') return reply({ error: 'Invalid action' }, 400);
        if (data.password === '1234') return reply({ mustChangePassword: true });
        const bytes = crypto.getRandomValues(new Uint8Array(32));
        const token = Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('');
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
        const tokenHash = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('');
        await env.DB.prepare("INSERT INTO user_sessions (token_hash, username, password_hash, expires_at) VALUES (?, ?, ?, datetime('now', '+30 days'))").bind(tokenHash, username, user.Password).run();
        return reply({ token, username, type: user.Type });
      }
      if (url.searchParams.get('resource') === 'health' && request.method === 'GET') {
        await env.DB.prepare('SELECT 1').first();
        return reply({ ok: true });
      }
      // Resolve the current role and assignment from D1 for every request.
      const resource = url.searchParams.get('resource');
      {
        const bearer = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('Authorization') || '');
        if (!bearer) return reply({ error: 'Unauthorized' }, 401);
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(bearer[1]));
        const hash = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('');
        const session = await env.DB.prepare("SELECT u.Username, u.Type, u.Firstname, u.Name, u.Lastname, u.colum1, u.colum2 FROM user_sessions s JOIN \"User\" u ON u.Username = s.username WHERE s.token_hash = ? AND s.password_hash = u.Password AND s.expires_at > datetime('now')").bind(hash).first();
        if (!session || ![0, 1, 2].includes(Number(session.Type))) return reply({ error: 'Unauthorized' }, 401);
        const role = Number(session.Type);
        if (resource === 'session') return request.method === 'GET' ? reply({ username: session.Username, type: role, firstname: session.Firstname, name: session.Name, lastname: session.Lastname, colum1: session.colum1, colum2: session.colum2 }) : reply({ error: 'Method not allowed' }, 405);
        if (resource === 'users' && role !== 2) return reply({ error: 'Forbidden' }, 403);
        if (request.method !== 'GET' && role === 0) return reply({ error: 'Forbidden' }, 403);
        if (role === 0) {
          const project = String(session.colum1 ?? '').trim();
          const house = String(session.colum2 ?? '').trim();
          if (!project || !house || request.method !== 'GET' || (resource && resource !== 'history')) return reply({ error: 'Forbidden' }, 403);
          const scope = "trim(coalesce(colum1, '')) = ? AND trim(coalesce(colum2, '')) = ?";
          const id = url.searchParams.get('id');
          if (id !== null) {
            if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) return reply({ error: 'Invalid ID' }, 400);
            const record = await env.DB.prepare(`SELECT id, meter_type, colum1, colum2, location, reading, recorder, recorded_at, photo, data1_id FROM ${table} WHERE id = ? AND ${scope}`).bind(Number(id), project, house).first();
            if (!record) return reply({ error: 'Not found' }, 404);
            const previous = await env.DB.prepare(`SELECT reading FROM ${table} WHERE id < ? AND ${scope} ORDER BY id DESC LIMIT 1`).bind(Number(id), project, house).first();
            return reply({ record, previous_reading: previous?.reading ?? 0 });
          }
          const result = await env.DB.prepare(`SELECT id, colum1, colum2, location, reading, recorder, recorded_at FROM ${table} WHERE ${scope} ORDER BY recorded_at DESC, id DESC LIMIT 100`).bind(project, house).all();
          return reply({ records: result.results });
        }
      }
      if (url.searchParams.get('resource') === 'users') {
        if (request.method === 'POST' && url.searchParams.get('action') === 'reset-password') {
          const data = await request.json();
          const username = typeof data.username === 'string' ? data.username.trim() : '';
          if (!username || username.length > 100) return reply({ error: 'Invalid username' }, 400);
          const hash = await hashUserPassword('1234');
          const result = await env.DB.prepare('UPDATE "User" SET Password = ? WHERE Username = ?').bind(hash, username).run();
          return result.meta.changes ? reply({ ok: true }) : reply({ error: 'Not found' }, 404);
        }
        if (request.method === 'GET') {
          const result = await env.DB.prepare('SELECT Username, Type, Firstname, Name, Lastname, colum1, colum2 FROM "User" ORDER BY Username LIMIT 1000').all();
          return reply({ resource: 'users', records: result.results });
        }
        if (!['POST', 'PUT', 'DELETE'].includes(request.method)) return reply({ error: 'Method not allowed' }, 405);
        const data = await request.json();
        const username = typeof data.username === 'string' ? data.username.trim() : '';
        if (!username || username.length > 100) return reply({ error: 'Invalid username' }, 400);
        if (request.method === 'DELETE') {
          const result = await env.DB.prepare('DELETE FROM "User" WHERE Username = ?').bind(username).run();
          return result.meta.changes ? reply({ ok: true }) : reply({ error: 'Not found' }, 404);
        }
        const fields = ['firstname', 'name', 'lastname', 'colum1', 'colum2'];
        if (![0, 1, 2].includes(data.type) || fields.some(key => typeof data[key] !== 'string' || data[key].length > 200)) return reply({ error: 'Invalid data' }, 400);
        if (data.type === 0 && (!data.colum1.trim() || !data.colum2.trim())) return reply({ error: 'Project and house number are required' }, 400);
        if (typeof data.password !== 'string' || data.password.length > 1024) return reply({ error: 'Invalid password' }, 400);
        if (request.method === 'POST') data.password = '1234';
        let hash = null;
        if (data.password) hash = await hashUserPassword(data.password);
        const values = [data.type, ...fields.map(key => data[key].trim())];
        if (request.method === 'POST') {
          const existing = await env.DB.prepare('SELECT Username FROM "User" WHERE Username = ?').bind(username).first();
          if (existing) return reply({ error: 'Username exists' }, 409);
          await env.DB.prepare('INSERT INTO "User" (Username, Password, Type, Firstname, Name, Lastname, colum1, colum2) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(username, hash, ...values).run();
          return reply({ ok: true }, 201);
        }
        const result = hash
          ? await env.DB.prepare('UPDATE "User" SET Password = ?, Type = ?, Firstname = ?, Name = ?, Lastname = ?, colum1 = ?, colum2 = ? WHERE Username = ?').bind(hash, ...values, username).run()
          : await env.DB.prepare('UPDATE "User" SET Type = ?, Firstname = ?, Name = ?, Lastname = ?, colum1 = ?, colum2 = ? WHERE Username = ?').bind(...values, username).run();
        return result.meta.changes ? reply({ ok: true }) : reply({ error: 'Not found' }, 404);
      }
      if (url.searchParams.get('resource') === 'data1' && request.method === 'GET' && !url.searchParams.has('location')) {
        const before = url.searchParams.get('before');
        if (before && !/^[1-9]\d*$/.test(before)) return reply({ error: 'Invalid cursor' }, 400);
        const result = before
          ? await env.DB.prepare('SELECT id, colum1, colum2, location FROM Data1 WHERE id < ? ORDER BY id DESC LIMIT 51').bind(Number(before)).all()
          : await env.DB.prepare('SELECT id, colum1, colum2, location FROM Data1 ORDER BY id DESC LIMIT 51').all();
        const hasMore = result.results.length > 50;
        const records = result.results.slice(0, 50);
        return reply({ resource: 'data1', records, next: hasMore ? records[records.length - 1].id : null });
      }
      if (url.searchParams.get('resource') === 'data1' && ['POST', 'PUT', 'DELETE'].includes(request.method)) {
        const id = url.searchParams.get('id');
        if (request.method !== 'POST' && (!id || !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)))) return reply({ error: 'Invalid ID' }, 400);
        if (request.method === 'DELETE') {
          const result = await env.DB.prepare('DELETE FROM Data1 WHERE id = ?').bind(Number(id)).run();
          return result.meta.changes ? reply({ ok: true }) : reply({ error: 'Not found' }, 404);
        }
        const data = await request.json();
        if (typeof data.location !== 'string' || data.location.length > 200 || !coordinates(data.location) || typeof data.colum1 !== 'string' || data.colum1.length > 200 || typeof data.colum2 !== 'string' || data.colum2.length > 200) return reply({ error: 'Invalid data' }, 400);
        if (request.method === 'POST') {
          const result = await env.DB.prepare('INSERT INTO Data1 (colum1, colum2, location) VALUES (?, ?, ?)').bind(data.colum1.trim(), data.colum2.trim(), data.location.trim()).run();
          return reply({ id: result.meta.last_row_id }, 201);
        }
        const result = await env.DB.prepare('UPDATE Data1 SET colum1 = ?, colum2 = ?, location = ? WHERE id = ?').bind(data.colum1.trim(), data.colum2.trim(), data.location.trim(), Number(id)).run();
        return result.meta.changes ? reply({ ok: true }) : reply({ error: 'Not found' }, 404);
      }
      if (request.method === 'GET' && url.searchParams.get('resource') === 'data1') {
        const point = coordinates(url.searchParams.get('location'));
        if (!point) return reply({ error: 'Invalid GPS coordinates' }, 400);
        const latRange = GPS_RADIUS_METERS / 110000;
        const result = await env.DB.prepare("SELECT id, colum1, colum2, location FROM Data1 WHERE instr(location, ',') > 0 AND CAST(trim(substr(location, 1, instr(location, ',') - 1)) AS REAL) BETWEEN ? AND ?").bind(point.latitude - latRange, point.latitude + latRange).all();
        let nearest = null, nearestDistance = Infinity;
        for (const row of result.results) {
          const candidate = coordinates(row.location);
          if (!candidate) continue;
          const meters = distance(point, candidate);
          if (meters <= GPS_RADIUS_METERS && (meters < nearestDistance || (meters === nearestDistance && row.id > nearest.id))) { nearest = row; nearestDistance = meters; }
        }
        return reply({ record: nearest });
      }
      if (request.method === 'DELETE' && url.searchParams.get('resource') === 'history') {
        const id = url.searchParams.get('id');
        if (!id || !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) return reply({ error: 'Invalid ID' }, 400);
        const result = await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(Number(id)).run();
        return result.meta.changes ? reply({ ok: true }) : reply({ error: 'Not found' }, 404);
      }
      if (request.method === 'GET' && url.searchParams.has('id')) {
        const id = url.searchParams.get('id');
        if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) return reply({ error: 'Invalid ID' }, 400);
        const record = await env.DB.prepare(`SELECT id, meter_type, colum1, colum2, location, reading, recorder, recorded_at, photo, data1_id FROM ${table} WHERE id = ?`).bind(Number(id)).first();
        if (!record) return reply({ error: 'Not found' }, 404);
        const priorRows = record.data1_id
          ? await env.DB.prepare(`SELECT id, reading, location, data1_id FROM ${table} WHERE id < ? AND (data1_id = ? OR data1_id IS NULL) ORDER BY id DESC LIMIT 100`).bind(Number(id), record.data1_id).all()
          : await env.DB.prepare(`SELECT id, reading, location, data1_id FROM ${table} WHERE id < ? ORDER BY id DESC LIMIT 100`).bind(Number(id)).all();
        const point = coordinates(record.location);
        const previous = priorRows.results.find(row => record.data1_id && row.data1_id === record.data1_id || point && coordinates(row.location) && distance(point, coordinates(row.location)) <= GPS_RADIUS_METERS);
        return reply({ record, previous_reading: previous?.reading ?? 0 });
      }
      if (request.method === 'GET') {
        if (url.searchParams.has('data1_id')) {
          const id = url.searchParams.get('data1_id');
          if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) return reply({ error: 'Invalid ID' }, 400);
          const result = await env.DB.prepare(`SELECT id, colum1, colum2, location, reading, recorder, recorded_at, date(recorded_at, '+7 hours') AS local_day, date('now', '+7 hours') AS server_day FROM ${table} WHERE data1_id = ? ORDER BY recorded_at DESC, id DESC LIMIT 100`).bind(Number(id)).all();
          return reply({ records: result.results });
        }
        const location = url.searchParams.get('location');
        if (location) {
          const point = coordinates(location);
          if (!point) {
            const result = await env.DB.prepare(`SELECT id, colum1, colum2, location, reading, recorder, recorded_at FROM ${table} WHERE location = ? ORDER BY id DESC LIMIT 100`).bind(location).all();
            return reply({ records: result.results });
          }
          // Conservative bounding box, then exact distance. Date line and poles are handled by omitting longitude bounds.
          const latRange = GPS_RADIUS_METERS / 110000;
          const cosLat = Math.cos(point.latitude * Math.PI / 180);
          const lngRange = cosLat > 0.001 ? Math.min(180, GPS_RADIUS_METERS / (110000 * cosLat)) : 180;
          const sql = `SELECT id, colum1, colum2, location, reading, recorder, recorded_at FROM ${table} WHERE instr(location, ',') > 0 AND CAST(trim(substr(location, 1, instr(location, ',') - 1)) AS REAL) BETWEEN ? AND ? ORDER BY id DESC`;
          const result = await env.DB.prepare(sql).bind(point.latitude - latRange, point.latitude + latRange).all();
          const found = result.results.find(row => { const candidate = coordinates(row.location); return candidate && (lngRange >= 180 || Math.abs(candidate.longitude - point.longitude) <= lngRange || Math.abs(candidate.longitude - point.longitude) >= 360 - lngRange) && distance(point, candidate) <= GPS_RADIUS_METERS; });
          return reply({ records: found ? [found] : [] });
        }
        const result = await env.DB.prepare(`SELECT id, colum1, colum2, location, reading, recorder, recorded_at FROM ${table} ORDER BY id DESC LIMIT 100`).all();
        return reply({ records: result.results });
      }
      if (request.method === 'POST') {
        if (Number(request.headers.get('Content-Length')) > 2000000) return reply({ error: 'Image too large' }, 413);
        const data = await request.json();
        if (typeof data.location !== 'string' || !data.location.trim() || data.location.length > 200 || typeof data.recorder !== 'string' || !data.recorder.trim() || data.recorder.length > 200 || typeof data.reading !== 'number' || !Number.isFinite(data.reading) || data.reading < 0 || (data.photo && (typeof data.photo !== 'string' || data.photo.length > 1500000 || !/^data:image\/(jpeg|png|webp);base64,/.test(data.photo)))) return reply({ error: 'Invalid data or image too large' }, 400);
        const point = coordinates(data.location.trim());
        let matched = null;
        if (data.data1_id != null) {
          if (!Number.isSafeInteger(data.data1_id) || data.data1_id < 1 || !point) return reply({ error: 'Invalid location' }, 400);
          matched = await env.DB.prepare('SELECT id, colum1, colum2, location FROM Data1 WHERE id = ?').bind(data.data1_id).first();
          const savedPoint = matched && coordinates(matched.location);
          if (matched && (!savedPoint || distance(point, savedPoint) > GPS_RADIUS_METERS)) return reply({ error: 'GPS_TOO_FAR', max_distance_meters: GPS_RADIUS_METERS }, 400);
        } else if (point) {
          const latRange = GPS_RADIUS_METERS / 110000;
          const candidates = await env.DB.prepare("SELECT id, colum1, colum2, location FROM Data1 WHERE instr(location, ',') > 0 AND CAST(trim(substr(location, 1, instr(location, ',') - 1)) AS REAL) BETWEEN ? AND ?").bind(point.latitude - latRange, point.latitude + latRange).all();
          let nearestDistance = Infinity;
          for (const row of candidates.results) {
            const candidate = coordinates(row.location);
            if (!candidate) continue;
            const meters = distance(point, candidate);
            if (meters <= GPS_RADIUS_METERS && (meters < nearestDistance || (meters === nearestDistance && row.id > matched.id))) { matched = row; nearestDistance = meters; }
          }
        }
        if (matched) {
          const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
          const day = Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type, part.value]));
          const readingDay = `${day.year}-${day.month}-${day.day}`;
          const existing = await env.DB.prepare(`SELECT id FROM ${table} WHERE data1_id = ? AND reading_day = ? LIMIT 1`).bind(matched.id, readingDay).first();
          const result = await env.DB.prepare(`INSERT INTO ${table} (meter_type, colum1, colum2, location, reading, recorder, photo, data1_id, reading_day) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(data1_id, reading_day) WHERE data1_id IS NOT NULL AND reading_day IS NOT NULL DO UPDATE SET meter_type = excluded.meter_type, colum1 = excluded.colum1, colum2 = excluded.colum2, location = excluded.location, reading = excluded.reading, recorder = excluded.recorder, photo = excluded.photo, recorded_at = datetime('now')`).bind(type, matched.colum1 || '', matched.colum2 || '', data.location.trim(), data.reading, data.recorder.trim(), data.photo || null, matched.id, readingDay).run();
          return reply({ id: existing?.id || result.meta.last_row_id, updated: Boolean(existing) });
        }
        return reply({ error: 'Location not found in Data1' }, 400);
      }
      return reply({ error: 'Method not allowed' }, 405);
    } catch { return reply({ error: 'Database error' }, 500); }
  }
};
