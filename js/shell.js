// OJT Logbook look around the existing pages. Login, database and biometrics stay in their own files.
import { supabase } from './supabase-client.js';
import './offline.js';
import './bell.js';
import './approval.js';
import { getProfile, logout } from './auth.js';
import './reminders.js';
import './lock.js';
import { swr } from './cache.js';
import { getAppButton } from './getapp.js';

// Installable app
document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: 'manifest.webmanifest' }));


if (location.hostname === '127.0.0.1') location.replace(location.href.replace('127.0.0.1', 'localhost'));
const REQUIRED_HOURS = 1800;
const page = location.pathname.split('/').pop().replace('.html', '');
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || '', textContent: text || '' });
const main = document.querySelector('main');
const ic = n => el('span', `nx-ic li li-${n}`);
const signedOut = page === 'login' || page === 'register';
// Use the saved profile so the whole menu appears at once, with no waiting on the server
const saved = JSON.parse(localStorage.getItem('profile') || 'null');
const profileNow = saved ? Promise.resolve(saved) : getProfile();
// Home goes straight to the dashboard, skipping the opening screen in index.html
const homeUrl = { student: 'student.html', instructor: 'instructor.html', supervisor: 'supervisor.html' }[saved?.role] || 'index.html';
if (signedOut) main.classList.add('auth');

const report = m => supabase.rpc('log_error', { p_page: page, p_message: String(m) }).then(() => {}, () => {});
const original = console.error;
console.error = (...a) => { original(...a); report(a.map(x => x?.message || x).join(' ')); };
addEventListener('error', e => report(e.message));
addEventListener('unhandledrejection', e => report(e.reason?.message || e.reason));
profileNow.then(async me => {
  if (me?.role === 'instructor') {
    const p = el('a', 'ojt-nav-btn' + (page === 'progress' ? ' active' : ''), 'Student Progress'); p.href = 'progress.html'; p.prepend(ic('users'));
    document.querySelector('.ojt-nav-links')?.append(p);
    for (const [id, icon, label] of [['supervisor', 'clipboard-list', 'Placements & Flagged Days'], ['compliance', 'clipboard-list', 'Compliance']]) {
      const l = el('a', 'ojt-nav-btn' + (page === id ? ' active' : ''), label); l.href = `${id}.html`; l.prepend(ic(icon));
      document.querySelector('.ojt-nav-links')?.append(l);
    }
    const a = el('a', 'ojt-nav-btn' + (page === 'admin' ? ' active' : ''), 'Admin'); a.href = 'admin.html'; a.prepend(ic('wrench'));
    document.querySelector('.ojt-nav-links')?.append(a);
    const k = el('a', 'ojt-nav-btn' + (page === 'book' ? ' active' : ''), 'OJT Book'); k.href = 'book.html'; k.prepend(ic('book-open')); document.querySelector('.ojt-nav-links')?.append(k);
    const t = el('a', 'ojt-nav-btn' + (page === 'map' ? ' active' : ''), 'Time-In Map'); t.href = 'map.html'; t.prepend(ic('map-pin')); document.querySelector('.ojt-nav-links')?.append(t);
  } else if (me && me.role !== 'supervisor') {
    const r = el('a', 'ojt-nav-btn', 'Resume & Letter'); r.href = 'records.html#resume'; r.prepend(ic('file-text'));
    if (page === 'records' && location.hash === '#resume') r.classList.add('active');
    r.onclick = () => r.closest('nav').classList.remove('nx-open'); document.querySelector('.ojt-nav-links')?.append(r);
    const k = el('a', 'ojt-nav-btn' + (page === 'book' ? ' active' : ''), 'OJT Book'); k.href = 'book.html'; k.prepend(ic('book-open')); document.querySelector('.ojt-nav-links')?.append(k);
    const { data } = await supabase.from('features').select('*');
    const hide = { time: '#timeBtn', journal: '#journalForm', weekly: '#weeklyForm' };
    for (const f of data || []) if (!f.enabled && hide[f.name]) document.head.append(el('style', '', `${hide[f.name]}{display:none!important}`));
  }
}).catch(() => {});

// Supervisors get their own menu; the student pages do not apply to them
const bossless = [['', 'house', 'Home'], ['#attendance', 'clipboard-list', 'Intern Attendance'], ['#workplace', 'map-pin', 'My Workplace']];
const supLinks = cls => bossless.map(([hash, icon, label]) => {
  const a = el('a', cls); a.href = `supervisor.html${hash}`; a.dataset.sup = hash; a.append(ic(icon), ` ${label}`);
  a.onclick = () => a.closest('.ojt-nav')?.classList.remove('nx-open');
  return a;
});
const markSup = () => document.querySelectorAll('[data-sup]').forEach(a => {
  const on = page === 'supervisor' && a.dataset.sup === (location.hash === '#' ? '' : location.hash);
  if (a.classList.contains('ojt-nav-btn')) a.classList.toggle('active', on);
  else on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
});
addEventListener('hashchange', markSup);

const shell = el('div', 'ojt-shell'), app = el('div', 'ojt-app'), header = el('div', 'ojt-header');
const brand = el('a', 'ojt-header-brand'), words = el('div'), badge = el('img');
brand.href = homeUrl; brand.style.cssText = 'display:flex;align-items:center;gap:14px;text-decoration:none;color:inherit';
badge.src = 'images/ctu-logo.webp'; badge.alt = ''; badge.width = badge.height = 46; badge.onerror = () => badge.remove();
words.append(el('h1', 'disp', 'OJT Logbook'), el('p', '', 'Daily time record and on-the-job training, CTU San Fernando - Extension Campus'));
brand.append(badge, words);
const toggle = el('button', 'ojt-icon-btn');
const theme = t => { shell.dataset.theme = document.documentElement.dataset.theme = t; toggle.replaceChildren(ic(t === 'dark' ? 'sun' : 'moon')); toggle.title = 'Light or dark mode'; toggle.setAttribute('aria-label', toggle.title); };
theme(localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
toggle.onclick = () => { const t = shell.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('theme', t); theme(t); };
const tools = el('div', 'ojt-header-actions');
tools.append(toggle);
const get = getAppButton();
if (get) { get.className = 'ojt-icon-btn'; get.style.cssText = 'width:auto;padding:0 12px;white-space:nowrap'; tools.prepend(get); }
header.append(brand, tools);

const pages = [['dtr', 'clock', 'Attendance'], ['journal', 'notebook-pen', 'Daily Journal'], ['weekly', 'calendar-check', 'Weekly'], ['meeting', 'users', 'Meetings'], ['eval', 'star', 'Ratings']];
document.querySelectorAll('body nav').forEach(n => n.remove());
document.querySelector('header')?.remove();
app.append(header);
if (!signedOut) {
  const nav = el('nav', 'ojt-nav'), links = el('div', 'ojt-nav-links'), menu = el('button', 'ojt-icon-btn nx-hamb', '☰');
  header.prepend(menu); menu.setAttribute('aria-label', 'Open menu');
  menu.onclick = () => nav.classList.toggle('nx-open');
  // Decided at once from the saved profile, so a supervisor never sees the student menu
  const role = JSON.parse(localStorage.getItem('profile') || 'null')?.role;
  const sup = role === 'supervisor' || (page === 'supervisor' && role !== 'instructor');
  if (sup) links.append(...supLinks('ojt-nav-btn'));
  for (const [id, icon, label] of sup ? [] : [['home', 'house', 'Home'], ...pages]) {
    const a = el('a', 'ojt-nav-btn' + (id === 'home' && !['records', 'profile', 'schedule', 'map', 'progress', 'supervisor', 'compliance'].includes(page) ? ' active' : ''));
    a.href = id === 'home' ? homeUrl : `records.html#${id}`;
    a.append(ic(icon), ` ${label}`);
    a.onclick = () => nav.classList.remove('nx-open');
    links.append(a);
  }
  nav.append(links);
  // Tapping outside the open menu (or pressing Esc) closes it
  const shade = el('div', 'nx-scrim'), close = () => nav.classList.remove('nx-open');
  shade.onclick = close; addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  app.append(nav, shade);
  const here = page || 'index';
  const mark = () => links.querySelector('[data-sup]') ? markSup() : links.querySelectorAll('a').forEach(a => a.classList.toggle('active', page === 'records' ? a.hash === (location.hash || '#dtr') : a.getAttribute('href') === `${here}.html`));
  if (sup) markSup();
  addEventListener('hashchange', () => { nav.classList.remove('nx-open'); mark(); }); setTimeout(mark, 800);
  const bye = el('button', 'ojt-btn ojt-btn-outline nx-logout', 'Log Out'); bye.onclick = logout; nav.append(bye);
  profileNow.then(async me => {
    if (!me) return;
    if (me.role === 'supervisor') { links.replaceChildren(...supLinks('ojt-nav-btn')); markSup(); }
    const key = `avatar:${me.id}`, load = () => supabase.from('profile_extras').select('avatar').eq('id', me.id).maybeSingle()
      .then(({ data, error }) => { if (!error) localStorage.setItem(key, data?.avatar || ''); return localStorage.getItem(key); });
    let avatar = localStorage.getItem(key);
    if (avatar === null) avatar = await load().catch(() => '');
    const tag = el('div', 'nx-sidehead'), who = el('span', '', me.full_name), img = el('img'), profileLink = el('a', 'ojt-nav-btn');
    img.src = avatar || 'images/doodle-badge.png';
    load().then(a => { img.src = a || 'images/doodle-badge.png'; }).catch(() => {}); img.width = img.height = 36; img.alt = ''; img.style.cssText = 'border-radius:50%;object-fit:cover';
    profileLink.href = me.role === 'student' ? 'records.html#profile' : 'profile.html';
    if (page === 'profile') profileLink.classList.add('active'); // A name tag, not a link: the Profile item below opens the profile
    const title = { student: 'Intern', supervisor: 'Supervisor', instructor: 'OJT Coordinator' }[me.role];
    if (title && title !== me.full_name) { const small = el('small', '', title); small.style.cssText = 'display:block;color:var(--color-text-muted);font-weight:400'; who.append(small); }
    tag.style.cssText = 'background:none;cursor:default';
    tag.append(img, who);
    profileLink.append(ic('user'), ' Profile');
    const plan = el('a', 'ojt-nav-btn' + (page === 'schedule' ? ' active' : ''));
    plan.href = 'schedule.html'; plan.append(ic('calendar-check'), ' Schedule');
    links.prepend(tag); links.append(plan, profileLink);
    if (me.role !== 'supervisor') mark();
  }).catch(console.error);
}
if (signedOut) main.prepend(Object.assign(el('img', 'auth-logo'), { src: 'images/ctu-logo.webp', alt: 'CTU logo' }));
app.append(main);
if (!signedOut) {
  const bar = el('nav', 'tabbar'), tab = (href, icon, label) => { const a = el('a'); a.href = href; a.append(ic(icon), label); if (href === homeUrl && !['records', 'profile', 'schedule', 'map', 'progress', 'supervisor', 'compliance'].includes(page)) a.setAttribute('aria-current', 'true'); return a; };
  const last = tab('records.html#profile', 'user', 'Profile');
  bar.append(tab(homeUrl, 'house', 'Home'), tab('records.html#dtr', 'clock', 'Time'), tab('records.html#journal', 'notebook-pen', 'Journal'), tab('records.html#weekly', 'calendar-check', 'Weekly'), last);
  app.append(bar);
  const supBar = () => { bar.replaceChildren(...supLinks(''), tab('profile.html', 'user', 'Profile')); if (page === 'profile') bar.lastChild.setAttribute('aria-current', 'true'); markSup(); };
  const cached = JSON.parse(localStorage.getItem('profile') || 'null')?.role;
  if (cached === 'supervisor' || (page === 'supervisor' && cached !== 'instructor')) supBar();
  getProfile().then(me => { if (me?.role === 'supervisor') supBar(); }).catch(console.error);
  getProfile().then(me => { if (me?.role === 'instructor') last.replaceWith(tab('records.html#meeting', 'users', 'Meetings')); }).catch(console.error);
}
shell.append(app); document.body.prepend(shell);

// Doodle background for the signed-in pages
if (!signedOut) import('./doodles.js').catch(console.error);

function dress() {
  const add = (q, ...c) => app.querySelectorAll(q).forEach(n => n.classList.add(...c));
  add('.card', 'ojt-panel'); add('input:not([type=radio],[type=checkbox]),textarea', 'ojt-input');
  add('select', 'ojt-select'); add('main table:not(.form table)', 'ojt-table');
  app.querySelectorAll('main button:not(.ojt-home-card)').forEach(b => {
    const outline = b.classList.contains('alt') || b.getAttribute('aria-pressed') === 'false';
    b.classList.add('ojt-btn'); b.classList.toggle('ojt-btn-outline', outline); b.classList.toggle('ojt-btn-primary', !outline);
  });
}
dress();
new MutationObserver(dress).observe(app, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });

async function home() {
  const me = await getProfile();
  if (!me) return;
  const box = el('div', 'ojt-main-content'), hi = el('p', 'disp'), grid = el('div', 'home-grid');
  const greet = nickname => { hi.textContent = `Hi, ${nickname || me.full_name.split(' ')[0]}`; };
  greet();
  swr(`nickname:${me.id}`, async () => (await supabase.from('profile_extras').select('nickname').eq('id', me.id).maybeSingle()).data?.nickname || '', greet).catch(console.error);
  hi.style.cssText = 'font-size:30px;font-weight:700;margin:8px 0 2px';
  if (me.role === 'student') box.append(el('span', 'id-badge', `ID ${me.student_id}`), el('span', 'id-badge', me.major));
  const strip = el('div', 'hi-strip'); strip.append(hi, el('p', '', 'Your on-the-job training record for CTU San Fernando - Extension Campus.')); box.append(strip);
  if (me.role === 'student') {
    const panel = el('div', 'card ojt-panel'), ring = el('div', 'ring'), text = el('b', '', 'Your hours'), track = el('div', 'ojt-progress-track'), bar = el('div', 'ojt-progress-fill');
    track.append(bar); panel.append(ring, text, track); box.append(panel);
    const min = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
    swr(`hours:${me.id}`, async () => {
      const { data, error } = await supabase.from('dtr').select('am_in,am_out,pm_in,pm_out').eq('student', me.id);
      if (error) throw error;
      return data.reduce((s, r) => s + [[r.am_in, r.am_out], [r.pm_in, r.pm_out]].reduce((x, [i, o]) => x + (i && o ? min(o) - min(i) : 0), 0), 0) / 60;
    }, total => {
      const pct = Math.min(100, total / REQUIRED_HOURS * 100);
      ring.textContent = `${Math.floor(pct)}%`; ring.style.setProperty('--p', `${pct}%`); bar.style.width = `${pct}%`;
      text.textContent = `${total.toFixed(1)} of ${REQUIRED_HOURS} hours rendered`;
    }).catch(() => { text.textContent = 'Hours could not be loaded.'; });
  }
  const about = ['Time in, time out and your printable DTR.', 'Daily notes on your training.', 'Weekly accomplishments.', 'Monthly meetings.', 'Monthly performance evaluation.'];
  pages.forEach(([id, icon, label], i) => {
    const card = el('button', 'ojt-home-card'), text = el('div');
    card.style.cssText = 'width:100%;margin-bottom:12px';
    card.dataset.k = id;
    const title = el('p', 'disp ojt-home-card-title', label); title.prepend(ic(icon));
    text.append(title, el('p', 'ojt-home-card-desc', about[i]));
    card.append(text, el('span', 'ojt-home-card-arrow', '→'));
    card.onclick = () => location.href = `records.html#${id}`;
    grid.append(card);
  });
  box.append(grid);
  main.prepend(box);
}
if (page === 'student' || page === 'instructor') home().catch(console.error);
