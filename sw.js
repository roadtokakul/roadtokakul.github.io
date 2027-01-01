/* Road to Kakul — offline support. The app is one page; keep it cached and refresh it in the background.
   2.9: the phone can wake it while the app is closed - a push from the Road to Kakul team (sent by the studio) or
   Chrome's periodic refresh for installed apps. It then looks for what is new (a team message or new messages in the
   Community chat, a new answer from the team, news), shows one notification, and a tap opens that place. */
const CACHE = 'rtk-5.11.0-mydhp3pz';
const META = 'rtk-meta';                 // what the app last showed: kept across versions
const CORE = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'privacy.html', 'fonts/inter.woff2', 'fonts/barlowc-600.woff2', 'fonts/barlowc-700.woff2'].concat(["part-q.bin?v=aa86861187","part-x.bin?v=4368c48d9a"]);
const KEEP = ["part-q.bin?v=aa86861187","part-x.bin?v=4368c48d9a","part-u.bin?v=e715b1e945","part-s.bin?v=a8d053bd2b","bank40.bin?v=ca8962ea10"];              // 3.52: files named by a hash (the parts of src/pro42.js, the extra questions)
self.addEventListener('install', e => {
  // 3.52: the page was downloaded twice (as ./ and as index.html): once is enough. On an update the new page is asked for
  // afresh, and the big files that did not change (their address holds a hash) move over instead of being downloaded again.
  e.waitUntil((async () => {
    const c = await caches.open(CACHE), old = (await caches.keys()).filter(k => k !== CACHE && k !== META && k.startsWith('rtk-'));
    for (const k of old) { const o = await caches.open(k); for (const r of await o.keys()) if (/\/(fonts|t)\//.test(r.url) || KEEP.some(f => r.url.endsWith('/' + f))) { const x = await o.match(r); if (x) await c.put(r, x); } }
    const miss = []; for (const f of CORE) if (!(await c.match(f))) miss.push(old.length && f === './' ? new Request(f, { cache: 'no-cache' }) : f);
    await c.addAll(miss);
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== META).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // the question pack and payments go straight to the network
  if (/[?&]fresh=/.test(u.search) || /\/pdf\//.test(u.pathname)) return;           // the Refresh button wants the internet's copy (it was given the phone's own)
  e.respondWith(caches.open(CACHE).then(async c => {
    const root = new URL('./', location).pathname, home = e.request.mode === 'navigate' && (u.pathname === root || u.pathname === root + 'index.html');
    const v = /[?&]v=/.test(u.search);                 // a file named by its hash: that very one, never an older copy
    const hit = await c.match(home ? './' : e.request, { ignoreSearch: !v });
    if (hit && (v || /\/fonts\/(?!jnn)/.test(u.pathname))) return hit;   // the Latin fonts never change; the Urdu one grows with the app's words
    const net = fetch(e.request).then(r => { if (r && r.ok) c.put(home ? './' : e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});

/* ---------- notifications (2.9) ---------- */
async function meta() {
  try { const r = await (await caches.open(META)).match('meta.json'); return r ? await r.json() : {}; } catch (e) { return {}; }
}
async function saveMeta(m) {
  try { await (await caches.open(META)).put('meta.json', new Response(JSON.stringify(m), { headers: { 'content-type': 'application/json' } })); } catch (e) { }
}
// What to tell the aspirant, most important first: a team message, a new answer, news, new chat messages. null: nothing new.
function decide(m, chat, pack, paid, rank, note) {
  // 3.38: the payment this phone sent for approval is approved - the best news first (told once per Transaction ID)
  if (paid && paid.pass === 'active' && m.wait && m.opTold !== m.wait.tid) {
    if (m.wait.sp) return { title: 'Your speaking course is open 🎉', body: 'Your payment is confirmed. All thirty days are yours. Ten minutes today is a good start.', go: 'speak', tag: 'rtk-open', op: m.wait.tid };
    return m.wait.lib ? { title: 'Your library is open 🎉', body: 'Your payment is confirmed. All twelve summaries are yours - tap to start reading.', go: 'home', tag: 'rtk-open', op: m.wait.tid }
      : { title: 'Your pass is open 🎉', body: 'Your payment is confirmed and everything is unlocked. Tap to start - make today count.', go: 'home', tag: 'rtk-open', op: m.wait.tid };
  }
  // 5.7: the speaking room this phone has a seat in begins soon (the studio wakes the phone about a quarter of an hour before)
  if (m.room && m.room.at && Date.now() > m.room.at - 25 * 6e4 && Date.now() < m.room.at + 5 * 6e4 && m.rmTold !== m.room.id) {
    const left = Math.round((m.room.at - Date.now()) / 6e4);
    return { title: left > 1 ? 'Your speaking room begins in ' + left + ' minutes' : 'Your speaking room begins now', body: 'The others are coming too. Earphones in, one topic, twenty minutes.', go: 'room', tag: 'rtk-room', rm: m.room.id };
  }
  // 3.51: the team's private answer to this phone (told once; the app shows it whole)
  if (note && note.id > (m.ntTold || 0)) return { title: 'The team answered you', body: String(note.text).slice(0, 180), go: 'home', tag: 'rtk-note', nt: note.id };
  const since = Math.max(m.seen || 0, m.told || 0), mine = m.mine || [];
  const msgs = ((chat && chat.ok && chat.msgs) || []).filter(x => x && x.m && x.t > since && !mine.includes(x.c) && !(m.hidden || []).includes(x.t) && !(m.block || []).includes(x.u) &&
    !(x.u === 'team' && /^(☀️ Today's mission|🌙 Tonight's challenge|📊 This week|Welcome .{1,120}! 👋)/.test(x.m)));      // 4.5.1: no notification for the old daily posts
  const team = msgs.filter(x => x.u === 'team').pop();
  if (team) return { title: 'Road to Kakul team', body: String(team.m).slice(0, 180), go: 'chat', tag: 'rtk-team', told: team.t };
  // 3.12: keep the aspirant - a note a day or two before the pass ends, about what they keep (not about paying), and one
  // "your progress is saved" note after it ends
  const now = Date.now(), until = m.until || 0;
  // 3.47: a festive promo code (studio 13.85.0) - once at launch and once on the final day of multi-day offers, never to a phone with a long pass left
  const pr = pack && pack.config && pack.config.sites && pack.config.sites.rtk && pack.config.sites.rtk.promo;
  const promoOn = !!(pr && pr.code && (pr.pct || pr.pcts) && (pr.start || 0) <= now && now < pr.until);
  const promoMs = promoOn ? (pr.months || []).filter(x => x === 3 || x === 6) : [];
  const promoVals = promoOn && pr.pcts ? promoMs.map(x => +pr.pcts[String(x)] || 0).filter(Boolean).sort((a, b) => a - b) : [];
  const promoU = promoVals.filter((v, i, a) => a.indexOf(v) === i);
  const promoLbl = promoU.length > 1 ? promoU[0] + '%–' + promoU[promoU.length - 1] + '%' : (promoU[0] || (pr && pr.pct) || 0) + '%';
  if (!m.play && promoOn && !(m.paid && !(until && until - now < 14 * 864e5))) {
    const lastDay = pr.until - (pr.start || 0) > 36 * 3600e3 && pr.until - now <= 864e5;
    const prKey = lastDay ? pr.id + ':last' : pr.id;
    if (m.prTold !== prKey) {
      const lens = promoMs.length ? promoMs.join(' and ') + ' month' : 'longer';
      const end = pr.until - now < 864e5 ? 'midnight tonight' : 'midnight on ' + new Date(pr.until + 5 * 3600e3 - 1).toUTCString().slice(0, 11).replace(',', '');   // the end of that Pakistan day
      const title = (lastDay ? '⏰ Last day — ' : '🎉 ') + promoLbl + ' off: code ' + pr.code;
      return { title, body: (pr.t ? pr.t + '. ' : '') + promoLbl + ' off the ' + lens + ' passes until ' + end + '. Tap to use it.', go: 'pay', tag: 'rtk-promo', pr: prKey };
    }
  }
  const renewWin = promoOn ? 7 * 864e5 : 2 * 864e5;
  const renewGap = until - now < 2 * 864e5 ? 20 * 3600e3 : 48 * 3600e3;
  if (until > now && until - now < renewWin && now - (m.renewTold || 0) > renewGap) {
    const h = Math.max(1, Math.round((until - now) / 3600e3)), days = Math.ceil((until - now) / 864e5);
    const title = h < 24 ? 'Your pass ends today' : h < 48 ? 'Your pass ends tomorrow' : 'Your pass ends in ' + days + ' days';
    const tail = m.play ? '' : (promoOn ? ' Renew with code ' + pr.code + ' for ' + promoLbl + ' off.' : ' Renew in one tap and keep going.');
    return { title, body: 'Your plan, mocks, streak and progress stay with you.' + tail, go: m.play ? 'home' : 'pay', tag: 'rtk-renew', renew: true };
  }
  const winSpan = promoOn ? 30 * 864e5 : 10 * 864e5;
  const winKey = promoOn ? String(until) + ':' + pr.id : until;
  if (!m.play && until && until <= now && now - until < winSpan && m.winFor !== winKey) {
    const body = promoOn
      ? 'Everything you practised is still here. Come back now with code ' + pr.code + ' for ' + promoLbl + ' off.'
      : 'Everything you practised is still here. Pick up where you left off — passes start at Rs 999 a month.';
    return { title: 'Your progress is saved', body, go: 'pay', tag: 'rtk-renew', win: winKey };
  }
  // 3.36: the free weekly initial test (Sunday 18:00-23:30 Pakistan time) - told once a week, never after this phone sat it
  const pk = new Date(now + 5 * 3600e3), wk = pk.toISOString().slice(0, 10);
  if (m.wkOn && pk.getUTCDay() === 0 && pk.getUTCHours() >= 18 && pk.getUTCHours() * 60 + pk.getUTCMinutes() < 23 * 60 + 30 && m.wkDone !== wk && m.wkTold !== wk) {
    return { title: 'The weekly test is open now', body: '50 questions in 30 minutes, the same paper for every student. Free. Open until midnight - see where you stand.', go: 'week32', tag: 'rtk-weekly', wk };
  }
  // 3.37: a streak about to break - practised yesterday, not yet today, from 19:00 Pakistan time, once a day
  const yday = new Date(now + 5 * 3600e3 - 864e5).toISOString().slice(0, 10);
  if ((m.streak || 0) >= 2 && m.lastDay === yday && pk.getUTCHours() >= 19 && m.stTold !== wk) {
    return { title: 'Your ' + m.streak + '-day streak ends at midnight', body: '10 questions keep it alive. It takes about 5 minutes.', go: 'home', tag: 'rtk-streak', st: wk };
  }
  // 5.1: the evening after a first day (no streak yet): most students who leave, leave here
  if (m.lastDay === yday && pk.getUTCHours() >= 19 && m.stTold !== wk) {
    return { title: '10 questions for today', body: ((m.dn || 0) >= 5 ? 'Yesterday you answered ' + m.dn + '. ' : '') + 'Ten today start a streak. About 5 minutes.', go: 'home', tag: 'rtk-streak', st: wk };
  }
  // 5.1: three days or more without practice - one friendly note per absence, never a second
  const away = m.lastDay ? Math.round((Date.parse(wk) - Date.parse(m.lastDay)) / 864e5) : 0;
  if (away >= 3 && away <= 21 && pk.getUTCHours() >= 17 && m.cbTold !== m.lastDay) {
    return { title: 'Your plan is where you left it', body: away + ' days without practice. 10 questions today and you are back on your road.', go: 'home', tag: 'rtk-back', cb: m.lastDay };
  }
  // 3.39: Monday - this phone's place in yesterday's weekly test (asked from the backend), told once
  if (rank && rank.rank && rank.week && rank.week === m.wkLast && m.rkTold !== rank.week) {
    const me = rank.me || {}, beat = rank.of > 1 ? ' - ahead of ' + rank.pct + '% of students' : '';
    return { title: 'You placed #' + rank.rank + ' of ' + rank.of + " in Sunday's test", body: 'Your score: ' + me.score + '/' + me.n + beat + '. The next paper opens on Sunday at 6 pm.', go: 'week32', tag: 'rtk-result', rk: rank.week };
  }
  const qa = ((pack && pack.qa) || []).filter(x => x && x.q && x.a);
  if (qa.length && m.qa !== undefined && qa[0].q !== m.qa) return { title: 'New answer from the team', body: String(qa[0].q).slice(0, 160), go: 'ask', tag: 'rtk-qa', qa: qa[0].q };
  const course = m.course || '';         // the same news the app shows: for everyone, or for this aspirant's course
  const news = ((pack && pack.news) || []).filter(x => x && x.t && (!x.c || !x.c.length || x.c.includes('all') || x.c.includes(course)));
  if (news.length && m.news !== undefined && news[0].t !== m.news) return { title: 'Road to Kakul news', body: String(news[0].t).slice(0, 160), go: 'news', tag: 'rtk-news', news: news[0].t };
  if (msgs.length) {
    const last = msgs[msgs.length - 1];
    return { title: 'Community chat', body: (msgs.length === 1 ? '' : msgs.length + ' new messages · ') + (last.n || 'Aspirant') + ': ' + String(last.m).slice(0, 110), go: 'chat', tag: 'rtk-chat', told: last.t };
  }
  // 3.10: a phone where the app is not installed is reminded to install it (paid: daily, else every three days)
  if (m.noinst && Date.now() - (m.instTold || 0) > (m.paid ? 20 : 68) * 3600e3) {
    return m.paid ? { title: 'Keep your pass safe', body: 'Install Road to Kakul in one tap so your pass and progress stay on your phone.', go: 'install', tag: 'rtk-install', inst: true }
      : { title: 'Install Road to Kakul', body: 'One tap installs it: opens like an app, works offline and keeps your progress.', go: 'install', tag: 'rtk-install', inst: true };
  }
  return null;
}
async function check(push) {
  const m = await meta();
  if (!m.on) return null;
  const since = Math.max(m.seen || 0, m.told || 0);
  let chat = null, pack = null;
  try { if (m.chat) chat = await (await fetch(m.chat + '?chat=general&since=' + since, { cache: 'no-store' })).json(); } catch (e) { }
  try { if (m.pack) pack = await (await fetch(m.pack + '?t=' + Math.floor(Date.now() / 60e3), { cache: 'no-store' })).json(); } catch (e) { }
  let paid = null;                       // 3.38: a payment waiting for approval - is it approved now?
  try { if (m.wait && m.wait.tid && m.api && m.opTold !== m.wait.tid) paid = await (await fetch(m.api.replace(/\/+$/, '') + '/pass/check?tid=' + encodeURIComponent(m.wait.tid) + '&dev=' + encodeURIComponent(m.dev || ''), { cache: 'no-store' })).json(); } catch (e) { }
  let rank = null;                       // 3.39: Monday 09:00-22:00 Pakistan time, after a Sunday test this phone sat
  const pk = new Date(Date.now() + 5 * 3600e3), sun = new Date(Date.now() + 5 * 3600e3 - 864e5).toISOString().slice(0, 10);
  try { if (pk.getUTCDay() === 1 && pk.getUTCHours() >= 9 && pk.getUTCHours() < 22 && m.wkLast === sun && m.rkTold !== sun && m.api && m.dev) rank = await (await fetch(m.api.replace(/\/+$/, '') + '/weekly?app=rtk&week=' + sun + '&dev=' + encodeURIComponent(m.dev), { cache: 'no-store' })).json(); } catch (e) { }
  let note = null;                       // 3.51: an answer from the team waiting for this phone
  try { if (m.api && m.dev) note = ((await (await fetch(m.api.replace(/\/+$/, '') + '/notes?app=rtk&dev=' + encodeURIComponent(m.dev), { cache: 'no-store' })).json()).items || []).pop() || null; } catch (e) { }
  const n = decide(m, chat, pack, paid, rank, note);
  if (!n) {
    if (!push) return null;
    // Chrome wants every push to show something - unless the app is open in front of the aspirant
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }).catch(() => []);
    if (open.some(c => c.visibilityState === 'visible')) return null;
    // the aspirant has already seen it (or wrote it): a quiet, true note - no sound, nothing made up
    const busy = ((chat && chat.ok && chat.msgs) || []).some(x => x && x.t > Date.now() - 864e5);
    return self.registration.showNotification('Road to Kakul', { body: busy ? 'The Community chat is active. Tap to join in.' : 'You’re all caught up. Tap to open the app.', icon: 'icon-192.png', badge: 'icon-192.png', tag: 'rtk', silent: true, data: { go: busy ? 'chat' : 'home' } });
  }
  if (n.told) m.told = Math.max(m.told || 0, n.told);
  if (n.qa) m.qa = n.qa;
  if (n.news) m.news = n.news;
  if (n.inst) m.instTold = Date.now();
  if (n.renew) m.renewTold = Date.now();
  if (n.win) m.winFor = n.win;
  if (n.wk) m.wkTold = n.wk;
  if (n.st) m.stTold = n.st;
  if (n.cb) m.cbTold = n.cb;
  if (n.op) m.opTold = n.op;
  if (n.rm) m.rmTold = n.rm;
  if (n.rk) m.rkTold = n.rk;
  if (n.pr) m.prTold = n.pr;
  if (n.nt) m.ntTold = n.nt;
  await saveMeta(m);                     // told once: never the same thing twice
  return self.registration.showNotification(n.title, { body: n.body, icon: 'icon-192.png', badge: 'icon-192.png', tag: n.tag, renotify: true, data: { go: n.go, tag: n.tag } });
}
// a push also brings the newest version of the app, ready for the next open
self.addEventListener('push', e => { e.waitUntil(Promise.all([self.registration.update().catch(() => { }), check(true)])); });
self.addEventListener('periodicsync', e => {
  if (e.tag === 'rtk-refresh') e.waitUntil(Promise.all([self.registration.update().catch(() => { }), check(false)]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const go = (e.notification.data && e.notification.data.go) || 'home';
  const seen = caches.open(META).then(c => c.put('open.json', new Response(JSON.stringify({ at: Date.now(), tag: (e.notification.data && e.notification.data.tag) || 'rtk' })))).catch(() => { });     // 5.1: the app counts "opened from a notification"
  e.waitUntil(seen.then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true })).then(cs => {
    const c = cs.find(x => 'focus' in x);
    if (c) { c.postMessage({ rtkGo: go }); return c.focus(); }
    return self.clients.openWindow('./#' + go);
  }));
});
