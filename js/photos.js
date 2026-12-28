// Journal photo documentation and highlights of the month
import { supabase } from './supabase-client.js';
import { $, getProfile } from './auth.js';

const me = await getProfile().catch(() => null);
const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text ?? '', ...props });
const student = me?.role === 'student';
const tab = $('journalTab');

async function shrink(file) {
  const pic = await createImageBitmap(file);
  for (const [width, quality] of [[800, .7], [640, .65], [480, .6]]) {
    const c = el('canvas'); c.width = Math.min(width, pic.width); c.height = Math.round(pic.height * c.width / pic.width);
    c.getContext('2d').drawImage(pic, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/jpeg', quality);
    if (data.length < 200000) return data;
  }
  throw new Error('That picture is too large.');
}
function enlarge(p) {
  const box = el('dialog'), close = el('button', 'Close', { type: 'button', onclick: () => box.remove() });
  box.oncancel = () => box.remove();
  box.append(el('img', '', { src: p.photo, alt: p.caption || 'Journal photo', style: 'width:100%' }), el('p', `${p.day} · ${p.caption || ''}`), close);
  document.body.append(box); box.showModal();
}

const gallery = el('div');
async function load() {
  const month = $('month').value, id = student ? me.id : $('student')?.value;
  if (!month || !id) return;
  const [y, m] = month.split('-').map(Number);
  const { data, error } = await supabase.from('journal_photos').select('*').eq('student', id)
    .gte('day', `${month}-01`).lte('day', `${month}-${new Date(y, m, 0).getDate()}`).order('day', { ascending: false });
  if (error) return gallery.replaceChildren(el('p', `Could not load photos: ${error.message}`, { className: 'card err' }));
  const section = (title, list, empty) => {
    const card = el('div', '', { className: 'card' }), grid = el('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px';
    for (const p of list) {
      const fig = el('figure'); fig.style.cssText = 'margin:0;text-align:center';
      const img = el('img', '', { src: p.photo, alt: p.caption || 'Journal photo', onclick: () => enlarge(p) });
      img.style.cssText = 'width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:8px;cursor:zoom-in';
      fig.append(img, el('figcaption', `${p.day} ${p.caption || ''}`));
      if (student) {
        const run = async query => { const { error } = await query; if (error) alert(error.message); load(); };
        fig.append(el('button', p.highlight ? '★ Unhighlight' : '☆ Highlight', { type: 'button', className: 'ojt-btn ojt-btn-outline',
          onclick: () => run(supabase.from('journal_photos').update({ highlight: !p.highlight }).eq('id', p.id)) }),
          el('button', 'Delete', { type: 'button', className: 'ojt-btn ojt-btn-outline',
          onclick: () => confirm('Delete this photo?') && run(supabase.from('journal_photos').delete().eq('id', p.id)) }));
      }
      grid.append(fig);
    }
    card.append(...(title ? [el('h2', title)] : []), list.length ? grid : el('p', empty));
    return card;
  };
  const name = new Date(y, m - 1).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
  const inside = new Set();
  for (const card of $('journalList').children) {
    const day = card.querySelector('strong')?.textContent;
    const mine = data.filter(p => p.day === day);
    card.querySelector('.shots')?.remove();
    if (!mine.length) continue;
    inside.add(day);
    const grid = section('', mine, '').querySelector('div');
    grid.classList.add('shots'); card.append(grid);
  }
  const loose = data.filter(p => !inside.has(p.day));
  gallery.replaceChildren(section(`⭐ Highlights of ${name}`, data.filter(p => p.highlight), 'No highlights yet.'),
    ...(loose.length ? [section('Photos without a journal note', loose, '')] : []));
}

if (me && tab) {
  if (student) {
    // Photo fields go inside the journal form, so one Save does both
    const form = $('journalForm'), save = form.querySelector('button');
    const extra = el('div');
    extra.innerHTML = `<label>📷 Photos of what you did (optional, up to 3)<input type="file" id="shotFiles" accept="image/*" multiple></label>
      <label class="choice"><input type="checkbox" id="shotStar">⭐ Highlight of the month</label><p id="shotNote" role="status"></p>`;
    save.before(extra);
    save.textContent = 'Save journal';
    // runs before the journal text is saved by the offline module
    addEventListener('submit', async e => {
      if (e.target !== form) return;
      const files = [...$('shotFiles').files], day = $('journalDay').value, text = $('journalBody').value.trim();
      const note = $('shotNote');
      note.textContent = '';
      if (!files.length) return;
      if (!navigator.onLine) { note.textContent = 'Your note is saved. Photos need internet: press Save again when you are online.'; return; }
      save.disabled = true; note.textContent = 'Uploading photos…';
      try {
        const { count, error: countError } = await supabase.from('journal_photos').select('id', { count: 'exact', head: true }).eq('student', me.id).eq('day', day);
        if (countError) throw countError;
        if (count + files.length > 3) throw new Error(`only 3 photos per day, and this day already has ${count}`);
        const rows = [];
        for (const f of files) rows.push({ day, caption: text.slice(0, 200), highlight: $('shotStar').checked, photo: await shrink(f) });
        const { error } = await supabase.from('journal_photos').insert(rows);
        if (error) throw error;
        $('shotFiles').value = ''; $('shotStar').checked = false; note.textContent = 'Photos uploaded.';
        await load();
      } catch (err) { console.error(err); note.textContent = `Photos not uploaded: ${err.message}`; }
      save.disabled = false;
    }, true);
  }
  tab.append(gallery);
  new MutationObserver(load).observe($('journalList'), { childList: true });
  load();
}
