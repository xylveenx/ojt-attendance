// OJT Logbook look around the existing pages. Login, database and biometrics stay in their own files.
import { supabase } from './supabase-client.js';
import './offline.js';
import './bell.js';
import './approval.js';
import { getProfile, logout } from './auth.js';

if (location.hostname === '127.0.0.1') location.replace(location.href.replace('127.0.0.1', 'localhost'));
const REQUIRED_HOURS = 1800;
const page = location.pathname.split('/').pop().replace('.html', '');
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || '', textContent: text || '' });
const main = document.querySelector('main');
const signedOut = page === 'login' || page === 'register';
if (signedOut) main.classList.add('auth');

const report = m => supabase.rpc('log_error', { p_page: page, p_message: String(m) }).then(() => {}, () => {});
const original = console.error;
console.error = (...a) => { original(...a); report(a.map(x => x?.message || x).join(' ')); };
addEventListener('error', e => report(e.message));
addEventListener('unhandledrejection', e => report(e.reason?.message || e.reason));
getProfile().then(async me => {
  if (me?.role === 'instructor') {
    const a = el('a', 'ojt-nav-btn' + (page === 'admin' ? ' active' : ''), '🛠️ Admin'); a.href = 'admin.html';
    document.querySelector('.ojt-nav-links')?.append(a);
    const k = el('a', 'ojt-nav-btn' + (page === 'book' ? ' active' : ''), '📚 OJT Book'); k.href = 'book.html'; document.querySelector('.ojt-nav-links')?.append(k);
  } else if (me) {
    const k = el('a', 'ojt-nav-btn' + (page === 'book' ? ' active' : ''), '📚 OJT Book'); k.href = 'book.html'; document.querySelector('.ojt-nav-links')?.append(k);
    const { data } = await supabase.from('features').select('*');
    const hide = { time: '#timeBtn', journal: '#journalForm', weekly: '#weeklyForm' };
    for (const f of data || []) if (!f.enabled && hide[f.name]) document.head.append(el('style', '', `${hide[f.name]}{display:none!important}`));
  }
}).catch(() => {});

const shell = el('div', 'ojt-shell'), app = el('div', 'ojt-app'), header = el('div', 'ojt-header');
const brand = el('a', 'ojt-header-brand'), words = el('div'), badge = el('img');
brand.href = 'index.html'; brand.style.cssText = 'display:flex;align-items:center;gap:14px;text-decoration:none;color:inherit';
badge.src = 'images/doodle-badge.png'; badge.alt = ''; badge.width = badge.height = 46; badge.onerror = () => badge.remove();
words.append(el('h1', 'disp', 'OJT Logbook'), el('p', '', 'Daily time record and on-the-job training, CTU San Fernando'));
brand.append(badge, words);
const toggle = el('button', 'ojt-icon-btn');
const theme = t => { shell.dataset.theme = document.documentElement.dataset.theme = t; toggle.textContent = t === 'dark' ? '☀' : '☾'; toggle.title = 'Light or dark mode'; toggle.setAttribute('aria-label', toggle.title); };
theme(localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
toggle.onclick = () => { const t = shell.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('theme', t); theme(t); };
const tools = el('div', 'ojt-header-actions'), out = el('button', 'ojt-icon-btn', 'Log out');
out.style.width = 'auto'; out.style.padding = '0 16px'; out.onclick = logout;
tools.append(toggle); if (!signedOut) tools.append(out);
header.append(brand, tools);

const pages = [['dtr', '🕒', 'Attendance'], ['journal', '📓', 'Daily journal'], ['weekly', '✅', 'Weekly'], ['meeting', '👥', 'Meetings'], ['eval', '⭐', 'Ratings']];
document.querySelectorAll('body nav').forEach(n => n.remove());
document.querySelector('header')?.remove();
app.append(header);
if (!signedOut) {
  const nav = el('nav', 'ojt-nav'), links = el('div', 'ojt-nav-links'), menu = el('button', 'ojt-icon-btn nx-hamb', '☰');
  header.prepend(menu); menu.setAttribute('aria-label', 'Open menu');
  menu.onclick = () => nav.classList.toggle('nx-open');
  for (const [id, icon, label] of [['home', '🏠', 'Home'], ...pages]) {
    const a = el('a', 'ojt-nav-btn' + (id === 'home' && page !== 'records' ? ' active' : ''));
    a.href = id === 'home' ? 'index.html' : `records.html#${id}`;
    a.append(el('span', 'nx-ic', icon), ` ${label}`);
    a.onclick = () => nav.classList.remove('nx-open');
    links.append(a);
  }
  nav.append(links); app.append(nav);
  const mark = () => links.querySelectorAll('a').forEach(a => a.classList.toggle('active', page === 'records' ? a.hash === (location.hash || '#dtr') : a.getAttribute('href') === 'index.html'));
  addEventListener('hashchange', () => { nav.classList.remove('nx-open'); mark(); }); setTimeout(mark, 800);
  const bye = el('button', 'ojt-btn ojt-btn-outline nx-logout', 'Log out'); bye.onclick = logout; nav.append(bye);
  getProfile().then(async me => {
    if (!me) return;
    if (me.role !== 'student') return;
    const { data } = await supabase.from('profile_extras').select('avatar').eq('id', me.id).maybeSingle();
    const a = el('a', 'nx-sidehead'), img = el('img'), profileLink = el('a', 'ojt-nav-btn');
    img.src = data?.avatar || 'images/doodle-badge.png'; img.width = img.height = 36; img.alt = ''; img.style.cssText = 'border-radius:50%;object-fit:cover';
    a.href = profileLink.href = 'records.html#profile'; a.append(img, ` ${me.full_name}`);
    profileLink.append(el('span', 'nx-ic', '👤'), ' Profile');
    links.prepend(a); links.append(profileLink);
  }).catch(console.error);
}
if (signedOut) main.prepend(Object.assign(el('img', 'auth-logo'), { src: 'images/ctu-logo.webp', alt: 'CTU logo' }));
app.append(main);
if (!signedOut) {
  const bar = el('nav', 'tabbar'), tab = (href, icon, label) => { const a = el('a'); a.href = href; a.append(el('span', '', icon), label); if (href === 'index.html' && page !== 'records') a.setAttribute('aria-current', 'true'); return a; };
  const last = tab('records.html#profile', '👤', 'Profile');
  bar.append(tab('index.html', '🏠', 'Home'), tab('records.html#dtr', '🕒', 'Time'), tab('records.html#journal', '📓', 'Journal'), tab('records.html#weekly', '✅', 'Weekly'), last);
  app.append(bar);
  getProfile().then(me => { if (me?.role === 'instructor') last.replaceWith(tab('records.html#meeting', '👥', 'Meetings')); }).catch(console.error);
}
shell.append(app); document.body.prepend(shell);

// Ocean background for the signed-in pages
if (!signedOut) {
  document.head.append(el('style', '', `.sea{position:fixed;left:0;right:0;bottom:0;height:28vh;z-index:-1;overflow:hidden;pointer-events:none}
.sea svg{position:absolute;bottom:0;left:0;width:200%;animation:wave 18s linear infinite}
.sea svg:nth-child(1){height:100%;fill:#c23a4b;opacity:.22}
.sea svg:nth-child(2){height:78%;fill:#97182c;opacity:.35;animation-duration:12s;animation-direction:reverse}
.sea svg:nth-child(3){height:52%;fill:#6b1422;opacity:.75;animation-duration:8s}
.boat{position:fixed;left:0;bottom:8vh;z-index:-1;width:clamp(80px,10vw,140px);pointer-events:none;animation:sail 30s linear infinite}
.boat svg{display:block;width:100%;transform-origin:50% 90%;animation:rock 3s ease-in-out infinite alternate}
@keyframes wave{to{transform:translateX(-50%)}}
@keyframes sail{from{transform:translateX(-110%)}to{transform:translateX(100vw)}}
@keyframes rock{from{transform:rotate(-4deg)}to{transform:rotate(4deg) translateY(8px)}}
@media(prefers-reduced-motion:reduce){.sea svg,.boat,.boat svg{animation:none}.boat{left:6vw}}
@media print{.sea,.boat{display:none}}`));
  shell.insertAdjacentHTML('beforeend', `<div class="boat" aria-hidden="true"><svg viewBox="0 0 160 140"><path d="M78 8V104M45 30V104" stroke="#4a2b18" stroke-width="4"/><path d="M80 8l26 7-26 9z" fill="#1d1517"/><path d="M54 30q24 10 50 0q10 30 0 56q-26-10-50 0q10-28 0-56z" fill="#fff6e6" stroke="#c7821a" stroke-width="2"/><path d="M18 46q14 6 27 0v42q-13-6-27 0q7-21 0-42z" fill="#f3e3c3"/><circle cx="80" cy="52" r="10" fill="#1d1517"/><circle cx="76" cy="51" r="2.5" fill="#fff"/><circle cx="84" cy="51" r="2.5" fill="#fff"/><path d="M68 66l24 12M92 66L68 78" stroke="#1d1517" stroke-width="4" stroke-linecap="round"/><path d="M8 96h118l26-14-12 34q-6 14-24 14H44q-24 0-36-34z" fill="#6b3b1f"/><path d="M16 108h122" stroke="#c7821a" stroke-width="4"/><circle cx="50" cy="120" r="4" fill="#1d1517"/><circle cx="74" cy="120" r="4" fill="#1d1517"/><circle cx="98" cy="120" r="4" fill="#1d1517"/></svg></div><div class="sea" aria-hidden="true"><svg viewBox="0 0 2880 320" preserveAspectRatio="none"><path d="M0 80 C240 0 480 160 720 80 C960 0 1200 160 1440 80 C1680 0 1920 160 2160 80 C2400 0 2640 160 2880 80 V320 H0Z"/></svg><svg viewBox="0 0 2880 320" preserveAspectRatio="none"><path d="M0 80 C240 0 480 160 720 80 C960 0 1200 160 1440 80 C1680 0 1920 160 2160 80 C2400 0 2640 160 2880 80 V320 H0Z"/></svg><svg viewBox="0 0 2880 320" preserveAspectRatio="none"><path d="M0 80 C240 0 480 160 720 80 C960 0 1200 160 1440 80 C1680 0 1920 160 2160 80 C2400 0 2640 160 2880 80 V320 H0Z"/></svg></div>`);
}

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
  box.append(hi, el('p', '', 'Your on-the-job training record for CTU San Fernando.'));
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
    text.append(el('p', 'disp ojt-home-card-title', `${icon} ${label}`), el('p', 'ojt-home-card-desc', about[i]));
    card.append(text, el('span', 'ojt-home-card-arrow', '→'));
    card.onclick = () => location.href = `records.html#${id}`;
    grid.append(card);
  });
  box.append(grid);
  main.prepend(box);
}
if (page === 'student' || page === 'instructor') home().catch(console.error);
