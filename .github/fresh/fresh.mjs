// Fresh pages (27 Dec 2026) - SHARED by Road to Kakul, Road to MBBS and Road to Sarkari Naukri (src/web/fresh/fresh.mjs is identical in
// the three app repos; the build copies it to .github/fresh/ of the website, where the site's own free workflow runs it every hour).
//
// Why: students search for exam news ("PPSC Assistant last date", "2nd year date sheet") and Google could not find our adverts at
// all: they lived in the app and on notice.html?id=, never in the sitemap. The studio writes what it found to one public file
// (roadtokakul.github.io/fresh.json); this script turns each advert and each piece of news into a page of its own:
//   adverts/<name>-<id>.html · adverts/index.html · news/<name>.html · news/index.html · news/feed.xml · sitemap-fresh.xml
// Only facts from that file are written. A page keeps its address for good (.github/fresh/data.json); an advert that was taken down
// (off) loses its page; a closed one stays and says so. A page is written only when its words change, so its date is true.
// Usage: node .github/fresh/fresh.mjs   (FRESH_DATA=file.json, FRESH_ROOT=dir, FRESH_TODAY=2026-12-27 for tests)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.FRESH_ROOT || path.resolve(HERE, '..', '..');
const C = JSON.parse(fs.readFileSync(path.join(HERE, 'site.json'), 'utf8'));
const DATA = path.join(HERE, 'data.json');
const DAY = 864e5;
const today = process.env.FRESH_TODAY || new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);     // Pakistan's day

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const line = (s, n = 400) => String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const slug = s => line(s, 200).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70).replace(/-[^-]*$/, m => (m.length < 4 ? '' : m));
const isDay = s => /^20\d\d-[01]\d-[0-3]\d$/.test(String(s || ''));
const says = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const short = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const left = d => Math.round((Date.parse(d) - Date.parse(today)) / DAY);
const web = u => (/^https:\/\/[\w.-]+\.[a-z]{2,}(?:\/[^\s"'<>\\]*)?$/i.test(String(u || '')) ? String(u) : '');
const cut = (s, n = 155) => { s = line(s, 1000); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

// the look is the look of the site's own pages: their style sheet and their footer (never a second copy that grows old)
const look = fs.readFileSync(path.join(ROOT, C.look), 'utf8');
const CSS = (look.match(/<style>([\s\S]*?)<\/style>/) || [, ''])[1];
const FOOT = (look.match(/<footer[^>]*>([\s\S]*?)<\/footer>/) || [, ''])[1];
const ICONS = (look.match(/<link rel="(?:icon|apple-touch-icon)"[^>]*>/g) || []).join('');
const MORE = `.st16{display:inline-block;padding:4px 11px;border-radius:10px;font-weight:800;font-size:.85rem;color:#fff;background:#15803d}.st16.u{background:#c2362b}.st16.c{background:#6b7280}
.shot16{display:block;width:100%;height:auto;max-width:520px;border-radius:12px;border:1px solid rgba(127,127,127,.35);margin:12px auto}.it16{display:block;padding:12px 0;border-top:1px solid rgba(127,127,127,.28);text-decoration:none;color:inherit}
.it16 b{display:block;line-height:1.35;margin-bottom:4px}.it16 small{display:block;opacity:.8;margin:2px 0 5px}.wa16{display:block;text-align:center;margin:10px 0;padding:13px;border-radius:14px;border:1px solid rgba(127,127,127,.4);font-weight:700;text-decoration:none;color:inherit}`;

function page({ title, desc, rel, body, head = '', img = '', kind = 'website' }) {
  const url = C.url + rel.replace(/index\.html$/, '');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="${kind}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(img || C.url + 'og.png')}"><meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="application/rss+xml" title="${esc(C.name)}: exam news" href="${C.url}news/feed.xml">${ICONS}
<style>${CSS}${MORE}</style>${head}</head><body><main>${body}<footer>${FOOT}</footer></main></body></html>`;
}
const crumbs = list => ld({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
const nav = here => `<nav><a href="../">${esc(C.name)}</a> › ${here}</nav>`;
const table = rows => { rows = rows.filter(r => r[1]); return rows.length ? '<div class="tbl"><table>' + rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('') + '</table></div>' : ''; };
const list = xs => (xs && xs.length ? '<ul class="list">' + xs.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>' : '');
const share = (title, rel) => `<a class="wa16" href="https://wa.me/?text=${encodeURIComponent(title + '\n' + C.url + rel + '?src=wa')}">Send this to a friend on WhatsApp</a>`;
const cta = (src, q, label) => `<a class="cta" href="../?${q ? q + '&amp;' : ''}src=${src}">${esc(label)}</a>`;

// ---- which of the site's own pages belong to it (most of the page's own words stand in the advert), and real questions from that page
const STOP = new Set('the and for of in to a an at on with from by or post posts bs bps grade scale basic pay various different vacant vacancies vacancy jobs job advert advertisement no recruitment department government govt pakistan test year class'.split(' '));
const words = s => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w));
function match(text) {
  const have = new Set(words(text)); let best = null, top = 0;
  for (const g of C.guides || []) {
    const w = words(g.w || g.n); if (!w.length) continue;
    const hit = w.filter(x => have.has(x)).length, share_ = hit / w.length;
    if (share_ >= 0.75 && (hit >= 2 || w.length === 1) && hit + share_ > top) { top = hit + share_; best = g; }
  }
  return best;
}
const near = text => (C.topics || []).filter(t => new RegExp(t.re, 'i').test(text)).slice(0, 4);
function tries(u, n = 5) {
  try {
    const h = fs.readFileSync(path.join(ROOT, u), 'utf8');
    const js = (h.match(/<script>document\.addEventListener\('click'[\s\S]*?<\/script>/) || [''])[0];
    const qs = h.split(/<div class="tq"[^>]*>/).slice(1).map(x => '<div class="tq" dir="ltr">' + x.split(/<p class="tqs"|<h2|<script|<a class/)[0]);
    return js && qs.length ? qs.slice(0, n).join('') + '<p class="tqs" id="tqs"></p>' + js : '';
  } catch (e) { return ''; }
}

const DB = fs.existsSync(DATA) ? JSON.parse(fs.readFileSync(DATA, 'utf8')) : {};
DB.adverts ||= {}; DB.news ||= {}; DB.pages ||= {};
const used = new Set([...Object.values(DB.adverts), ...Object.values(DB.news)].map(x => x.rel));
const own = (dir, name, id) => { let r = `${dir}/${slug(name) || 'notice'}${id ? '-' + id : ''}.html`, k = 2; while (used.has(r)) r = `${dir}/${slug(name)}-${id || ''}${k++}.html`; used.add(r); return r; };

async function load() {
  const src = process.env.FRESH_DATA;
  if (src) return JSON.parse(fs.readFileSync(src, 'utf8'));
  const r = await fetch(C.data + '?t=' + Date.now(), { signal: AbortSignal.timeout(30000) });
  if (r.status === 404) return {};                         // the studio has not written it yet
  if (!r.ok) throw new Error('fresh.json: HTTP ' + r.status);
  return r.json();
}

function take(got) {
  for (const a of (got.adverts || {})[C.app] || []) {
    const id = String(a.id || '').replace(/[^0-9]/g, ''); if (!id || !a.t) continue;
    if (a.off) { delete DB.adverts[id]; continue; }
    const old = DB.adverts[id];
    const x = { id, t: line(a.t, 120), org: line(a.org, 80), day: isDay(a.day) ? a.day : (old || {}).day || today };
    for (const k of ['last', 'opens', 'test']) if (isDay(a[k])) x[k] = a[k];
    for (const [k, n] of [['posts', 60], ['age', 80], ['edu', 160], ['bps', 40], ['fee', 80], ['dom', 90], ['apply', 120], ['src', 40]]) if (a[k]) x[k] = line(a[k], n);
    if (web(a.img)) x.img = web(a.img);
    if (web(a.url)) x.url = web(a.url);
    if (!x.org || !(x.last || x.edu || x.posts)) { if (!old) continue; }      // too little to be worth a page
    x.rel = old ? old.rel : own('adverts', x.t + (x.org ? ' ' + x.org : ''), id);
    DB.adverts[id] = x;
  }
  for (const n of (got.news || {})[C.app] || []) {
    const id = line(n.id, 40).replace(/[^\w-]/g, ''); if (!id || !n.t) continue;
    if (n.off) { delete DB.news[id]; continue; }
    const old = DB.news[id];
    const x = { id, t: line(n.t, 110), slug: slug(n.slug), s: line(n.s, 500), day: isDay(n.day) ? n.day : today, upd: isDay(n.upd) ? n.upd : '', kind: line(n.kind, 20),
      facts: (n.facts || []).slice(0, 10).map(f => [line(f[0], 50), line(f[1], 160)]).filter(f => f[0] && f[1]),
      pts: (n.pts || []).slice(0, 8).map(p => line(p, 320)).filter(Boolean), todo: (n.todo || []).slice(0, 6).map(p => line(p, 260)).filter(Boolean),
      src: (n.src || []).slice(0, 5).map(s => ({ n: line(s.n, 60), u: web(s.u) })).filter(s => s.n && s.u) };
    if (!x.s || !x.src.length) continue;
    x.rel = old ? old.rel : own('news', x.slug || x.t, '');
    DB.news[id] = x;
  }
}

const state = x => (!x.last ? ['', 'Open: see the last date on the advert'] : left(x.last) < 0 ? ['c', 'Closed on ' + says(x.last)] : left(x.last) === 0 ? ['u', 'Last day today'] : [left(x.last) <= 7 ? 'u' : '', `Open: ${left(x.last)} day${left(x.last) > 1 ? 's' : ''} left`]);
const closed = x => (x.last ? left(x.last) < 0 : Date.parse(today) - Date.parse(x.day) > 45 * DAY);
const badge = x => { const [c, w] = closed(x) && !x.last ? ['c', 'Older advert: it may be closed'] : state(x); return `<span class="st16 ${c}">${esc(w)}</span>`; };

function advert(x) {
  const g = match(x.t), shut = closed(x), what = x.org ? `${x.t}, ${x.org}` : x.t;
  const title = cut(shut ? `${what}: closed${x.last ? ' ' + short(x.last) : ''}, how to prepare for the next one` : x.last ? `${what}: last date ${short(x.last)}` : `${what}: who can apply and the test`, 100);
  const desc = cut([x.last ? `Last date ${says(x.last)}.` : '', x.posts ? `Posts: ${x.posts}.` : '', x.edu ? `Education: ${x.edu}.` : '', x.age ? `Age: ${x.age}.` : '', 'What the official advert says, and how to prepare for the test.'].filter(Boolean).join(' '));
  const rows = [['Published by', x.org], ['Posts or seats', x.posts], ['Grade', x.bps], ['Education', x.edu], ['Age', x.age], ['Domicile', x.dom], ['Fee', x.fee], ['Applications open', x.opens ? says(x.opens) : ''], ['Last date', x.last ? says(x.last) : ''], ['Test date', x.test ? says(x.test) : ''], ['Where to apply', x.apply]];
  const links = near(x.t + ' ' + x.org), qs = tries(g ? g.u : (links.find(l => l.q) || {}).u || C.tryPage || '');
  const url = C.url + x.rel;
  // Google shows single open jobs in its own job list; an advert with several posts is not one job, so it says nothing there
  const one = C.jobs && !shut && x.last && x.org && !/,| and |&|\//.test(x.t.replace(/\([^)]*\)/g, ''));
  const job = one ? ld({ '@context': 'https://schema.org', '@type': 'JobPosting', title: x.t, datePosted: x.day, validThrough: x.last + 'T23:59:00+05:00', directApply: false,
    hiringOrganization: { '@type': 'Organization', name: x.org }, jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressCountry: 'PK' } },
    description: '<p>' + esc(what) + '.</p><ul>' + rows.filter(r => r[1]).map(r => `<li>${esc(r[0])}: ${esc(r[1])}</li>`).join('') + '</ul><p>Read the official advert before you apply.</p>', identifier: { '@type': 'PropertyValue', name: x.org, value: 'advert-' + x.id } }) : '';
  const body = nav(`<a href="./">${esc(C.advertsName)}</a>`) + `<h1>${esc(x.t)}</h1><p class="sub">${esc(x.org)}</p><p>${badge(x)}</p>` +
    (shut ? `<p>This advert has closed. Its facts stay here because the same post usually comes again: the time until then is the time to prepare.</p>` : '') +
    `<h2>What the advert says</h2>${table(rows)}<p class="warn">Copied from the official advert by our studio. The advert itself is always final: read it before you apply${x.url ? `, <a href="${esc(x.url)}" rel="nofollow noopener">here on the official website</a>` : ''}.</p>` +
    (x.img ? `<img class="shot16" src="${esc(x.img)}" alt="Official advert: ${esc(what)}" loading="lazy">` : '') +
    (shut ? '' : `<h2>Before the last date</h2>` + list(['Read the whole advert: education, age on the closing date and domicile.', 'Keep your CNIC, domicile, result cards and a photo ready as files on your phone.', 'Apply on the official website only, and keep the receipt of the fee.', 'Do not wait for the last day: the official websites are slow then.', 'Start on the test today, because the time after the last date is short.'])) +
    (g || links.length ? '<h2>Prepare for it</h2><ul class="list">' + (g ? `<li><a href="../${esc(g.u)}">${esc(g.n)}: eligibility, test pattern and career</a></li>` : '') + links.map(l => `<li><a href="../${esc(l.u)}">${esc(l.n)}</a></li>`).join('') + '</ul>' : '') +
    (qs ? `<h2>Try these questions</h2>${qs}` : '') + cta('advert', g && g.go, C.practise) + share(title, x.rel) + `<p><a href="./">${esc(C.advertsName)} ›</a> · <a href="../news/">Exam news ›</a></p>`;
  return [x.rel, page({ title, desc, rel: x.rel, body, img: x.img, head: crumbs([[C.name, C.url], [C.advertsName, C.url + 'adverts/'], [x.t, url]]) + job })];
}

function story(x) {
  const links = near(x.t + ' ' + x.s), g = match(x.t), qs = tries(g ? g.u : (links.find(l => l.q) || {}).u || C.tryPage || '');
  const url = C.url + x.rel, upd = x.upd && x.upd > x.day ? x.upd : x.day;
  const body = nav('<a href="./">Exam news</a>') + `<h1>${esc(x.t)}</h1><p class="sub">${esc(says(x.day))}${upd !== x.day ? ' · updated ' + esc(says(upd)) : ''}</p><p>${esc(x.s)}</p>` + table(x.facts) + list(x.pts) +
    (x.todo.length ? '<h2>What to do now</h2>' + list(x.todo) : '') +
    `<p class="warn">Source: ${x.src.map(s => `<a href="${esc(s.u)}" rel="nofollow noopener">${esc(s.n)}</a>`).join(', ')}. Dates can change: the official notice is always final.</p>` +
    (g || links.length ? '<h2>Prepare for it</h2><ul class="list">' + (g ? `<li><a href="../${esc(g.u)}">${esc(g.n)}</a></li>` : '') + links.map(l => `<li><a href="../${esc(l.u)}">${esc(l.n)}</a></li>`).join('') + '</ul>' : '') +
    (qs ? `<h2>Try these questions</h2>${qs}` : '') + cta('news', g && g.go, C.practise) + share(x.t, x.rel) + `<p><a href="./">More exam news ›</a> · <a href="../adverts/">${esc(C.advertsName)} ›</a></p>`;
  return [x.rel, page({ title: x.t, desc: cut(x.s), rel: x.rel, body, kind: 'article', head: crumbs([[C.name, C.url], ['Exam news', C.url + 'news/'], [x.t, url]]) +
    ld({ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: x.t.slice(0, 110), datePublished: x.day + 'T08:00:00+05:00', dateModified: upd + 'T08:00:00+05:00', mainEntityOfPage: url, image: [C.url + 'og.png'],
      author: { '@type': 'Organization', name: C.name, url: C.url }, publisher: { '@type': 'Organization', name: C.name, logo: { '@type': 'ImageObject', url: C.url + 'icon-512.png' } } }) })];
}

function hubs() {
  const month = new Date(today + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const all = Object.values(DB.adverts), open = all.filter(x => !closed(x)).sort((a, b) => (a.last || '9').localeCompare(b.last || '9') || b.id - a.id);
  const shut = all.filter(closed).sort((a, b) => (b.last || b.day).localeCompare(a.last || a.day)).slice(0, 60);
  const row = x => `<a class="it16" href="${esc(x.rel.split('/')[1])}"><b>${esc(x.t)}</b><small>${esc([x.org, x.posts && 'Posts: ' + x.posts, x.edu].filter(Boolean).join(' · '))}</small>${badge(x)}</a>`;
  const news = Object.values(DB.news).sort((a, b) => b.day.localeCompare(a.day) || b.id.localeCompare(a.id));
  const nrow = (x, up = '') => `<a class="it16" href="${up}${esc(x.rel.split('/')[1])}"><b>${esc(x.t)}</b><small>${esc(says(x.day))}</small></a>`;
  return [
    ['adverts/index.html', page({ rel: 'adverts/index.html', title: C.advertsTitle.replace('{month}', month), desc: cut(C.advertsDesc.replace('{n}', open.length)),
      head: crumbs([[C.name, C.url], [C.advertsName, C.url + 'adverts/']]), body: nav(esc(C.advertsName)) + `<h1>${esc(C.advertsTitle.replace('{month}', month))}</h1><p class="sub">${esc(C.advertsIntro)}</p>` +
        (open.length ? open.map(row).join('') : '<p>No open advert has been found today. The official websites are looked at every few hours, and a new one stands here the same day.</p>') +
        (shut.length ? '<h2>Closed</h2>' + shut.map(row).join('') : '') + (news.length ? '<h2>Exam news</h2>' + news.slice(0, 6).map(x => nrow(x, '../news/')).join('') : '') + cta('advert', '', C.practise) })],
    ['news/index.html', page({ rel: 'news/index.html', title: C.newsTitle, desc: cut(C.newsDesc), head: crumbs([[C.name, C.url], ['Exam news', C.url + 'news/']]),
      body: nav('Exam news') + `<h1>${esc(C.newsTitle)}</h1><p class="sub">${esc(C.newsIntro)}</p>` + (news.length ? news.slice(0, 80).map(x => nrow(x)).join('') : '<p>Nothing new today. Date sheets, results and registrations stand here the same day they are announced.</p>') +
        (open.length ? `<h2>${esc(C.advertsName)}</h2>` + open.slice(0, 5).map(x => row(x).replace('href="', 'href="../adverts/')).join('') : '') + cta('news', '', C.practise) })],
    ['news/feed.xml', `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(C.name)}: exam news</title><link>${C.url}news/</link><description>${esc(C.newsDesc)}</description>` +
      news.slice(0, 20).map(x => `<item><title>${esc(x.t)}</title><link>${esc(C.url + x.rel)}</link><guid>${esc(C.url + x.rel)}</guid><pubDate>${new Date(x.day + 'T03:00:00Z').toUTCString()}</pubDate><description>${esc(x.s)}</description></item>`).join('') + '</channel></rss>']];
}

take(await load());
const keepNews = Object.values(DB.news).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 600);
DB.news = Object.fromEntries(keepNews.map(x => [x.id, x]));
const made = [...Object.values(DB.adverts).map(advert), ...Object.values(DB.news).map(story), ...hubs()];
const now = new Set(made.map(m => m[0]));
let wrote = 0;
for (const [rel, html] of made) {
  const f = path.join(ROOT, rel), h = crypto.createHash('sha1').update(html).digest('hex').slice(0, 12), p = DB.pages[rel];
  if (!p || p.h !== h) DB.pages[rel] = { h, d: today };
  if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== html) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); wrote++; }
}
for (const rel of Object.keys(DB.pages)) if (!now.has(rel)) { delete DB.pages[rel]; fs.rmSync(path.join(ROOT, rel), { force: true }); wrote++; }
const urls = made.filter(m => m[0].endsWith('.html')).map(([rel]) => `<url><loc>${esc(C.url + rel.replace(/index\.html$/, ''))}</loc><lastmod>${DB.pages[rel].d}</lastmod></url>`);
fs.writeFileSync(path.join(ROOT, 'sitemap-fresh.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
fs.writeFileSync(DATA, JSON.stringify(DB, null, 1));
console.log(`fresh: ${Object.keys(DB.adverts).length} adverts, ${Object.keys(DB.news).length} news, ${wrote} files written`);
