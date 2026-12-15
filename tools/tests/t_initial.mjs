// «گزارش ارزیابی اولیه»: فرم ارزیابی تناسب زمین برای تولید بذر OP — جدا از گزارش کلی، با همان قالب.
// کارهای بعد از انتشار نسخه (KZ_INIT_SYNC=1) بخش همگام‌سازیِ دو دستگاه را هم اجرا می‌کند؛ ولی در حالت عادی هم نباید شکست بخورد.
import { site, launch, open, suite, sleep, act, type, press, waitDialog, dialogs, closeDialogs, downloads, clearDl, bin, drawPad, snap } from './h.mjs';
import { unzip } from './zip.mjs';
import { fakeSupabase } from './sb.mjs';
import { device, UA_PC, UA_AND } from './dev.mjs';
const st = await site(); const browser = await launch(); const S = suite('گزارش ارزیابی اولیه');
const page = await open(browser, st, { viewport: { width: 400, height: 820, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } });
const CM_EMU = 360000, CM_TWIP = 567;
const cellText = c => c.paras.map(p => p.text).join('\\n');
const analyse = xml => page.evaluate(xml => {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) return { error: doc.getElementsByTagName('parsererror')[0].textContent.slice(0, 300) };
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const kids = (n, name) => [...n.children].filter(c => c.localName === name);
  const at = (n, path) => { for (const p of path.split('/')) { if (!n) return null; n = kids(n, p)[0] || null; } return n; };
  const val = n => n ? n.getAttributeNS(W, 'val') : null;
  const para = p => {
    const runs = [];
    const run = (r, link) => { const rp = at(r, 'rPr'); const drawing = r.getElementsByTagNameNS(W, 'drawing')[0];
      if (drawing) { const blip = [...drawing.getElementsByTagName('*')].find(e => e.localName === 'blip'), ext = [...drawing.getElementsByTagName('*')].find(e => e.localName === 'extent');
        runs.push({ img: blip.getAttributeNS(R, 'embed'), cx: +ext.getAttribute('cx'), cy: +ext.getAttribute('cy') }); return; }
      runs.push({ t: kids(r, 't').map(t => t.textContent).join(''), sz: val(at(rp, 'sz')), b: !!at(rp, 'b'), color: val(at(rp, 'color')), link: !!link }); };
    [...p.children].forEach(c => { if (c.localName === 'r') run(c, false); if (c.localName === 'hyperlink') kids(c, 'r').forEach(r => run(r, true)); });
    return { style: val(at(p, 'pPr/pStyle')), jc: val(at(p, 'pPr/jc')), bidi: !!at(p, 'pPr/bidi'), outline: val(at(p, 'pPr/outlineLvl')), runs, text: runs.map(r => r.t || '').join('') };
  };
  const out = [];
  for (const el of doc.getElementsByTagNameNS(W, 'body')[0].children) {
    if (el.localName === 'p') out.push(Object.assign({ kind: 'p' }, para(el)));
    if (el.localName === 'tbl') out.push({ kind: 'tbl', jc: val(at(el, 'tblPr/jc')), bidiVisual: !!at(el, 'tblPr/bidiVisual'),
      grid: kids(at(el, 'tblGrid'), 'gridCol').map(g => +g.getAttributeNS(W, 'w')),
      rows: kids(el, 'tr').map(tr => ({ h: val(at(tr, 'trPr/trHeight')), rule: at(tr, 'trPr/trHeight') ? at(tr, 'trPr/trHeight').getAttributeNS(W, 'hRule') : null,
        cells: kids(tr, 'tc').map(tc => ({ fill: at(tc, 'tcPr/shd').getAttributeNS(W, 'fill'), paras: kids(tc, 'p').map(para) })) })) });
    if (el.localName === 'sectPr') out.push({ kind: 'sect', bidi: !!at(el, 'bidi') });
  }
  return { body: out };
}, xml);
const tables = w => w.body.filter(x => x.kind === 'tbl');
const texts = w => w.body.filter(x => x.kind === 'p').map(x => x.text);
async function word(fn, answer) {
  await clearDl(page); await fn(); let asked = null;
  for (let i = 0; i < 40; i++) { await sleep(120); const d = (await dialogs(page))[0]; if (d) { asked = d; await press(page, answer || 'ok'); break; } if (await page.evaluate(() => window.__dl.length)) break; }
  const dl = await downloads(page, 6000); await closeDialogs(page);
  if (!dl.length) return { asked, none: true };
  const parts = unzip(bin(dl[0])); const xml = parts['word/document.xml'].toString('utf8');
  const rels = {}; (parts['word/_rels/document.xml.rels'].toString('utf8').match(/<Relationship [^>]+>/g) || []).forEach(r => { rels[/Id="([^"]+)"/.exec(r)[1]] = /Target="([^"]+)"/.exec(r)[1]; });
  return Object.assign({ asked, name: dl[0].name, parts, xml, rels, styles: parts['word/styles.xml'].toString('utf8') }, await analyse(xml));
}

await act(page, 'data:demo'); await closeDialogs(page);
const P = await page.evaluate(() => state.activeId);

S.sec('کارت «گزارش ارزیابی اولیه» — جدا از «گزارش کلی»');
const cards = await page.evaluate(() => ({ genel: !!document.getElementById('genCard'), init: !!document.getElementById('initCard'),
  initBadge: document.querySelector('#initCard .badge').textContent.trim(), genBadge: document.querySelector('#genCard .badge').textContent.trim() }));
S.ok(cards.genel && cards.init, 'هر دو کارت در صفحهٔ پروژه هست');
S.ok(cards.initBadge === 'ثبت نشده' && cards.genBadge === 'ثبت نشده', 'هر دو، شمارندهٔ جدا دارند', cards);
S.ok(await page.evaluate(() => [...document.querySelectorAll('#initCard h2')].map(e => e.textContent).join('').includes('گزارش ارزیابی اولیه')), 'عنوان کارت «گزارش ارزیابی اولیه» است');

S.sec('ایجاد گزارش و پیش‌پرکردن از روی پروژه');
await page.$eval('#initCard [data-act="initial:add"]', e => e.click()); await sleep(400);
const aid = await page.evaluate(() => V_OPEN);
S.ok(!!aid, 'گزارش اولیه ساخته و برگه‌اش باز شد');
const pre = await page.evaluate(aid => { const p = state.projects.find(p => p.id === state.activeId); const v = p.visits.find(x => x.id === aid);
  return { kind: v && v.kind, date: v && v.f.date, producer: v && v.f.producer, crop: v && v.f.crop, gps: v && v.f.gps, areaHa: v && v.f.areaHa, samples: v && v.samps.length, rates: v && typeof v.rates }; }, aid);
S.ok(pre.kind === 'init', 'رکورد با kind="init" (کنارهٔ گزارش کلی، در همان دفترچه)', pre);
S.ok(!!pre.date && !!pre.producer && !!pre.crop, 'تاریخ، تولیدکننده و محصول از روی پروژه پیش‌پر شدند', pre);
S.ok(/^[\d.]+\s*,\s*[\d.]+$/.test(pre.gps || ''), 'GPS از روی مختصات قطعه‌های پروژه محاسبه و پیش‌پر شد', pre.gps);
S.ok(pre.samples === 4 && pre.rates === 'object', '۴ ردیف نمونه و ساختار رتبه‌ها آماده‌اند', pre);
S.eq(await page.evaluate(() => document.querySelector('#initCard .badge').textContent.trim()), '۱ گزارش', 'شمارندهٔ کارت ارزیابی اولیه ۱ شد');

S.sec('پرکردن برگهٔ فرم');
await type(page, '#initCard [data-input="visit:field"][data-k="f:producer"]', 'محمد رضایی');
await type(page, '#initCard [data-input="visit:field"][data-k="f:farm"]', 'مزرعهٔ شمالی');
await type(page, '#initCard [data-input="visit:field"][data-k="f:variety"]', 'چمران');
await type(page, '#initCard [data-input="visit:field"][data-k="f:inspector"]', 'مهندس آزمایشی');
for (const t of ['prev', 'phys', 'chem', 'health', 'water']) await page.$eval('#initCard [data-act="a:rate"][data-t="' + t + '"][data-i="0"][data-v="مطلوب"]', e => e.click());
await sleep(150);
await page.$eval('#initCard [data-act="a:rate"][data-t="chem"][data-i="0"][data-v="مطلوب"]', e => e.click());   /* دوباره زدن = برداشتن */
await type(page, '#initCard [data-input="a:reco"][data-t="chem"][data-i="0"]', 'آهک‌دهی پیش از کاشت توصیه می‌شود');
await type(page, '#initCard [data-input="visit:field"][data-k="f:notes7"]', 'زمین کنار جادهٔ آسفالت است و دسترسی خوبی دارد.');
await page.$eval('#initCard [data-act="a:samp"][data-i="0"][data-k="done"]', e => e.click()); await sleep(200);
await type(page, '#initCard [data-input="a:score"]', '88');
await sleep(150);
S.eq(await page.evaluate(aid => state.projects.find(p => p.id === state.activeId).visits.find(v => v.id === aid).rates.chem[0] || '', aid), '', 'زدنِ دوباره روی رتبه، آن را برمی‌دارد');
S.eq(await page.evaluate(aid => state.projects.find(p => p.id === state.activeId).visits.find(v => v.id === aid).rates.prev[0], aid), 'مطلوب', 'رتبهٔ ردیف اول جدول اولیه ثبت شد');
S.eq(await page.evaluate(aid => state.projects.find(p => p.id === state.activeId).visits.find(v => v.id === aid).samps[0].done, aid), true, '«انجام شد» برای نمونهٔ اول روشن شد');
S.ok(await page.evaluate(() => [...document.querySelectorAll('#initCard .vs-band')].find(b => b.classList.contains('on'))?.dataset.band === 'hi'), 'نوار ۸۵–۱۰۰ با امتیاز ۸۸ پررنگ شد');
await page.$eval('#initCard [data-act="visit:pick"][data-k="f:status"]', e => e.click()); await sleep(100);
S.eq(await page.evaluate(aid => state.projects.find(p => p.id === state.activeId).visits.find(v => v.id === aid).f.status, aid), 'مناسب برای تولید بذر OP', 'وضعیت زمین «مناسب برای تولید بذر OP» انتخاب شد');
await type(page, '#initCard [data-input="visit:field"][data-k="f:limit1"]', 'کمی شوری خاک');
await type(page, '#initCard [data-input="visit:field"][data-k="f:actions"]', 'آزمایش خاک و آهک‌دهی پیش از کاشت');
await type(page, '#initCard [data-input="visit:field"][data-k="f:deadline"]', 'دو هفته');
/* امضای کارشناس و مدیر فنی */
await drawPad(page, aid, '', [[30, 60], [110, 190], [200, 50], [290, 200]]); await page.$eval('#initCard [data-act="visit:sign"]', e => e.click()); await press(page, 'ok'); await sleep(350);
await drawPad(page, aid, 'x', [[120, 90], [170, 150], [220, 90], [270, 150]]); await page.$eval('#initCard [data-act="visit:signX"]', e => e.click()); await press(page, 'ok', 'مدیر فنی نمونه'); await sleep(350);
await page.evaluate(() => visitClose()); await sleep(150);
S.ok(!!(await page.evaluate(aid => state.projects.find(p => p.id === state.activeId).visits.find(v => v.id === aid).sigExpert, aid)), 'امضای مدیر فنی با کلید جدا ثبت شد');

S.sec('خروجی وردِ گزارش ارزیابی اولیه');
const w = await word(() => page.evaluate(aid => { initialWord(state.activeId, aid); }, aid));
S.ok(!w.asked && !w.none, 'فایل ورد بدون هیچ پرسشی ساخته شد', w.asked);
S.ok(/^گزارش-ارزیابی-اولیه_/.test(w.name || ''), 'نام فایل با «گزارش-ارزیابی-اولیه_» شروع می‌شود: ' + w.name, w.name);
S.ok(!w.error && w.body && w.body.length > 5, 'سند ورد درست ساخته شده و باز می‌شود', w.error);
const t = texts(w);
S.ok(t.includes('گزارش ارزیابی اولیه زمین'), 'عنوان سند «گزارش ارزیابی اولیه زمین» است');
S.ok(t.includes('فرم ارزیابی تناسب زمین برای تولید بذر OP'), 'زیرعنوان «فرم ارزیابی تناسب زمین برای تولید بذر OP» هست');
for (const sec of ['۱ — مشخصات زمین و بازدید', '۲ — سابقه کشت و تناوب زراعی و آیزولاسیون', '۳ — ویژگی‌های فیزیکی خاک', '۴ — ویژگی‌های شیمیایی خاک', '۵ — بهداشت و سلامت زمین', '۶ — وضعیت منابع آب و سیستم آبیاری', '۷ — موقعیت جغرافیایی و شرایط محیط', '۸ — نمونه‌برداری و آزمایش‌های موردنیاز', '۹ — جمع‌بندی ارزیابی زمین', '۱۰ — نتیجه نهایی و نظر کارشناس', '۱۱ — امضاها']) S.ok(t.includes(sec), 'سند بخش «' + sec + '» را دارد');
const tb = tables(w);
S.ok(tb.every(x => x.jc === 'center' && x.bidiVisual), 'همهٔ ' + tb.length + ' جدول وسط صفحه و راست‌به‌چپ‌اند');
S.ok(tb.some(x => x.grid.length === 6 && cellText(x.rows[0].cells[1]).includes('شاخص ارزیابی')), 'جدول‌های ارزیابی ۶ ستونی با سرستون «شاخص ارزیابی» هستند');
const prevT = tb.find(x => x.grid.length === 6 && cellText(x.rows[1].cells[1]) === 'سابقه کشت محصول در فصل قبل');
S.ok(!!prevT, 'جدول سابقهٔ کشت پیدا شد');
S.ok(cellText(prevT.rows[1].cells[2]) === '✓' && prevT.rows[1].cells[2].paras[0].runs[0].color === '1F6F43', 'رتبهٔ «مطلوب» با تیک سبز همان خانه را پر می‌کند', cellText(prevT.rows[1].cells[2]));
const chemT = tb.find(x => x.grid.length === 6 && cellText(x.rows[1].cells[1]) === 'pH');
S.ok(cellText(chemT.rows[1].cells[2]) === '', 'ردیفی که رتبه‌اش برداشته شد خالی است');
S.ok(cellText(chemT.rows[1].cells[5]).includes('آهک'), 'توصیهٔ ردیف در ستون «توصیه‌ها» است');
const sigT = tb[tb.length - 1];
S.eq(sigT.rows[0].cells.map(cellText), ['سمت', 'نام و نام خانوادگی', 'امضا', 'تاریخ امضا'], 'جدول امضاها در پایان سند است');
S.eq(sigT.rows.slice(1).map(r => r.cells[0] ? cellText(r.cells[0]) : ''), ['کارشناس', 'مدیر فنی'], 'ردیف‌های «کارشناس» و «مدیر فنی» به همین ترتیب');
const imgF = sigT.rows[1].cells[2].paras.flatMap(p => p.runs).filter(r => r.img), imgM = sigT.rows[2].cells[2].paras.flatMap(p => p.runs).filter(r => r.img);
S.ok(imgF.length === 1 && imgM.length === 1 && w.rels[imgF[0].img] === 'media/signature.png' && w.rels[imgM[0].img] === 'media/signature-manager.png', 'امضای کارشناس و مدیر فنی سر جای خودشان‌اند', [imgF, imgM, w.rels]);
S.ok(/«?امتیاز کل ارزیابی|امتیاز کل ارزیابی/.test(w.xml) && w.xml.includes('۸۸'), 'امتیاز کل در بخش ۹ سند هست');
S.ok(w.xml.includes('تمام') === false && w.xml.includes('مسئولی فنی') === false && w.xml.includes('مسئول فنی') === false, 'عبارت «مسئول فنی» در سند نیست');

S.sec('جداسازی از گزارش کلی');
S.eq(await page.evaluate(() => document.querySelector('#genCard .badge').textContent.trim()), 'ثبت نشده', 'گزارش کلی پروژه هنوز ثبت نشده (شمارنده جداست)');
await page.$eval('#genCard [data-act="visit:add"]', e => e.click()); await sleep(350);
const g = await page.evaluate(() => V_OPEN);
await type(page, '#genCard [data-input="visit:field"][data-k="f:summary"]', 'گزارش کلی پروژه'); await page.evaluate(() => visitClose()); await sleep(150);
S.eq(await page.evaluate(() => document.querySelector('#genCard .badge').textContent.trim()), '۱ گزارش', 'گزارش کلی ۱ شد');
S.eq(await page.evaluate(() => document.querySelector('#initCard .badge').textContent.trim()), '۱ گزارش', 'شمارندهٔ ارزیابی اولیه دست نخورده ماند');
S.eq(await page.evaluate(() => [...document.querySelectorAll('#genCard .vs-item .vs-date')].length + [...document.querySelectorAll('#initCard .vs-item .vs-date')].length), 2, 'هر دو ردیف در فهرست‌های جدا دیده می‌شوند');

S.sec('کارنامهٔ ارزیابی‌های اولیه');
const wa = await word(() => page.evaluate(() => { initialWordAll(state.activeId); }));
S.ok(!wa.asked && !wa.none && /^کارنامه-ارزیابی-اولیه_/.test(wa.name || ''), 'کارنامه ساخته شد: ' + wa.name, wa.asked);
S.ok(wa.body.some(x => x.kind === 'tbl' && cellText(x.rows[0].cells[0]) === '#' && cellText(x.rows[0].cells[3]) === 'امتیاز'), 'کارنامه جدول امتیازها و وضعیت را دارد');

S.sec('حذف گزارش ارزیابی اولیه');
await page.$eval('#initCard [data-act="visit:open"]', e => e.click()); await sleep(300);
await page.$eval('#initCard [data-act="visit:del"]', e => e.click()); await press(page, 'ok'); await sleep(300);
S.eq(await page.evaluate(() => document.querySelector('#initCard .badge').textContent.trim()), 'ثبت نشده', 'گزارش حذف شد و کارت خالی شد');
S.eq(await page.evaluate(() => document.querySelector('#genCard .badge').textContent.trim()), '۱ گزارش', 'گزارش کلی با حذف ارزیابی اولیه پاک نشد');
S.ok(!(await page.evaluate(() => (state.projects.find(p => p.id === state.activeId).visitGrave || []).length === 0)), 'جشنهٔ حذف در رگ‌گرا ثبت شد');

/* ── همگام‌سازیِ رفت و برگشت، دو دستگاه ── */
S.sec('همگام‌سازی میان کامپیوتر و گوشی');
const sb = await fakeSupabase();
const A = await device(browser, st, sb, 'k-initial', { ua: UA_PC, name: 'کامپیوتر' });
const B = await device(browser, st, sb, 'k-initial', { ua: UA_AND, name: 'گوشی' });
await act(A, 'data:demo'); await closeDialogs(A);
await A.$eval('#initCard [data-act="initial:add"]', e => e.click()); await sleep(350); const sA = await A.evaluate(() => V_OPEN);
await type(A, '#initCard [data-input="visit:field"][data-k="f:inspector"]', 'مهندس همگام‌سازی');
await A.$eval('#initCard [data-act="a:rate"][data-t="water"][data-i="1"][data-v="نیازمند بررسی"]', e => e.click());
await A.evaluate(() => visitClose()); await sleep(150);
await A.push(); await B.pull();
const seenOnB = await B.evaluate(() => { const p = state.projects[0]; const v = (p.visits || []).find(x => x.kind === 'init'); return v ? { ins: v.f.inspector, rate: (v.rates.water || [])[1] } : null; });
S.ok(seenOnB && seenOnB.ins === 'مهندس همگام‌سازی' && seenOnB.rate === 'نیازمند بررسی', 'گزارش ارزیابی اولیه به گوشی رسید و رتبه‌اش هم', seenOnB);
await B.$eval('#initCard [data-act="visit:open"]', e => e.click()); await sleep(300);
S.ok(await B.evaluate(() => !!document.querySelector('#initCard .vs-editor [data-input="a:score"]')), 'برگهٔ ارزیابی اولیه روی گوشی باز و پرشدنی است');
await type(B, '#initCard [data-input="a:score"]', '72'); await B.evaluate(() => visitClose()); await sleep(120);
await B.push(); await A.pull();
S.eq(await A.evaluate(() => { const v = state.projects[0].visits.find(x => x.kind === 'init'); return v && v.f.score; }), '72', 'امتیازی که روی گوشی نوشته شد به کامپیوتر رسید');
S.eq(await A.evaluate(() => document.querySelector('#initCard .badge').textContent.trim()), '۱ گزارش', 'و شمارندهٔ کامپیوتر درست است');
S.ok(!A.__errors.length && !B.__errors.length, 'خطایی در دو دستگاه نیست', A.__errors.concat(B.__errors));

S.done(); await browser.close(); st.close(); sb.close();
