import { supabase } from './supabase-client.js';
import { $, say, guard, fail, getProfile, home, logout } from './auth.js';
import { dtrForm } from './dtr.js';
import { swr } from './cache.js';

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const me = await getProfile().catch(() => null);
let people = [], data = { dtr: [], entries: [], meetings: [], evaluations: [] };
const boss = me?.role === 'instructor';
const who = () => boss ? people.find(p => p.id === $('student').value) : me;
const ok = ({ data, error }) => { if (error) { console.error(error); throw fail(`Database error: ${error.message}`); } return data; };

let latest = 0;
async function load() {
  const turn = ++latest;
  const m = $('month').value, p = who();
  if (!m) return;
  const [y, n] = m.split('-').map(Number);
  const between = (t, col) => supabase.from(t).select('*').gte(col, `${m}-01`).lte(col, `${m}-${new Date(y, n, 0).getDate()}`).order(col);
  const mine = (t, col) => p ? between(t, col).eq('student', p.id) : { data: [] };
  await swr(`records:${me.id}:${p?.id}:${m}`, async () => {
    const [dtr, entries, meetings, evaluations] = (await Promise.all([
      mine('dtr', 'day'), mine('entries', 'day'), between('meetings', 'day'), mine('evaluations', 'month')])).map(ok);
    return { dtr, entries, meetings, evaluations };
  }, found => { if (turn === latest) { data = found; render(); } });
}
function list(id, rows) {
  $(id).replaceChildren(...(rows.length ? rows : [['No records for this month.', '']]).map(([title, text]) => {
    const d = document.createElement('div'), b = document.createElement('strong'), t = document.createElement('p');
    d.className = 'card'; b.textContent = title; t.textContent = text; t.style.whiteSpace = 'pre-wrap';
    d.append(b, t); return d;
  }));
}
function sheet() {
  return dtrForm($('month').value, data.dtr, who()?.full_name, today);
}
function fill() {
  for (const k of ['journal', 'weekly']) if ($(`${k}Body`)) $(`${k}Body`).value = data.entries.find(e => e.kind === k && e.day === $(`${k}Day`).value)?.body || '';
}
const monday = s => { const d = new Date(`${s}T00:00Z`); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
function render() {
  $('print').innerHTML = sheet() + sheet();
  $('preview').innerHTML = sheet();
  for (const k of ['journal', 'weekly'])
    list(`${k}List`, data.entries.filter(e => e.kind === k).map(e => [(k === 'weekly' ? 'Week of ' : '') + e.day, e.body]));
  list('meetingList', data.meetings.map(x => [`${x.day}: ${x.title}`, x.notes]));
  list('evalList', data.evaluations.map(x => [`Rating: ${x.rating} of 5`, x.remarks]));
  fill();
}
function show() {
  const tab = $(location.hash.slice(1) + 'Tab') ? location.hash.slice(1) : 'dtr';
  document.querySelectorAll('main > section').forEach(s => s.hidden = s.id !== `${tab}Tab`);
  document.querySelectorAll('nav a').forEach(a => a.setAttribute('aria-current', a.hash === `#${tab}`));
}
const save = (form, task) => $(form).onsubmit = e => { e.preventDefault(); guard(e.submitter, async () => { await task(); await load(); say('Saved.', true); }); };

if (!me) location.replace('login.html');
else {
  document.body.hidden = false;
  document.querySelectorAll(boss ? '.mine' : '.boss').forEach(el => el.remove());
  $('back').href = home(me.role); $('logout').onclick = logout;
  $('month').value = today.slice(0, 7);
  if (boss) {
    people = ok(await supabase.from('profiles').select('id,full_name,student_id').eq('role', 'student').order('full_name'));
    $('student').replaceChildren(...people.map(p => new Option(`${p.full_name} (${p.student_id})`, p.id)));
    $('student').onchange = load;
    save('meetForm', async () => ok(await supabase.from('meetings').insert({ day: $('meetDay').value, title: $('meetTitle').value, notes: $('meetNotes').value })));
    save('evalForm', async () => {
      if (!who()) throw fail('No student selected.');
      ok(await supabase.from('evaluations').upsert({ student: who().id, month: `${$('month').value}-01`, rating: +$('rating').value, remarks: $('remarks').value }));
    });
  } else {
    $('journalDay').value = today; $('weeklyDay').value = monday(today);
    for (const k of ['journal', 'weekly']) {
      $(`${k}Day`).onchange = e => guard(e.target, async () => {
        if (k === 'weekly' && e.target.value) e.target.value = monday(e.target.value);
        $('month').value = e.target.value.slice(0, 7); await load();
      });
      save(`${k}Form`, async () => ok(await supabase.from('entries').upsert(
        { student: me.id, kind: k, day: $(`${k}Day`).value, body: $(`${k}Body`).value.trim() }, { onConflict: 'student,kind,day' })));
    }
    document.querySelectorAll('[data-act]').forEach(btn => btn.onclick = () => guard(btn, async () => {
      $('month').value = today.slice(0, 7); await load();
      const hour = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', hourCycle: 'h23' }).format(new Date());
      const row = data.dtr.find(r => r.day === today) || {};
      const arriving = btn.dataset.act === 'in';
      const slot = arriving ? (hour < 12 ? 'am_in' : 'pm_in') : (row.am_in && !row.am_out && hour < 13 ? 'am_out' : 'pm_out');
      if (!confirm(`${arriving ? 'Time in' : 'Time out'} now?`)) return;
      const { error } = await supabase.rpc('punch', { slot });
      if (error) throw fail(arriving ? 'You have already timed in.' : 'Cannot time out: time in first, or you already timed out.');
      await load(); say(`${arriving ? 'Arrival' : 'Departure'} recorded.`, true);
    }));
  }
  $('month').onchange = load; $('printBtn').onclick = () => print();
  onhashchange = show; show();
  load().catch(e => { console.error(e); say(`Could not load records: ${e.message}`); });
}
