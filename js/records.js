import { supabase } from './supabase-client.js';
import { $, say, guard, fail, getProfile, home, logout } from './auth.js';

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const me = await getProfile().catch(() => null);
let people = [], data = { dtr: [], entries: [], meetings: [], evaluations: [] };
const boss = me?.role === 'instructor';
const who = () => boss ? people.find(p => p.id === $('student').value) : me;
const ok = ({ data, error }) => { if (error) { console.error(error); throw fail(`Database error: ${error.message}`); } return data; };

async function load() {
  const m = $('month').value, p = who();
  if (!m) return;
  const [y, n] = m.split('-').map(Number);
  const between = (t, col) => supabase.from(t).select('*').gte(col, `${m}-01`).lte(col, `${m}-${new Date(y, n, 0).getDate()}`).order(col);
  const mine = (t, col) => p ? between(t, col).eq('student', p.id) : { data: [] };
  const [dtr, entries, meetings, evaluations] = (await Promise.all([
    mine('dtr', 'day'), mine('entries', 'day'), between('meetings', 'day'), mine('evaluations', 'month')])).map(ok);
  data = { dtr, entries, meetings, evaluations };
  render();
}
function list(id, rows) {
  $(id).replaceChildren(...(rows.length ? rows : [['No records for this month.', '']]).map(([title, text]) => {
    const d = document.createElement('div'), b = document.createElement('strong'), t = document.createElement('p');
    d.className = 'card'; b.textContent = title; t.textContent = text; t.style.whiteSpace = 'pre-wrap';
    d.append(b, t); return d;
  }));
}
const hm = t => t ? `${(+t.slice(0, 2) % 12) || 12}:${t.slice(3, 5)}` : '';
const min = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const short = (i, o, from, to) => i && o ? Math.max(0, min(i) - from) + Math.max(0, to - min(o)) : 240;

function sheet() {
  const p = who(), [y, n] = $('month').value.split('-').map(Number);
  let total = 0, rows = '';
  for (let d = 1; d <= 31; d++) {
    const r = data.dtr.find(x => +x.day.slice(8) === d) || {};
    let u = 0;
    if (r.day && r.day < today && new Date(y, n - 1, d).getDay()) u = short(r.am_in, r.am_out, 480, 720) + short(r.pm_in, r.pm_out, 780, 1020);
    total += u;
    rows += `<tr><td>${d}</td><td>${hm(r.am_in)}</td><td>${hm(r.am_out)}</td><td>${hm(r.pm_in)}</td><td>${hm(r.pm_out)}</td><td>${u ? Math.floor(u / 60) : ''}</td><td>${u ? u % 60 : ''}</td></tr>`;
  }
  const month = new Date(y, n - 1).toLocaleString('en-PH', { month: 'long' });
  return `<div class="form"><i>Civil Service Form No. 48</i><h3>DAILY TIME RECORD</h3><div class="c">-----o0o-----</div>
<div class="name">${esc(p?.full_name)}</div><div class="c"><b>(Name)</b></div>
<p>For the month of <u>${month}</u>, <u>${y}</u><br>Official hours of arrival and departure<br>Regular Days <u>8:00-12:00, 1:00-5:00</u><br>Saturdays <u>&emsp;&emsp;&emsp;&emsp;</u></p>
<table><tr><th rowspan="2">Days</th><th colspan="2">A.M.</th><th colspan="2">P.M.</th><th colspan="2">UNDER TIME</th></tr>
<tr><th>Arrival</th><th>Depar-<br>ture</th><th>Arrival</th><th>Depar-<br>ture</th><th>Hours</th><th>Minutes</th></tr>${rows}
<tr class="total"><th colspan="5">TOTAL</th><td>${Math.floor(total / 60) || ''}</td><td>${total % 60 || ''}</td></tr></table>
<p><i>I CERTIFY on my honor that the above is a true and correct report of the hours of work performed, record of which was made daily at the time of arrival and departure from office.</i></p>
<div class="sign"></div><div class="sign"></div><div class="r"><b><i>In-Charge</i></b></div><div class="c">(See Instructions on back)</div></div>`;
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
