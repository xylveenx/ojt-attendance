import { supabase } from './supabase-client.js';
import { $, say, guard, requireRole, getProfile } from './auth.js';

const ok = ({ data, error }) => { if (error) throw Object.assign(new Error(error.message), { friendly: true }); return data; };
const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: cls || '' });
const when = t => t ? new Date(t).toLocaleString('en-PH', { timeZone: 'Asia/Manila' }) : 'Never';
let users = [], isOwner = false, myId;

let extras = new Map();
function drawUsers() {
  const q = $('find').value.trim().toLowerCase();
  const found = users.filter(u => `${u.full_name} ${u.email} ${u.student_id} ${u.major} ${roleName(u)}`.toLowerCase().includes(q));
  const tileFor = u => {
    const tile = el('button', '', 'card idtile');
    tile.type = 'button';
    tile.append(picture(u), el('b', u.full_name));
    if (u.is_blocked) tile.append(el('span', 'Blocked', 'badge'));
    tile.onclick = () => openCard(u, tile);
    return tile;
  };
  // One group per role, so the list stays separated while searching too
  const groups = [['Intern', 'Interns', '#3fbf7f'], ['Supervisor', 'Supervisors', '#f5b942'], ['OJT Coordinator', 'Coordinators', '#f4616f']];
  const items = groups.flatMap(([role, title, tone]) => {
    const own = found.filter(u => roleName(u) === role);
    if (!own.length) return [];
    const head = el('h3', title, 'role-head');
    head.style.setProperty('--tone', tone);
    head.append(el('span', own.length));
    return [head, ...own.map(tileFor)];
  });
  $('users').replaceChildren(...items.length ? items : [el('p', 'No one matches your search.', 'role-none')]);
}

const roleName = u => u.role === 'student' ? 'Intern' : u.role === 'supervisor' ? 'Supervisor' : 'OJT Coordinator';
function picture(u) {
  const src = extras.get(u.id)?.avatar;
  const face = src ? Object.assign(el('img'), { src, alt: '' }) : el('span', (u.full_name || '?').trim()[0].toUpperCase());
  face.className = 'face-pic';
  return face;
}

// The photo card zooms out of the grid and flips over into an ID card
function openCard(u, tile) {
  const x = extras.get(u.id) || {};
  const box = el('dialog', '', 'iddlg'), wrap = el('div', '', 'idwrap'), front = el('div', '', 'idfront'), card = el('div', '', 'idcard');
  box.setAttribute('aria-label', `ID card of ${u.full_name}`);
  front.setAttribute('aria-hidden', 'true');
  front.append(picture(u), el('b', u.full_name));

  const head = el('header', '', 'idhead'), school = el('div', '', 'idschool'), who = el('div', '', 'idwho');
  school.append(el('b', 'CTU San Fernando'), el('small', 'Extension Campus · OJT Logbook'));
  who.append(el('h2', u.full_name), el('p', roleName(u)));
  head.append(picture(u), school);

  const info = el('dl', '', 'idinfo');
  const student = u.role === 'student';
  for (const [label, value] of [['ID', student && u.student_id], ['Major', student && u.major], ['Email', u.email], ['Nickname', x.nickname],
    [student || u.role === 'supervisor' ? 'Company' : 'Office', x.company], ['Skills', x.skills],
    ['Signed up', when(u.created_at)], ['Last login', when(u.last_login)], ['Status', u.is_blocked ? 'Blocked' : 'Active']])
    if (value) info.append(el('dt', label), el('dd', value));

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let from = 'none', closing = false;
  const close = async () => {
    if (closing) return;
    closing = true;
    card.scrollTop = 0;
    wrap.classList.remove('done');
    if (!still) await wrap.animate([{ transform: 'rotateY(180deg)' }, { transform: from }], { duration: 450, easing: 'ease-in', fill: 'forwards' }).finished;
    box.close(); box.remove();
  };

  const row = el('div', '', 'idactions');
  // Close the card first, so messages on the page can be seen
  const action = (label, task) => {
    const b = el('button', label, 'alt');
    b.type = 'button';
    b.onclick = () => { box.close(); box.remove(); guard(b, task); };
    return b;
  };
  row.append(action('Send password reset', async () => {
    if (!confirm(`Email a password reset to ${u.email}?`)) return;
    ok(await supabase.auth.resetPasswordForEmail(u.email, { redirectTo: new URL('reset.html', location.href).href }));
    ok(await supabase.rpc('note_reset', { p_email: u.email })); await load(); say('Reset email sent.', true);
  }));
  if (u.role === 'student') row.append(action('View records', () => view(u)), action(u.is_blocked ? 'Unblock' : 'Block', async () => {
    if (!confirm(`${u.is_blocked ? 'Unblock' : 'Block'} ${u.full_name}?`)) return;
    ok(await supabase.rpc('set_blocked', { p_id: u.id, p_block: !u.is_blocked })); await load();
  }));
  if (isOwner && u.id !== myId) row.append(action('Remove account', async () => {
    const typed = prompt(`This permanently deletes ${u.full_name} and their records. Type REMOVE to confirm.`);
    if (typed?.trim() !== 'REMOVE') return;
    ok(await supabase.rpc('remove_user', { p_id: u.id })); await load(); say('Account removed.', true);
  }));

  const shut = el('button', '✕', 'idclose');
  shut.type = 'button'; shut.setAttribute('aria-label', 'Close'); shut.onclick = close;
  card.append(head, who, info, row, shut);
  wrap.append(front, card); box.append(wrap);
  box.oncancel = e => { e.preventDefault(); close(); };
  box.onclick = e => { if (e.target === box) close(); };
  document.body.append(box); box.showModal();

  if (still) return wrap.classList.add('done');
  const a = tile.getBoundingClientRect(), b = wrap.getBoundingClientRect();
  from = `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width}) rotateY(0deg)`;
  wrap.animate([{ transform: from }, { transform: 'rotateY(180deg)' }], { duration: 700, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' })
    .finished.then(an => { if (!closing) { wrap.classList.add('done'); an.cancel(); } });
}

async function view(u) {
  const get = (t, order) => supabase.from(t).select('*').eq('student', u.id).order(order, { ascending: false }).limit(15);
  const [dtr, entries, grades] = (await Promise.all([get('dtr', 'day'), get('entries', 'day'), get('evaluations', 'month')])).map(ok);
  const box = document.createElement('dialog'), close = el('button', 'Close');
  close.onclick = () => box.remove(); box.oncancel = () => box.remove();
  const section = (title, lines) => { box.append(el('h3', title)); (lines.length ? lines : ['None']).forEach(l => box.append(el('p', l))); };
  box.append(close, el('h2', `${u.full_name} (read only)`));
  section('Time records', dtr.map(r => `${r.day}: ${[r.am_in, r.am_out, r.pm_in, r.pm_out].map(t => t?.slice(0, 5) || '—').join(' | ')}`));
  section('Journal and weekly', entries.map(e => `${e.day} (${e.kind}): ${e.body}`));
  section('Ratings', grades.map(g => `${g.month.slice(0, 7)}: ${g.rating}/5 ${g.remarks || ''}`));
  document.body.append(box); box.showModal();
}

// Owner only. The database refuses everyone else, even without this button.
function clearButton(boxId, which, label) {
  const card = $(boxId).parentElement;
  if (card.querySelector('[data-clear]')) return;
  const b = el('button', label, 'alt');
  b.type = 'button'; b.dataset.clear = which;
  b.onclick = () => {
    if (!confirm(`${label}? This cannot be undone.`)) return;
    guard(b, async () => { ok(await supabase.rpc('clear_log', { p_which: which })); await load(); say('Cleared.', true); });
  };
  card.append(b);
}

async function load() {
  const latest = t => supabase.from(t).select('*').order('at', { ascending: false }).limit(50);
  const [u, errors, audit, features] = (await Promise.all([supabase.rpc('admin_users'), latest('app_errors'), latest('audit_log'),
    supabase.from('features').select('*').order('name')])).map(ok);
  isOwner = (await supabase.rpc('is_owner')).data === true;
  myId = (await getProfile()).id;
  const more = await supabase.from('profile_extras').select('id,avatar,nickname,skills,company');
  extras = new Map((more.data || []).map(p => [p.id, p]));
  users = u; drawUsers();
  if (isOwner) { clearButton('errors', 'errors', 'Clear errors'); clearButton('audit', 'changes', 'Clear change log'); }
  const name = id => users.find(x => x.id === id)?.full_name || 'Deleted user';
  $('errors').replaceChildren(...errors.map(e => el('p', `${when(e.at)} · ${name(e.user_id)} · ${e.page}: ${e.message}`)));
  $('audit').replaceChildren(...audit.map(a => el('p', `${when(a.at)} · ${name(a.actor)} · ${a.action}: ${a.detail}`)));
  $('features').replaceChildren(...features.map(f => {
    const label = el('label', '', 'choice'), box = Object.assign(el('input'), { type: 'checkbox', checked: f.enabled });
    box.onchange = () => guard(box, async () => { ok(await supabase.from('features').update({ enabled: box.checked }).eq('name', f.name)); await load(); });
    label.append(box, `${f.name} is ${f.enabled ? 'on' : 'off'}`); return label;
  }));
}

if (await requireRole('instructor')) {
  $('find').oninput = drawUsers;
  load().catch(e => say(`Could not load: ${e.message}`));
}

// Campus boundary setting (database rules allow coordinators only)
async function geofenceCard() {
  const fence = ok(await supabase.from('geofence').select('*').single());
  const card = el('form', '', 'card'), label = el('label', 'Allowed distance from campus, in metres (30 to 2000)');
  const input = Object.assign(el('input'), { type: 'number', min: 30, max: 2000, step: 5, required: true, value: fence.radius_m });
  const onLabel = el('label', '', 'choice'), on = Object.assign(el('input'), { type: 'checkbox', checked: fence.enabled });
  const note = el('p');
  label.append(input); onLabel.append(on, 'Require students to be on campus to time in and out');
  card.append(el('h2', '📍 Campus boundary'), label, onLabel, el('button', 'Save boundary'), note);
  card.onsubmit = async e => {
    e.preventDefault();
    const { error } = await supabase.from('geofence').update({ radius_m: +input.value, enabled: on.checked }).eq('id', 1).select().single();
    note.textContent = error ? `Not saved: ${error.message}` : `Saved: ${on.checked ? `${input.value} m` : 'boundary is off'}.`;
    note.className = error ? 'err' : 'ok';
  };
  document.querySelector('main').insertBefore(card, $('msg').nextSibling);
}
if ((await getProfile())?.role === 'instructor') geofenceCard().catch(e => say(`Could not load the boundary: ${e.message}`));

// Key generator, shown to the owner only. The database also refuses everyone else.
async function keyCard() {
  const { supabase } = await import('./supabase-client.js');
  const { data: owner } = await supabase.rpc('is_owner');
  if (!owner) return;
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = '<h2>Key generator</h2><p>Each key works once, for 24 hours.</p><select aria-label="Role"><option value="coordinator">OJT Coordinator</option><option value="supervisor">Supervisor</option></select> <button type="button">Generate key</button><p role="status" style="font:700 1.2rem Inter,system-ui,sans-serif;overflow-wrap:anywhere"></p>';
  card.querySelector('button').onclick = async () => {
    const { data, error } = await supabase.rpc('make_staff_key', { p_role: card.querySelector('select').value });
    card.querySelector('[role=status]').textContent = error ? error.message : data;
  };
  document.querySelector('main').prepend(card);
}
if ((await getProfile())?.role === 'instructor') keyCard().catch(console.error);
