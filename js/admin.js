import { supabase } from './supabase-client.js';
import { $, say, guard, requireRole, getProfile } from './auth.js';

const ok = ({ data, error }) => { if (error) throw Object.assign(new Error(error.message), { friendly: true }); return data; };
const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: cls || '' });
const when = t => t ? new Date(t).toLocaleString('en-PH', { timeZone: 'Asia/Manila' }) : 'Never';
const button = (label, task) => { const b = el('button', label, 'alt'); b.onclick = () => guard(b, task); return b; };
let users = [], isOwner = false, myId;

function drawUsers() {
  const q = $('find').value.trim().toLowerCase();
  $('users').replaceChildren(...users.filter(u => `${u.full_name} ${u.email} ${u.student_id} ${u.major}`.toLowerCase().includes(q)).map(u => {
    const card = el('div', '', 'card'), row = el('div', '', 'row');
    card.append(el('h2', u.full_name), el('p', u.email),
      el('p', u.role === 'student' ? `Student · ${u.student_id} · ${u.major}` : u.role === 'supervisor' ? 'Supervisor' : 'Coordinator'),
      el('p', `Signed up: ${when(u.created_at)}`), el('p', `Last login: ${when(u.last_login)}`));
    if (u.is_blocked) card.append(el('span', 'Blocked', 'badge'));
    row.append(button('Send password reset', async () => {
      if (!confirm(`Email a password reset to ${u.email}?`)) return;
      ok(await supabase.auth.resetPasswordForEmail(u.email, { redirectTo: new URL('reset.html', location.href).href }));
      ok(await supabase.rpc('note_reset', { p_email: u.email })); await load(); say('Reset email sent.', true);
    }));
    if (u.role === 'student') row.append(button('View', () => view(u)), button(u.is_blocked ? 'Unblock' : 'Block', async () => {
      if (!confirm(`${u.is_blocked ? 'Unblock' : 'Block'} ${u.full_name}?`)) return;
      ok(await supabase.rpc('set_blocked', { p_id: u.id, p_block: !u.is_blocked })); await load();
    }));
    if (isOwner && u.id !== myId) row.append(button('Remove account', async () => {
      const typed = prompt(`This permanently deletes ${u.full_name} and their records. Type REMOVE to confirm.`);
      if (typed?.trim() !== 'REMOVE') return;
      ok(await supabase.rpc('remove_user', { p_id: u.id })); await load(); say('Account removed.', true);
    }));
    card.append(row); return card;
  }));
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

async function load() {
  const latest = t => supabase.from(t).select('*').order('at', { ascending: false }).limit(50);
  const [u, errors, audit, features] = (await Promise.all([supabase.rpc('admin_users'), latest('app_errors'), latest('audit_log'),
    supabase.from('features').select('*').order('name')])).map(ok);
  isOwner = (await supabase.rpc('is_owner')).data === true;
  myId = (await getProfile()).id;
  users = u; drawUsers();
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
  const card = el('form', '', 'card'), label = el('label', 'Allowed distance from campus and from each workplace, in metres (30 to 2000)');
  const input = Object.assign(el('input'), { type: 'number', min: 30, max: 2000, step: 5, required: true, value: fence.radius_m });
  const onLabel = el('label', '', 'choice'), on = Object.assign(el('input'), { type: 'checkbox', checked: fence.enabled });
  const note = el('p');
  label.append(input); onLabel.append(on, 'Require students to be on campus to time in and out');
  card.append(el('h2', '📍 Time-in boundary'), label, onLabel, el('button', 'Save boundary'), note);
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
