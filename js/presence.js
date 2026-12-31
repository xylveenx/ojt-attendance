// Who is present or absent on a day. Supervisors can mark absent; coordinators can see it.
import { supabase } from './supabase-client.js';
import { table, pill } from './table.js';

const el = (tag, text = '', className = '') => Object.assign(document.createElement(tag), { textContent: text, className });

export function presenceCard(holder, canMark) {
  const card = el('div', '', 'card'), list = el('div'), note = el('p');
  const label = el('label', 'Date'), date = el('input', '', 'ojt-input');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
  date.type = 'date'; date.value = date.max = today;
  note.setAttribute('role', 'status');
  label.append(date);
  card.append(el('h2', '🗓️ Present or absent'), label, note, list);
  holder.replaceChildren(card);
  let run = 0;

  async function load() {
    const mine = ++run;
    const { data, error } = await supabase.rpc('presence', { p_day: date.value || today });
    if (mine !== run) return;
    if (error) return list.replaceChildren(el('p', `Could not load: ${error.message}`));
    if (!data.length) return list.replaceChildren(el('p', canMark ? 'No interns are assigned to you yet.' : 'No students yet.'));
    const total = s => data.filter(r => r.status === s).length;
    const sum = el('p');
    sum.append(pill(`Present ${total('present')}`, 'good'), ' ', pill(`Absent ${total('absent')}`, 'bad'), ' ', pill(`No record ${total('none')}`, 'none'));
    const rows = data.map(r => {
      const status = pill(...{ present: ['Present', 'good'], absent: ['Absent', 'bad'], none: ['No record yet', 'none'] }[r.status]);
      if (!canMark) return [el('strong', r.name), r.supervisor || 'Not assigned', status];
      let action = '';
      if (r.status !== 'present') {
        const absent = r.status === 'none';
        action = el('button', absent ? 'Mark absent' : 'Undo absent', 'alt');
        action.type = 'button';
        action.onclick = async () => {
          if (absent && !confirm(`Mark ${r.name} absent on ${date.value}?`)) return;
          action.disabled = true; note.textContent = '';
          const { error } = await supabase.rpc('mark_absent', { p_student: r.student, p_day: date.value, p_absent: absent });
          if (error) note.textContent = error.message;
          load();
        };
      }
      return [el('strong', r.name), status, action];
    });
    list.replaceChildren(sum, table(canMark ? ['Intern', 'Status', 'Action'] : ['Student', 'Supervisor', 'Status'], rows));
  }
  date.onchange = load;
  load();
}
