// Journal sign-off: the coordinator signs a daily entry, the student sees it
import { supabase } from './supabase-client.js';
import { getProfile } from './auth.js';

const list = document.getElementById('journalList');
const me = await getProfile().catch(() => null);
const boss = me?.role === 'instructor';
const el = (tag, text = '', props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });
const when = t => new Date(t).toLocaleString('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' });
let run = 0;

async function decorate() {
  const mine = ++run;
  const student = boss ? document.getElementById('student').value : me.id;
  const cards = [...list.children].filter(c => /^\d{4}-\d{2}-\d{2}$/.test(c.querySelector('strong')?.textContent));
  if (!student || !cards.length) return;
  const { data, error } = await supabase.from('journal_signoffs').select('*')
    .eq('student', student).in('day', cards.map(c => c.querySelector('strong').textContent));
  if (mine !== run) return; // a newer list is already showing
  for (const card of cards) {
    card.querySelector('.signoff')?.remove();
    const day = card.querySelector('strong').textContent, body = card.querySelector('p').textContent;
    const box = el('div', '', { className: 'signoff' });
    box.style.cssText = 'margin-top:10px;padding-top:10px;border-top:1px solid var(--color-border)';
    card.append(box);
    if (error) { box.append(el('small', `Sign-off could not load: ${error.message}`)); continue; }
    const signed = data.find(s => s.day === day);
    const current = signed?.signed_body === body;
    if (!signed) box.append(el('small', 'Not signed yet'));
    else box.append(el('strong', current ? `✓ Signed by ${signed.signed_name}` : '⚠ Edited after sign-off'),
      el('br'), el('small', current ? when(signed.signed_at) : `Last signed by ${signed.signed_name}, ${when(signed.signed_at)}`),
      ...(signed.note ? [el('p', `Coordinator note: ${signed.note}`)] : []));
    if (!boss) continue;

    const label = el('label', 'Note to student (optional)');
    const note = el('input', '', { maxLength: 500, value: signed?.note || '' });
    label.append(note);
    const act = async (button, query) => {
      button.disabled = true;
      const { error } = await query();
      if (error) { button.disabled = false; return alert(error.message); }
      decorate();
    };
    const sign = el('button', signed ? 'Sign again' : 'Sign entry', { type: 'button', className: 'ojt-btn ojt-btn-primary' });
    sign.onclick = () => act(sign, () => supabase.from('journal_signoffs')
      .upsert({ student, day, note: note.value.trim(), signed_body: body }, { onConflict: 'student,day' }));
    box.append(label, sign);
    if (signed) {
      const undo = el('button', 'Remove signature', { type: 'button', className: 'ojt-btn ojt-btn-outline' });
      undo.onclick = () => confirm('Remove this signature?') &&
        act(undo, () => supabase.from('journal_signoffs').delete().eq('student', student).eq('day', day));
      box.append(undo);
    }
  }
}

if (me && list) {
  new MutationObserver(decorate).observe(list, { childList: true });
  decorate();
}
