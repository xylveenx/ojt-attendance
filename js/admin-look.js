// Admin page polish: the read-only record shown like a school ID
import { supabase } from './supabase-client.js';

const el = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });

document.head.append(el('style', '', `
dialog.idrec{width:min(94vw,540px);padding:0;border:1px solid #ffffff2e;border-radius:22px;overflow-x:hidden;background:var(--color-surface);color:var(--color-text);box-shadow:0 30px 70px #000a;animation:idIn .38s cubic-bezier(.2,.8,.25,1) both}
dialog.idrec.ready{animation:none!important}dialog.idrec.ready::backdrop{animation:none}
.id-wait{margin:6px 16px 10px;text-align:center;color:var(--color-text-muted);animation:idPulse 1s infinite alternate}
@keyframes idPulse{to{opacity:.35}}
dialog.idrec::backdrop{background:#0b0508b3;backdrop-filter:blur(6px);animation:idFade .3s both}
@keyframes idIn{from{opacity:0;transform:perspective(900px) rotateY(-90deg) scale(.75)}to{opacity:1;transform:none}}
@keyframes idFade{from{opacity:0}}
.id-top{display:flex;align-items:center;gap:10px;padding:14px 16px 52px;background:linear-gradient(135deg,#6b1422,#c81e3a);color:#fff;border-bottom:4px solid #f5b942;font-size:.8125rem;line-height:1.35}
.id-top img{width:42px;height:42px}.id-top b{display:block;font-size:.95rem}
.id-face{position:relative;width:112px;height:112px;margin:-44px auto 8px;display:grid;place-items:center;overflow:hidden;border:4px solid #f5b942;border-radius:18px;background:#6b1422;color:#fff;font-size:2.6rem;font-weight:700}
.id-face img{width:100%;height:100%;object-fit:cover}
.id-name{margin:0;padding:0 16px;text-align:center;font-size:1.3rem;font-weight:700;text-transform:uppercase}
.id-role{margin:2px 0 12px;text-align:center;color:var(--color-text-muted)}
.id-info{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:0 16px 14px;padding:12px 14px;border:1px dashed var(--color-border);border-radius:12px}
.id-info dt{color:var(--color-text-muted)}.id-info dd{margin:0;text-align:right;font-weight:600;overflow-wrap:anywhere}
dialog.idrec h3{margin:14px 16px 6px;font-size:.95rem;color:var(--link)}
dialog.idrec>p:not([class]){margin:0 16px 6px;padding:9px 12px;border-radius:10px;background:var(--color-surface-alt);overflow-wrap:anywhere;white-space:pre-wrap}
dialog.idrec>button{width:calc(100% - 32px);margin:12px 16px 16px;border-radius:99px}
dialog.idrec .rec{margin:0 16px 8px;border:1px solid var(--color-border);border-radius:12px;overflow:auto}
dialog.idrec .rec table{width:100%;margin:0;border-collapse:collapse;font-size:.875rem;font-variant-numeric:tabular-nums}
dialog.idrec .rec :is(th,td){position:static;padding:9px 10px;text-align:left;vertical-align:top;border:0;border-bottom:1px solid var(--color-border);background:none;color:var(--color-text);white-space:nowrap}
dialog.idrec .rec th{background:var(--color-surface-alt);color:var(--color-text-muted);font-size:.8125rem;font-weight:600}
dialog.idrec .rec tr:last-child td{border-bottom:0}
dialog.idrec .rec td.long{white-space:pre-wrap;overflow-wrap:anywhere;width:100%}
dialog.idrec .rec-none{margin:0 16px 8px;color:var(--color-text-muted)}
@media(prefers-reduced-motion:reduce){dialog.idrec,dialog.idrec::backdrop{animation:none}}
`));

// Loaded once, so the ID details are ready when the card opens
let people;
const getPeople = () => people ||= supabase.rpc('admin_users').then(r => r.data || []);
if (document.getElementById('users')) getPeople();
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Flip the card open on the click itself; the records arrive a moment later
let waiting = null;
function header(name, src) {
  const top = el('div', 'id-top'), school = el('div');
  school.append(el('b', '', 'Cebu Technological University'), 'San Fernando - Extension Campus · OJT record (read only)');
  top.append(Object.assign(el('img'), { src: 'images/ctu-logo.webp', alt: '' }), school);
  const face = el('div', 'id-face', name[0] || '');
  if (src) face.replaceChildren(Object.assign(el('img'), { src, alt: `Photo of ${name}` }));
  return [top, face, el('p', 'id-name', name)];
}
document.addEventListener('click', e => {
  remember(e); // before the card opens, so it has the name and photo
  const button = e.target.closest('button');
  if (!button || !/^view/i.test(button.textContent.trim()) || waiting) return;
  const box = el('dialog', 'idrec'), close = el('button', '', 'Close');
  const me = waiting = { box, closed: false };
  close.onclick = () => { me.closed = true; box.remove(); };
  box.oncancel = close.onclick;
  box.append(...header(who, photo), el('p', 'id-wait', 'Loading records…'), close);
  document.body.append(box); box.showModal();
  setTimeout(() => { if (waiting === me) { waiting = null; box.querySelector('.id-wait').textContent = 'The records did not load. Close and try again.'; } }, 10000);
}, true);

// Remember the name and photo on the card that was tapped
let photo = '', who = '';


// Each section's text lines become a table; a line that doesn't match stays as it is
const time = t => /^\d\d:\d\d$/.test(t) ? `${+t.slice(0, 2) % 12 || 12}:${t.slice(3)} ${+t.slice(0, 2) < 12 ? 'AM' : 'PM'}` : t;
const SECTIONS = {
  'Time records': [['Date', 'AM in', 'AM out', 'PM in', 'PM out'], /^(\S+): (.+?) \| (.+?) \| (.+?) \| (.+)$/],
  'Journal and weekly': [['Date', 'Type', 'Entry'], /^(\S+) \((\w+)\): ([\s\S]*)$/],
  'Ratings': [['Month', 'Rating', 'Remarks'], /^(\S+): (\S+\/5) ?([\s\S]*)$/]
};
function tables(box) {
  for (const heading of box.querySelectorAll('h3')) {
    const [columns, pattern] = SECTIONS[heading.textContent] || [];
    const lines = [];
    for (let n = heading.nextElementSibling; n?.tagName === 'P'; n = n.nextElementSibling) lines.push(n);
    if (!columns || !lines.length) continue;
    if (lines[0].textContent === 'None') { lines[0].className = 'rec-none'; lines[0].textContent = 'No records yet.'; continue; }
    const found = lines.map(l => l.textContent.match(pattern));
    if (found.some(m => !m)) continue;
    const wrap = el('div', 'rec'), table = el('table'), head = table.createTHead().insertRow(), body = table.createTBody();
    columns.forEach(c => head.append(el('th', '', c)));
    for (const m of found) {
      const row = body.insertRow();
      m.slice(1).forEach((value, i) => row.append(el('td', ['Entry', 'Remarks'].includes(columns[i]) ? 'long' : '', time(value) || '—')));
    }
    wrap.append(table); heading.after(wrap); lines.forEach(l => l.remove());
  }
}

function remember(e) {
  if (!e.target.closest('#users')) return;
  let card = e.target;
  while (card.parentElement && card.parentElement.id !== 'users') card = card.parentElement;
  photo = card.querySelector('img')?.src || '';
  who = (card.querySelector('h2,h3,strong,b')?.textContent || card.innerText.split('\n').find(t => t.trim().length > 1) || '').trim();
}

async function makeId(box) {
  const title = [...box.querySelectorAll('h2')].find(h => h.textContent.endsWith('(read only)'));
  if (!title || box.classList.contains('idrec')) return;
  box.classList.add('idrec');
  const name = title.textContent.replace(/\s*\(read only\)$/, '');

  const pending = waiting;
  waiting = null;
  if (pending?.closed) return box.remove();
  const from = pending?.box.offsetHeight;
  if (pending) box.classList.add('ready'); // already flipped open, so only zoom it bigger
  const role = el('p', 'id-role', 'Intern'), info = el('dl', 'id-info');
  title.replaceWith(...header(name, photo), role, info);
  const face = box.querySelector('.id-face');
  const show = src => { if (src) face.replaceChildren(Object.assign(el('img'), { src, alt: `Photo of ${name}` })); };
  const close = box.querySelector('button');
  box.append(close); // Close sits at the bottom, like the back of the card
  tables(box);
  box.scrollTop = 0;

  const user = (await getPeople()).find(u => u.full_name === name && u.role === 'student');
  const zoom = () => {
    pending?.box.remove();
    if (from && !calm.matches) box.animate([{ height: `${from}px`, transform: 'scale(.9)', overflow: 'hidden' }, { height: `${box.offsetHeight}px`, transform: 'none', overflow: 'hidden' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.25,1)' });
  };
  if (!user) return zoom();
  role.textContent = user.major || 'Intern';
  for (const [label, value] of [['ID number', user.student_id], ['Email', user.email]])
    info.append(el('dt', '', label), el('dd', '', value || '—'));
  zoom();
  if (!photo) {
    const { data: extra } = await supabase.from('profile_extras').select('avatar').eq('id', user.id).maybeSingle();
    show(extra?.avatar);
  }
}

new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => n.nodeName === 'DIALOG' && makeId(n))))
  .observe(document.body, { childList: true });
