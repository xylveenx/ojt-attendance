import { supabase } from './supabase-client.js';
import { $, requireRole, logout, say } from './auth.js';
import './table.js';

let students = [], timer;
async function load() {
  const all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('profiles')
      .select('id,student_id,full_name,email,major,has_face,has_passkey,created_at')
      .eq('role', 'student').order('full_name').order('id').range(from, from + 999);
    if (error) return say('Could not load the roster. Refresh to retry.');
    all.push(...data);
    if (data.length < 1000) break;
  }
  students = all; render();
}
function render() {
  const q = $('search').value.trim().toLowerCase();
  $('total').textContent = students.length;
  $('bio').textContent = students.filter(s => s.has_face || s.has_passkey).length;
  for (const major of ['BIT-ET', 'BIT-CT']) {
    const group = students.filter(s => s.major === major);
    $(`count-${major}`).textContent = group.length;
    const rows = group.filter(s => `${s.student_id} ${s.full_name}`.toLowerCase().includes(q)).map(s => {
      const tr = document.createElement('tr');
      const bio = [s.has_face && 'Face', s.has_passkey && 'Passkey'].filter(Boolean);
      [s.student_id, s.full_name, s.email, null, new Date(s.created_at).toLocaleDateString('en-PH')].forEach(value => {
        const td = tr.insertCell();
        if (value !== null) td.textContent = value;
        else for (const name of bio.length ? bio : ['None']) {
          const b = document.createElement('span'); b.className = `badge ${name}`; b.textContent = name; td.append(b);
        }
      });
      return tr;
    });
    const body = $(`rows-${major}`);
    body.closest('table').classList.add('tbl');
    for (const tr of rows) [...tr.cells].forEach((td, i) => td.dataset.label = ['ID number', 'Full name', 'Email', 'Biometrics', 'Registered'][i]);
    body.replaceChildren(...rows);
    if (!rows.length) { const td = body.insertRow().insertCell(); td.colSpan = 5; td.textContent = q ? 'No matches.' : 'No students yet.'; }
  }
}
if (await requireRole('instructor')) {
  $('logout').onclick = logout;
  $('search').oninput = render;
  document.querySelectorAll('[data-view]').forEach(button => button.onclick = () => {
    $('rosters').dataset.show = button.dataset.view;
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b === button));
  });
  supabase.channel('roster')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' },
      () => { clearTimeout(timer); timer = setTimeout(load, 300); })
    .subscribe(status => { if (status === 'SUBSCRIBED') load(); });
  load();
}
