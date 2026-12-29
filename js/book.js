import { supabase } from './supabase-client.js';
import { $, say, guard, getProfile, MAJORS } from './auth.js';
import { layout } from './preview.js';

const me = await getProfile().catch(() => null);
const ok = ({ data, error }) => { if (error) throw Object.assign(new Error(error.message), { friendly: true }); return data; };
const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: cls || '' });
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
const nice = d => new Date(`${d}T00:00`).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' });
const monthName = m => new Date(`${m}-01T00:00`).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
const hm = t => t ? `${(+t.slice(0, 2) % 12) || 12}:${t.slice(3, 5)}` : '';
const min = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const worked = r => [[r.am_in, r.am_out], [r.pm_in, r.pm_out]].reduce((s, [i, o]) => s + (i && o ? (min(o) - min(i)) / 60 : 0), 0);
let people = [];

function section(title, ...children) {
  const s = el('section');
  if (title) s.append(el('h2', title));
  s.append(...children); $('book').append(s); return s;
}
function table(head, rows) {
  const t = el('table');
  for (const [i, row] of [head, ...rows].entries()) {
    const tr = t.insertRow();
    row.forEach(v => tr.append(el(i ? 'td' : 'th', v)));
  }
  return t;
}
function dtrSheet(month, rows, name) {
  const [y, m] = month.split('-').map(Number);
  const days = Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => {
    const r = rows.find(x => x.day === `${month}-${String(i + 1).padStart(2, '0')}`) || {};
    return [i + 1, hm(r.am_in), hm(r.am_out), hm(r.pm_in), hm(r.pm_out), r.day ? worked(r).toFixed(2) : ''];
  });
  const box = el('div', '', 'dtr');
  box.append(el('i', 'Civil Service Form No. 48'), el('h2', 'Daily Time Record'), el('p', `${name}\n${monthName(month)}`, 'center'),
    table(['Day', 'AM in', 'AM out', 'PM in', 'PM out', 'Hours'], days),
    el('p', `Total hours: ${rows.reduce((s, r) => s + worked(r), 0).toFixed(2)}`),
    el('p', 'I certify on my honor that the above is a true and correct report of the hours of work performed.'),
    el('p', '\n______________________\nStudent\n\n______________________\nIn-Charge', 'center'));
  return box;
}

async function build() {
  const who = me.role === 'student' ? me : people.find(p => p.id === $('student').value);
  const from = $('from').value || '2000-01-01', to = $('to').value || today;
  if (!who) throw Object.assign(new Error('No student selected.'), { friendly: true });
  say('Preparing…', true); $('printBook').disabled = true;
  const range = (t, col, own = true) => {
    const q = supabase.from(t).select('*').gte(col, col === 'month' ? `${from.slice(0, 7)}-01` : from).lte(col, to).order(col);
    return own ? q.eq('student', who.id) : q;
  };
  const [dtr, entries, meetings, grades, extra] = (await Promise.all([range('dtr', 'day'), range('entries', 'day'),
    range('meetings', 'day', false), range('evaluations', 'month'),
    supabase.from('profile_extras').select('*').eq('id', who.id).maybeSingle()])).map(ok);
  const info = extra || {}, total = dtr.reduce((s, r) => s + worked(r), 0);
  $('book').replaceChildren(); $('book').className = ''; $('folioBar')?.remove();

  const seal = Object.assign(el('img'), { src: 'images/ctu-logo.webp', alt: 'CTU seal' });
  section('', el('p', 'CEBU TECHNOLOGICAL UNIVERSITY\nSan Fernando - Extension Campus', 'center'), seal,
    el('h1', 'On-the-Job Training Compilation'), el('p', `\n${who.full_name}\n${who.student_id}\n${MAJORS[who.major]}\n${who.major}`, 'center'),
    el('p', `\n${info.company || ''}\n${dtr.length ? `${nice(dtr[0].day)} to ${nice(dtr.at(-1).day)}` : ''}`, 'center')).className = 'cover';
  const parts = [['Acknowledgment', $('thanks').value.trim()], ['Company Background', $('about').value.trim()]].filter(p => p[1]);
  const titles = ['Trainee Profile', ...parts.map(p => p[0]), 'Summary of Hours', 'Daily Time Records', 'Daily Journal',
    'Weekly Accomplishments', 'Meetings', 'Performance Evaluation', ...($('withPhotos').checked ? ['Photo Documentation'] : []), 'Approval'];
  section('Table of Contents', ...titles.map((t, i) => el('p', `${i + 1}. ${t}`)));

  const photo = info.avatar ? Object.assign(el('img'), { src: info.avatar, width: 160, alt: 'Trainee photo' }) : el('span');
  section('Trainee Profile', photo, table(['Detail', 'Information'], [['Name', who.full_name], ['ID number', who.student_id],
    ['Course / Major', who.major], ['Email', who.email], ['Deployed at', info.company || ''], ['Skills', info.skills || ''], ['Hobbies', info.hobbies || '']]));
  parts.forEach(([t, body]) => section(t, el('p', body)));

  const months = [...new Set(dtr.map(r => r.day.slice(0, 7)))];
  section('Summary of Hours', table(['Month', 'Days', 'Hours'], months.map(m => {
    const rows = dtr.filter(r => r.day.startsWith(m));
    return [monthName(m), rows.length, rows.reduce((s, r) => s + worked(r), 0).toFixed(2)];
  })), el('p', `Total: ${total.toFixed(2)} of 1800 hours`));
  if (!months.length) section('Daily Time Records', el('p', 'No records.'));
  months.forEach(m => section('', dtrSheet(m, dtr.filter(r => r.day.startsWith(m)), who.full_name)));

  const write = (title, list) => section(title, ...(list.length ? list : [['', 'No records.']]).map(([head, body]) => {
    const d = el('div', '', 'entry'); d.append(el('h3', head), el('p', body)); return d;
  }));
  write('Daily Journal', entries.filter(e => e.kind === 'journal').map(e => [nice(e.day), e.body]));
  write('Weekly Accomplishments', entries.filter(e => e.kind === 'weekly').map(e => [`Week of ${nice(e.day)}`, e.body]));
  const { data: shots } = await range('journal_photos', 'day');
  if (shots?.length) {
    const grid = el('div', '', 'photos');
    for (const p of [...shots].sort((a, b) => b.highlight - a.highlight)) {
      const fig = el('figure');
      fig.append(Object.assign(el('img'), { src: p.photo, alt: 'Journal photo' }), el('figcaption', `${p.highlight ? '★ ' : ''}${nice(p.day)} ${p.caption || ''}`));
      grid.append(fig);
    }
    section('Journal Documentation', grid);
    titles.splice(titles.indexOf('Meetings'), 0, 'Journal Documentation');
    const toc = $('book').querySelectorAll('section')[1];
    toc.querySelectorAll('p').forEach(p => p.remove());
    toc.append(...titles.map((t, i) => el('p', `${i + 1}. ${t}`)));
  }
  write('Meetings', meetings.map(x => [`${nice(x.day)}: ${x.title}`, x.notes || '']));
  write('Performance Evaluation', grades.map(g => [`${monthName(g.month.slice(0, 7))}: ${g.rating} of 5`, g.remarks || '']));

  if ($('withPhotos').checked) {
    const proofs = ok(await supabase.from('proofs').select('at,slot,photo').eq('student', who.id)
      .gte('at', `${from}T00:00:00+08:00`).lte('at', `${to}T23:59:59+08:00`).order('at'));
    const grid = el('div', '', 'photos');
    for (const p of proofs) {
      const f = el('figure');
      f.append(Object.assign(el('img'), { src: p.photo, alt: 'Selfie proof' }),
        el('figcaption', `${new Date(p.at).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })} (${p.slot.replace('_', ' ')})`));
      grid.append(f);
    }
    section('Photo Documentation', proofs.length ? grid : el('p', 'No photos.'));
  }
  section('Approval', el('p', `This compilation presents the on-the-job training of ${who.full_name}.`),
    ...[who.full_name + '\nTrainee', 'Company Supervisor', 'OJT Coordinator', 'Campus Director'].map(n => el('p', `______________________\n${n}`, 'sign')));
  say('Laying out the pages…', true);
  await document.fonts.ready;
  await layout($('book'), titles);
  $('printBook').disabled = false; say('Ready. Turn the pages to check, then print.', true);
}

if (!me) location.replace('login.html');
else {
  document.body.hidden = false; $('to').value = today;
  for (const id of ['thanks', 'about']) {
    $(id).value = localStorage.getItem(`book-${me.id}-${id}`) || '';
    $(id).oninput = () => localStorage.setItem(`book-${me.id}-${id}`, $(id).value);
  }
  if (me.role === 'instructor') {
    people = ok(await supabase.from('profiles').select('id,full_name,student_id,major,email').eq('role', 'student').order('full_name'));
    $('student').replaceChildren(...people.map(p => new Option(`${p.full_name} (${p.student_id})`, p.id)));
    $('pickBox').hidden = false;
    $('student').onchange = () => { $('book').replaceChildren(); $('book').className = ''; $('folioBar')?.remove(); $('printBook').disabled = true; };
  }
  $('build').onclick = e => guard(e.currentTarget, build);
  $('printBook').onclick = () => print();
}
