// شبیه‌ساز کوچک سرور همگام‌سازی (Supabase) برای آزمایش.
// فقط همان چند درخواستی را جواب می‌دهد که برنامه می‌فرستد؛ به اینترنت وصل نمی‌شود.
import http from 'http';
export async function fakeSupabase() {
  const S = { rows: new Map(), hist: [], log: [], id: 0, down: false, files: new Map(), dbglog: [] };
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*',
    'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'access-control-expose-headers': '*' };
  const send = (r, code, obj) => { r.writeHead(code, { ...cors, 'content-type': 'application/json' }); r.end(JSON.stringify(obj)); };
  const srv = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'); const chunks = [];
    q.on('data', c => chunks.push(c)); q.on('end', () => { const raw = Buffer.concat(chunks); const body = raw.toString('utf8');
      if (S.down) { q.socket.destroy(); return; }
      if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
      const p = u.pathname, key = (u.searchParams.get('key') || '').replace(/^eq\./, '');
      if (p === '/rest/v1/seed_sync') {
        if (q.method === 'GET') { if (!key) return send(r, 200, [...S.rows.values()].slice(0, 1).map(x => ({ key: x.key })));
          const row = S.rows.get(key); return send(r, 200, row ? [row] : []); }
        if (q.method === 'POST') { const arr = JSON.parse(body); const it = Array.isArray(arr) ? arr[0] : arr;
          if (S.rows.has(it.key)) return send(r, 409, { message: 'duplicate key' });
          S.rows.set(it.key, it); S.hist.push({ id: ++S.id, key: it.key, data: it.data }); S.log.push('POST ' + (it.data.device || '')); return send(r, 201, [it]); }
        if (q.method === 'PATCH') { const row = S.rows.get(key); const want = (u.searchParams.get('updated_at') || '').replace(/^eq\./, '');
          if (!row || Date.parse(row.updated_at) !== Date.parse(want)) { S.log.push('PATCH رد شد'); return send(r, 200, []); }
          const b = JSON.parse(body); const nr = { key, data: b.data, updated_at: b.updated_at };
          S.rows.set(key, nr); S.hist.push({ id: ++S.id, key, data: b.data }); S.log.push('PATCH ' + (b.data.device || '')); return send(r, 200, [nr]); }
        if (q.method === 'DELETE') return send(r, 204, []);
      }
      if (p === '/rest/v1/seed_sync_history') return send(r, 200, S.hist.filter(h => h.key === key).slice(-8).reverse().map(h => ({ id: h.id, data: h.data })));
      if (p === '/rest/v1/seed_debug_log') { if (q.method === 'POST') { try { S.dbglog.push(JSON.parse(body)); } catch (e) {} return send(r, 201, []); } return send(r, 200, []); }
      if (p.startsWith('/rest/v1/rpc/')) return send(r, 200, {});
      if (p === '/rest/v1/seed_heartbeat') return send(r, 200, []);
      if (p === '/auth/v1/health') return send(r, 200, { ok: true });
      if (p === '/auth/v1/token') { const gt = u.searchParams.get('grant_type') || '';
        if (gt === 'refresh_token') return send(r, 200, { access_token: 'fake.user.jwt', refresh_token: 'fake-refresh-2', token_type: 'bearer', expires_in: 3600, user: { id: 'user-fixed-id', email: 't@example.com', user_metadata: { full_name: 'کاربر تست' } } });
        return send(r, 400, { error: 'unsupported_grant_type' }); }
      /* ── Storage (باکت seed-media) ── */
      if (p.startsWith('/storage/v1/object/')) {
        const rest = p.slice('/storage/v1/object/'.length);
        if (rest === 'seed-media' && q.method === 'DELETE') {   /* مطابق storage-js رسمی: DELETE /object/{bucket} با بدنهٔ {"prefixes":[…]} */
          let bq = {}; try { bq = JSON.parse(body) || {}; } catch (e) { return send(r, 400, { message: 'bad json' }); }
          (Array.isArray(bq.prefixes) ? bq.prefixes : []).forEach(k => S.files.delete(String(k)));
          return send(r, 200, []);
        }
        if (rest === 'list/seed-media' && q.method === 'POST') {
          let bq = {}; try { bq = JSON.parse(body) || {}; } catch (e) { return send(r, 400, { message: 'bad json' }); }
          const prefix = String(bq.prefix || '');
          const out = [];
          for (const k of S.files.keys()) if (k.startsWith(prefix)) out.push({ name: k.slice(prefix.length), id: k, updated_at: new Date().toISOString(), metadata: { size: S.files.get(k).buf.length } });
          return send(r, 200, out);
        }
        if (rest.startsWith('seed-media/')) {
          const key = rest.slice('seed-media/'.length);
          if (q.method === 'POST') { S.files.set(key, { buf: raw, type: q.headers['content-type'] || 'application/octet-stream' }); S.log.push('UPLOAD ' + key);
            return send(r, 200, { Id: key, Key: 'seed-media/' + key }); }
          if (q.method === 'GET') {
            const f = S.files.get(key);
            if (!f) return send(r, 400, { message: 'Object not found' });
            r.writeHead(200, { ...cors, 'content-type': f.type || 'application/octet-stream' });
            return r.end(f.buf);
          }
        }
        return send(r, 404, { message: 'not found ' + p });
      }
      send(r, 404, { message: 'not found ' + p }); }); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  S.url = 'http://127.0.0.1:' + srv.address().port; S.close = () => srv.close(); S.row = k => S.rows.get(k); S.file = k => { const f = S.files.get(k); return f ? f.buf : null; };
  /* پیوند راه‌اندازی یک دستگاه با همین سرور */
  S.link = (key, auto = true) => 'index.html?srv=' + encodeURIComponent(S.url) + '&tok=anon-test&skey=' + encodeURIComponent(key) + (auto ? '&auto=1' : '');
  return S;
}
