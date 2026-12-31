// OJT Logbook look around the existing pages. Login, database and biometrics stay in their own files.
import { supabase } from './supabase-client.js';
import './offline.js';
import './bell.js';
import './approval.js';
import { getProfile, logout } from './auth.js';
import './reminders.js';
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
if (signedOut) main.classList.add('auth');

const report = m => supabase.rpc('log_error', { p_page: page, p_message: String(m) }).then(() => {}, () => {});
const original = console.error;
console.error = (...a) => { original(...a); report(a.map(x => x?.message || x).join(' ')); };
addEventListener('error', e => report(e.message));
addEventListener('unhandledrejection', e => report(e.reason?.message || e.reason));
getProfile().then(async me => {
  if (me?.role === 'instructor') {
    const a = el('a', 'ojt-nav-btn' + (page === 'admin' ? ' active' : ''), 'Admin'); a.href = 'admin.html'; a.prepend(ic('wrench'));
    document.querySelector('.ojt-nav-links')?.append(a);
    const k = el('a', 'ojt-nav-btn' + (page === 'book' ? ' active' : ''), 'OJT Book'); k.href = 'book.html'; k.prepend(ic('book-open')); document.querySelector('.ojt-nav-links')?.append(k);
  } else if (me && me.role !== 'supervisor') {
    const r = el('a', 'ojt-nav-btn', 'Resume and letter'); r.href = 'records.html#resume'; r.prepend(ic('file-text'));
    if (page === 'records' && location.hash === '#resume') r.classList.add('active');
    r.onclick = () => r.closest('nav').classList.remove('nx-open'); document.querySelector('.ojt-nav-links')?.append(r);
    const k = el('a', 'ojt-nav-btn' + (page === 'book' ? ' active' : ''), 'OJT Book'); k.href = 'book.html'; k.prepend(ic('book-open')); document.querySelector('.ojt-nav-links')?.append(k);
    const { data } = await supabase.from('features').select('*');
    const hide = { time: '#timeBtn', journal: '#journalForm', weekly: '#weeklyForm' };
    for (const f of data || []) if (!f.enabled && hide[f.name]) document.head.append(el('style', '', `${hide[f.name]}{display:none!important}`));
  }
}).catch(() => {});

// Supervisors get their own menu; the student pages do not apply to them
const bossless = [['', 'house', 'Home'], ['#attendance', 'clipboard-list', 'Intern attendance'], ['#workplace', 'map-pin', 'My workplace']];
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
brand.href = 'index.html'; brand.style.cssText = 'display:flex;align-items:center;gap:14px;text-decoration:none;color:inherit';
badge.src = 'images/ctu-logo.webp'; badge.alt = ''; badge.width = badge.height = 46; badge.onerror = () => badge.remove();
words.append(el('h1', 'disp', 'OJT Logbook'), el('p', '', 'Daily time record and on-the-job training, CTU San Fernando - Extension Campus'));
brand.append(badge, words);
const toggle = el('button', 'ojt-icon-btn');
const theme = t => { shell.dataset.theme = document.documentElement.dataset.theme = t; toggle.replaceChildren(ic(t === 'dark' ? 'sun' : 'moon')); toggle.title = 'Light or dark mode'; toggle.setAttribute('aria-label', toggle.title); };
theme(localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
toggle.onclick = () => { const t = shell.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('theme', t); theme(t); };
const tools = el('div', 'ojt-header-actions'), out = el('button', 'ojt-icon-btn', 'Log out');
out.style.width = 'auto'; out.style.padding = '0 16px'; out.onclick = logout;
tools.append(toggle); if (!signedOut) tools.append(out);
const get = getAppButton();
if (get) { get.className = 'ojt-icon-btn'; get.style.cssText = 'width:auto;padding:0 12px;white-space:nowrap'; tools.prepend(get); }
header.append(brand, tools);

const pages = [['dtr', 'clock', 'Attendance'], ['journal', 'notebook-pen', 'Daily journal'], ['weekly', 'calendar-check', 'Weekly'], ['meeting', 'users', 'Meetings'], ['eval', 'star', 'Ratings']];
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
    const a = el('a', 'ojt-nav-btn' + (id === 'home' && !['records', 'profile', 'schedule'].includes(page) ? ' active' : ''));
    a.href = id === 'home' ? 'index.html' : `records.html#${id}`;
    a.append(ic(icon), ` ${label}`);
    a.onclick = () => nav.classList.remove('nx-open');
    links.append(a);
  }
  nav.append(links); app.append(nav);
  const mark = () => links.querySelector('[data-sup]') ? markSup() : links.querySelectorAll('a').forEach(a => a.classList.toggle('active', page === 'records' ? a.hash === (location.hash || '#dtr') : a.getAttribute('href') === (['profile', 'schedule'].includes(page) ? `${page}.html` : 'index.html')));
  if (sup) markSup();
  addEventListener('hashchange', () => { nav.classList.remove('nx-open'); mark(); }); setTimeout(mark, 800);
  const bye = el('button', 'ojt-btn ojt-btn-outline nx-logout', 'Log out'); bye.onclick = logout; nav.append(bye);
  getProfile().then(async me => {
    if (!me) return;
    if (me.role === 'supervisor') { links.replaceChildren(...supLinks('ojt-nav-btn')); markSup(); }
    const { data } = await supabase.from('profile_extras').select('avatar').eq('id', me.id).maybeSingle();
    const tag = el('div', 'nx-sidehead'), who = el('span', '', me.full_name), img = el('img'), profileLink = el('a', 'ojt-nav-btn');
    img.src = data?.avatar || 'images/doodle-badge.png'; img.width = img.height = 36; img.alt = ''; img.style.cssText = 'border-radius:50%;object-fit:cover';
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
  }).catch(console.error);
}
if (signedOut) main.prepend(Object.assign(el('img', 'auth-logo'), { src: 'images/ctu-logo.webp', alt: 'CTU logo' }));
app.append(main);
if (!signedOut) {
  const bar = el('nav', 'tabbar'), tab = (href, icon, label) => { const a = el('a'); a.href = href; a.append(ic(icon), label); if (href === 'index.html' && !['records', 'profile', 'schedule'].includes(page)) a.setAttribute('aria-current', 'true'); return a; };
  const last = tab('records.html#profile', 'user', 'Profile');
  bar.append(tab('index.html', 'house', 'Home'), tab('records.html#dtr', 'clock', 'Time'), tab('records.html#journal', 'notebook-pen', 'Journal'), tab('records.html#weekly', 'calendar-check', 'Weekly'), last);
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
  const { data: extra } = await supabase.from('profile_extras').select('nickname').eq('id', me.id).maybeSingle();
  const box = el('div', 'ojt-main-content'), hi = el('p', 'disp', `Hi, ${extra?.nickname || me.full_name.split(' ')[0]}`), grid = el('div', 'home-grid');
  hi.style.cssText = 'font-size:30px;font-weight:700;margin:8px 0 2px';
  if (me.role === 'student') box.append(el('span', 'id-badge', `ID ${me.student_id}`), el('span', 'id-badge', me.major));
  const strip = el('div', 'hi-strip'); strip.append(hi, el('p', '', 'Your on-the-job training record for CTU San Fernando - Extension Campus.')); box.append(strip);
  if (me.role === 'student') {
    const { data, error } = await supabase.from('dtr').select('am_in,am_out,pm_in,pm_out').eq('student', me.id);
    const min = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
    const total = (data || []).reduce((s, r) => s + [[r.am_in, r.am_out], [r.pm_in, r.pm_out]].reduce((x, [i, o]) => x + (i && o ? min(o) - min(i) : 0), 0), 0) / 60;
    const panel = el('div', 'card ojt-panel'), track = el('div', 'ojt-progress-track'), bar = el('div', 'ojt-progress-fill');
    bar.style.width = `${Math.min(100, total / REQUIRED_HOURS * 100)}%`; track.append(bar);
    const pct = Math.min(100, total / REQUIRED_HOURS * 100), ring = el('div', 'ring', `${Math.floor(pct)}%`);
    ring.style.setProperty('--p', `${pct}%`);
    panel.append(ring, el('b', '', error ? 'Hours could not be loaded.' : `${total.toFixed(1)} of ${REQUIRED_HOURS} hours rendered`), track);
    box.append(panel);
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
