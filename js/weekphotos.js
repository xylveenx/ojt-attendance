// Photo grid for the chosen week. The OJT book prints the same three-across grid.
import { supabase } from './supabase-client.js';
import { $, getProfile } from './auth.js';

const me = await getProfile().catch(() => null);
const host = $('weekPhotos');
const el = (tag, text = '', props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });
const iso = d => d.toISOString().slice(0, 10);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());

async function shrink(file) {
  const pic = await createImageBitmap(file), c = el('canvas');
  c.width = Math.min(640, pic.width); c.height = Math.round(pic.height * c.width / pic.width);
  c.getContext('2d').drawImage(pic, 0, 0, c.width, c.height);
  const data = c.toDataURL('image/jpeg', .65);
  if (data.length >= 200000) throw new Error('That picture is too large.');
  return data;
}

if (me?.role === 'student' && host) {
  const day = el('input', '', { type: 'date' }), file = el('input', '', { type: 'file', accept: 'image/*', multiple: true });
  const note = el('p', '', { role: 'status' }), grid = el('div', '', { className: 'week-grid' });
  const dayLabel = el('label', 'Photo date'), fileLabel = el('label', 'Add photos (3 per day)');
  const book = el('a', 'See it in the OJT Book', { href: 'book.html' });
  dayLabel.append(day); fileLabel.append(file);
  host.append(el('h2', 'Photos this week'), grid, dayLabel, fileLabel, note, book);
  let run = 0;
  async function load() {
    const d = new Date(`${$('weeklyDay').value || today}T00:00Z`), mine = ++run;
    d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
    const from = iso(d); d.setUTCDate(d.getUTCDate() + 6); const to = iso(d);
    day.min = from; day.max = to; day.value = today >= from && today <= to ? today : from;
    const { data, error } = await supabase.from('journal_photos').select('day,caption,photo').eq('student', me.id).gte('day', from).lte('day', to).order('day');
    if (mine !== run) return;
    if (error) return grid.replaceChildren(el('p', `Could not load photos: ${error.message}`));
    grid.replaceChildren(...(data.length ? data.map(p => {
      const fig = el('figure');
      fig.append(el('img', '', { src: p.photo, alt: p.caption || 'Journal photo' }), el('figcaption', `${p.day} ${p.caption || ''}`));
      return fig;
    }) : [el('p', 'No photos for this week yet.')]));
  }
  file.onchange = async () => {
    const files = [...file.files], on = day.value;
    if (!files.length || !on) return;
    file.disabled = true; note.textContent = 'Uploading…';
    try {
      const { count, error } = await supabase.from('journal_photos').select('day', { count: 'exact', head: true }).eq('student', me.id).eq('day', on);
      if (error) throw error;
      if (count + files.length > 3) throw new Error(`${on} already has ${count} of 3 photos.`);
      const rows = [];
      for (const f of files) rows.push({ day: on, caption: '', highlight: false, photo: await shrink(f) });
      const saved = await supabase.from('journal_photos').insert(rows);
      if (saved.error) throw saved.error;
      note.textContent = 'Photos added.'; await load();
    } catch (e) { note.textContent = `Not added: ${e.message}`; }
    file.value = ''; file.disabled = false;
  };
  $('weeklyDay').addEventListener('change', load);
  load();
}
