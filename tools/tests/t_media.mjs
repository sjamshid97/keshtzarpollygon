// سینک رسانهٔ بازدیدها: عکس و امضای کشاورز میان دو دستگاه، و حذفِ هر دو طرف وقتی چیزی حذف می‌شود
import { site, launch, suite, sleep, act, type, press, closeDialogs, snap, drawPad, clearDl } from './h.mjs';
import { fakeSupabase } from './sb.mjs';
import { device, UA_PC, UA_AND } from './dev.mjs';
const st = await site(); const sb = await fakeSupabase(); const browser = await launch();
const S = suite('سینک رسانه (عکس و امضا)');
const A = await device(browser, st, sb, 'k-media', { ua: UA_PC, name: 'کامپیوتر' });
const B = await device(browser, st, sb, 'k-media', { ua: UA_AND, name: 'گوشی' });
const reopen = async (pg, holder, vid) => { await pg.evaluate(() => { try { visitClose(); } catch (e) {} }); await sleep(220);
  await pg.evaluate(([h, v]) => visitOpen(h, v), [holder, vid]); await sleep(380); };
const sigImg = (page, key) => page.evaluate(async key => { const b = await vIdbGet('sigs', key); if (!(b instanceof Blob)) return null;
  const u = new Uint8Array(await b.arrayBuffer()); let h = 0; for (let i = 0; i < u.length; i++) h = (h * 31 + u[i]) >>> 0; return { size: b.size, hash: h, type: b.type }; }, key);
const phImg = (page, holder, vid, pid) => page.evaluate(async ([h, v, p]) => { const b = await vIdbGet('photos', vPhotoKey(h, v, p)); if (!(b instanceof Blob)) return null;
  const u = new Uint8Array(await b.arrayBuffer()); let hh = 0; for (let i = 0; i < u.length; i++) hh = (hh * 31 + u[i]) >>> 0; return { size: b.size, hash: hh, type: b.type }; }, [holder, vid, pid]);

await act(A, 'data:demo'); await closeDialogs(A);
const a = (await snap(A)).projects[0].plots[0].id;
const v1 = await A.addVisit(a, 'بازدید با عکس و امضا');

/* عکس در دستگاه A — برگۀ بازدید باز می‌شود */
await reopen(A, a, v1);
await act(A, 'visit:photo', '[data-src="gal"]'); await sleep(250);
await A.evaluate(async () => { const cv = document.createElement('canvas'); cv.width = 640; cv.height = 420; const c = cv.getContext('2d');
  c.fillStyle = '#1d6f42'; c.fillRect(0, 0, 640, 420); c.fillStyle = '#ffd36b'; c.fillRect(80, 80, 180, 120);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')); const el = document.getElementById('visitFile');
  const dt = new DataTransfer(); dt.items.add(new File([blob], 'field.png', { type: 'image/png' })); el.files = dt.files; el.dispatchEvent(new Event('change', { bubbles: true })); });
await sleep(1500);
const ph = await A.evaluate(([holder, vid]) => { const v = vFind(holder, vid); const p = (v.photos || [])[0]; return p ? { id: p.id, kb: p.kb } : null; }, [a, v1]);
S.ok(ph && ph.id, 'عکس روی «کامپیوتر» اضافه شد', ph);

/* امضای کشاورز روی همان بازدید */
await reopen(A, a, v1);
await drawPad(A, v1); await sleep(250); await act(A, 'visit:sign'); await press(A, 'ok'); await sleep(500);
const sigA = await sigImg(A, v1);
S.ok(sigA && sigA.type === 'image/png', 'امضای کشاورز روی «کامپیوتر» ثبت شد', sigA && [sigA.size, sigA.type]);
await A.push(); await sleep(200);

S.eq([...sb.files.keys()].sort(), ['v/' + v1 + '/photo-' + ph.id + '.jpg', 'v/' + v1 + '/sig.png'].sort(), 'عکس و امضا هر دو روی سرور (باکت) نشسته‌اند', [...sb.files.keys()]);
S.ok(sb.file('v/' + v1 + '/photo-' + ph.id + '.jpg').length > 1000, 'فایل عکس روی سرور خالی نیست');

/* دستگاه B: دریافت */
await B.pull(); await sleep(400);
const phB = await phImg(B, a, v1, ph.id);
S.ok(phB && phB.size > 1000, 'عکس برای «گوشی» هم دانلود شد', phB && phB.size);
const sigB = await sigImg(B, v1);
S.ok(sigB && sigB.type === 'image/png' && sigA && sigB.hash === sigA.hash, 'امضای کشاورز با همان پیکسل‌ها روی «گوشی» نشست', sigB && [sigB.size, sigB.hash]);

/* حذفِ عکس در A → به B می‌رسد و از سرور پاک می‌شود */
await reopen(A, a, v1);
await act(A, 'visit:photoDel', '[data-pid="' + ph.id + '"]'); await press(A, 'ok'); await sleep(300);
await A.push(); await sleep(150);
await B.pull(); await sleep(400);
const phB2 = await phImg(B, a, v1, ph.id);
S.ok(!phB2, 'بعد از حذف در A، عکس از «گوشی» هم پاک شد');
S.ok(!sb.file('v/' + v1 + '/photo-' + ph.id + '.jpg'), 'فایل عکس از سرور هم حذف شد');
S.ok(!sb.file('v/' + v1 + '/sig.png') === false, 'امضا هنوز سر جایش است');

/* حذفِ خودِ بازدید در A → جاروگرِ سرور همهٔ فایل‌های آن بازدید را پاک می‌کند */
await reopen(A, a, v1);
await act(A, 'visit:del', '[data-vid="' + v1 + '"]'); await press(A, 'ok'); await sleep(300);
await A.push(); await sleep(150);
await B.pull(); await sleep(400);
const gone = await B.evaluate(([holder, vid]) => !vFind(holder, vid), [a, v1]);
S.ok(gone, 'حذف بازدید روی «گوشی» هم دیده شد');
const left = [...sb.files.keys()].filter(k => k.startsWith('v/' + v1 + '/'));
S.ok(left.length === 0, 'برای آن بازدید چیزی روی سرور نماند (عکس و امضا)', left);
S.ok((await sigImg(B, v1)) === null, 'تصویر امضا از «گوشی» هم حذف شد');

/* مرمتِ خودکارِ «علامت محلی»: فایل از روی سرور پاک شده ولی صاحبِ دستگاه عکس را دارد → همگام‌سازی بعدی باید دوباره آپلود کند */
const v2n = await A.addVisit(a, 'بازدید برای بازیابی عکس');
await reopen(A, a, v2n);
await act(A, 'visit:photo', '[data-src="gal"]'); await sleep(250);
await A.evaluate(async () => { const cv = document.createElement('canvas'); cv.width = 480; cv.height = 320; const c = cv.getContext('2d');
  c.fillStyle = '#3a6ea5'; c.fillRect(0, 0, 480, 320); c.fillStyle = '#ff9d5c'; c.fillRect(60, 60, 120, 90);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')); const el = document.getElementById('visitFile');
  const dt = new DataTransfer(); dt.items.add(new File([blob], 'field2.png', { type: 'image/png' })); el.files = dt.files; el.dispatchEvent(new Event('change', { bubbles: true })); });
await sleep(1200);
const ph2 = await A.evaluate(([holder, vid]) => { const v = vFind(holder, vid); const p = (v.photos || [])[0]; return p ? { id: p.id } : null; }, [a, v2n]);
S.ok(ph2 && ph2.id, 'عکسِ تازه روی «کامپیوتر» اضافه شد', ph2);
await A.push(); await sleep(200);
S.ok(sb.file('v/' + v2n + '/photo-' + ph2.id + '.jpg'), 'عکسِ تازه روی سرور نشست');
sb.files.delete('v/' + v2n + '/photo-' + ph2.id + '.jpg');
S.ok(!sb.file('v/' + v2n + '/photo-' + ph2.id + '.jpg'), 'فایل از روی سرور پاک شد (شبیهِ حذفِ اشتباه جاروگر)');
await A.sync(); await sleep(300);
S.ok(sb.file('v/' + v2n + '/photo-' + ph2.id + '.jpg'), 'با وجود «علامت محلی»، فایل ازدست‌رفتهٔ سرور دوباره آپلود شد');
/* حالتِ «این فایل هیچ‌جا نیست»: دستگاهِ دیگر بی‌خطا می‌ماند و گم‌شدن در لاگ ثبت می‌شود */
await A.evaluate(([h, v, p]) => vIdbDel('photos', vPhotoKey(h, v, p)), [a, v2n, ph2.id]);
sb.files.delete('v/' + v2n + '/photo-' + ph2.id + '.jpg');
const before = sb.dbglog.length;
await B.pull(); await sleep(400);
const newLogs = (sb.dbglog || []).slice(before);
S.ok(newLogs.some(e => e && e.event === 'media_missing' && String(e.detail || '').includes(ph2.id)), 'فایل گم‌شده در لاگِ «media_missing» ثبت شد', newLogs.map(e => e && e.event));
S.ok(newLogs.some(e => e && e.event === 'media_sync_summary' && /missing/.test(String(e.detail || ''))), 'خلاصهٔ همگام‌سازی تعداد فایل‌های گم‌شده را گزارش می‌کند', newLogs.map(e => e && e.detail));

S.ok(!A.__errors.length && !B.__errors.length, 'خطایی در هیچ‌کدام از صفحه‌ها نیست', A.__errors.concat(B.__errors));
S.done(); await browser.close(); st.close(); sb.close();
