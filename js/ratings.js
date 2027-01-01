// Monthly intern ratings: the supervisor gives them, the coordinator reads them
import { supabase } from './supabase-client.js';
import { table } from './table.js';

const el = (tag, text = '', className = '') => Object.assign(document.createElement(tag), { textContent: text, className });
const WORDS = { 5: '5 - Excellent', 4: '4 - Very good', 3: '3 - Good', 2: '2 - Fair', 1: '1 - Needs improvement' };

export function ratingsCard(holder, canRate) {
  const card = el('div', '', 'card'), list = el('div'), note = el('p');
  const label = el('label', 'Month'), month = el('input', '', 'ojt-input');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
  month.type = 'month'; month.value = month.max = today.slice(0, 7);
  note.setAttribute('role', 'status');
  label.append(month);
  card.append(el('h2', canRate ? '⭐ Rate your interns' : '⭐ Supervisor ratings'), label, note, list);
  holder.replaceChildren(card);
  let run = 0;

  async function load() {
    const mine = ++run, day = `${month.value || today.slice(0, 7)}-01`;
    note.textContent = '';
    list.replaceChildren(el('p', 'Loading…'));
    const [people, saved] = await Promise.all([
      canRate ? supabase.rpc('presence', { p_day: today }) : supabase.rpc('placement_list'),
      supabase.from('supervisor_ratings').select('*').eq('month', day)]);
    if (mine !== run) return;
    const error = people.error || saved.error;
    if (error) return list.replaceChildren(el('p', `Could not load: ${error.message}`));

    if (!canRate) {
      const name = id => people.data.find(p => p.id === id)?.name || 'Unknown';
      if (!saved.data.length) return list.replaceChildren(el('p', 'No ratings for this month.'));
      return list.replaceChildren(table(['Student', 'Supervisor', 'Rating', 'Comment'],
        saved.data.map(r => [el('strong', name(r.student)), name(r.supervisor), WORDS[r.rating], r.comment || '—'])));
    }

    if (!people.data.length) return list.replaceChildren(el('p', 'No interns are assigned to you yet.'));
    list.replaceChildren(table(['Intern', 'Rating', 'Comment', 'Action'], people.data.map(p => {
      const old = saved.data.find(r => r.student === p.student);
      const rating = el('select'), comment = el('input', '', 'ojt-input'), button = el('button', old ? 'Update rating' : 'Save rating');
      rating.setAttribute('aria-label', `Rating for ${p.name}`);
      rating.append(new Option('Choose', ''), ...[5, 4, 3, 2, 1].map(n => new Option(WORDS[n], n)));
      rating.value = old?.rating || '';
      comment.setAttribute('aria-label', `Comment for ${p.name}`);
      comment.maxLength = 500; comment.value = old?.comment || '';
      button.type = 'button';
      button.onclick = async () => {
        if (!rating.value) { note.textContent = `Choose a rating for ${p.name} first.`; return; }
        button.disabled = true; note.textContent = 'Saving…';
        const { error } = await supabase.from('supervisor_ratings')
          .upsert({ student: p.student, month: day, rating: +rating.value, comment: comment.value.trim() }, { onConflict: 'student,supervisor,month' });
        button.disabled = false;
        note.textContent = error ? `Not saved: ${error.message}` : `Rating for ${p.name} saved.`;
        if (!error) button.textContent = 'Update rating';
      };
      return [el('strong', p.name), rating, comment, button];
    })));
  }
  month.onchange = load;
  load();
}
