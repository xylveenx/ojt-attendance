import { supabase } from './supabase-client.js';
import { enqueue } from './offline.js';
import { $, guard, fail, say, getProfile } from './auth.js';
import { table } from './table.js';

const me = await getProfile();
const tz = { timeZone: 'Asia/Manila' };
const day = d => new Intl.DateTimeFormat('en-CA', tz).format(d);
const who = () => me.role === 'student' ? me.id : $('student')?.value;
const ok = ({ data, error }) => { if (error) { console.error(error); throw fail(error.message); } return data; };
const node = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: cls || '' });
const hm = t => t ? `${(+t.slice(0, 2) % 12) || 12}:${t.slice(3, 5)} ${+t.slice(0, 2) < 12 ? 'AM' : 'PM'}` : '—';
const min = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const hours = r => [[r.am_in, r.am_out], [r.pm_in, r.pm_out]].reduce((s, [i, o]) => s + (i && o ? (min(o) - min(i)) / 60 : 0), 0);

async function shrink(source, width) {
  const w = source.videoWidth || source.width, h = source.videoHeight || source.height;
  const c = Object.assign(document.createElement('canvas'), { width: Math.min(width, w) });
  c.height = Math.round(h * c.width / w);
  c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.7);
}

// Day cards replace the old table
$('history').closest('table').replaceWith(Object.assign(document.createElement('div'), { id: 'history' }));
document.head.append(Object.assign(document.createElement('style'), { textContent: `
.day{margin-top:12px;border:1px solid var(--color-border);border-radius:12px;overflow:hidden}
.day header{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px 14px;background:var(--color-surface-alt)}
.sessions{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:12px;padding:12px}
.sessions h3{margin:0 0 8px;font-size:1rem;color:var(--link)}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.pair>div{display:flex;flex-direction:column;gap:4px;padding:10px;border:1px solid var(--color-border);border-radius:8px;text-align:center}
.pair small{color:var(--color-text-muted)}.pair b{font-size:1.15rem;white-space:nowrap}.pair a{font-size:.85rem}.slotnote{font-size:.9rem;overflow-wrap:anywhere}
#history button.photo{width:100%;min-height:0;margin:4px 0 0;padding:0;border:0;background:none;cursor:zoom-in}
.photo img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:6px}
.day .note{margin:0;padding:10px 14px;border-top:1px solid var(--color-border);white-space:pre-wrap;overflow-wrap:anywhere}` }));
function enlarge(src) {
  const box = document.createElement('dialog'), img = Object.assign(node('img'), { src, alt: 'Selfie proof' }), close = node('button', 'Close');
  img.style.width = '100%'; close.type = 'button'; close.onclick = () => box.remove(); box.oncancel = () => box.remove();
  box.append(img, close); document.body.append(box); box.showModal();
}

// Remembered so Time out is still offered after reloading without internet
function showClocked(inside) {
  localStorage.setItem(`inside-${me.id}`, inside ? new Date().toDateString() : '');
  if (!$('timeBtn')) return;
  $('status').textContent = inside ? 'You are clocked in' : 'Not clocked in right now';
  $('timeBtn').textContent = inside ? 'Time out' : 'Time in';
  $('timeBtn').dataset.in = inside ? '' : '1';
}

// Campus boundary (the database enforces it; this only warns early)
// An intern's workplace circle, if set, replaces the campus one
const fenceNow = async () => {
  const key = `geofence-${me?.id}`;
  const [work, campus] = await Promise.all([supabase.rpc('my_fence'), supabase.from('geofence').select('*').maybeSingle()]);
  if (work.error || campus.error) return JSON.parse(localStorage.getItem(key) || 'null');
  const now = work.data[0] ? { ...work.data[0], enabled: true, place: 'your workplace' } : campus.data;
  localStorage.setItem(key, JSON.stringify(now));
  return now;
};
let fence = null;
fenceNow().then(f => fence = f).catch(console.warn);
function metersAway(c) {
  const rad = x => x * Math.PI / 180;
  const a = Math.sin(rad(c.latitude - fence.lat) / 2) ** 2 + Math.cos(rad(fence.lat)) * Math.cos(rad(c.latitude)) * Math.sin(rad(c.longitude - fence.lng) / 2) ** 2;
  return Math.round(12742000 * Math.asin(Math.sqrt(a)));
}
const outside = c => fence?.enabled && metersAway(c) > fence.radius_m;

async function history() {
  const id = who(), m = $('month').value;
  if (!id || !m) return;
  const [y, n] = m.split('-').map(Number);
  const rows = ok(await supabase.from('dtr').select('*').eq('student', id).gte('day', `${m}-01`).lte('day', `${m}-${new Date(y, n, 0).getDate()}`).order('day', { ascending: false }));
  const proofs = ok(await supabase.from('proofs').select('*').eq('student', id).order('at', { ascending: false }).limit(100));
  const span = (i, o) => i ? `${hm(i)} – ${o ? hm(o) : 'no time out'}` : '—';
  const list = rows.map(r => {
    const mine = proofs.filter(p => day(new Date(p.at)) === r.day);
    const proofCell = node('details');
    proofCell.append(node('summary', `View (${mine.length})`));
    for (const [label, slot] of [['Morning in', 'am_in'], ['Morning out', 'am_out'], ['Afternoon in', 'pm_in'], ['Afternoon out', 'pm_out']]) {
      const proof = mine.find(p => p.slot === slot);
      if (!proof) continue;
      const box = node('div'), photo = node('button', '', 'photo alt'), img = Object.assign(node('img'), { src: proof.photo, alt: `${label} selfie` });
      photo.type = 'button'; photo.append(img); photo.onclick = () => enlarge(proof.photo);
      box.append(node('small', proof.offline ? `${label} (saved offline)` : label), photo,
        proof.lat == null ? node('small', 'No location') : Object.assign(node('a', 'View map'), { href: `https://maps.google.com/?q=${+proof.lat},${+proof.lng}`, target: '_blank' }));
      if (proof.note) box.append(node('small', `Note: ${proof.note}`));
      proofCell.append(box);
    }
    return [node('strong', new Date(`${r.day}T00:00`).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' })),
      span(r.am_in, r.am_out), span(r.pm_in, r.pm_out), hours(r).toFixed(2), mine.length ? proofCell : '—'];
  });
  $('history').replaceChildren(list.length ? table(['Date', 'Morning', 'Afternoon', 'Hours', 'Proof'], list) : node('p', 'No time records for this month yet.'));
  if (me.role === 'student' && $('status')) {
    const t = rows.find(r => r.day === day(new Date())) || {};
    const inside = (t.am_in && !t.am_out && !t.pm_in) || (t.pm_in && !t.pm_out);
    $('status').textContent = inside ? 'You are clocked in' : 'Not clocked in right now';
    $('timeBtn').textContent = inside ? 'Time out' : 'Time in';
    $('timeBtn').dataset.in = inside ? '' : '1';
  }
}

function timeDialog() {
  const arriving = !!$('timeBtn').dataset.in, box = document.createElement('dialog');
  let spot, photo, stream;
  box.innerHTML = `<h2>${arriving ? 'What will you do today?' : 'Time out'}</h2>
  <p>Your location and a selfie are saved as proof. Your instructor can see them.</p>
  <textarea rows="3" placeholder="e.g. On-field duty: site inspection"></textarea>
  <p id="where">📍 Getting your location…</p><div class="cam"><video autoplay muted playsinline></video></div>
  <p class="err"></p><button type="button">Take selfie and save</button><button type="button">Cancel</button>`;
  document.body.append(box); box.showModal();
  box.querySelector('textarea').value = arriving ? 'Duty' : 'Out';
  const [save, cancel] = box.querySelectorAll('button'), video = box.querySelector('video'), err = box.querySelector('.err');
  const close = () => { stream?.getTracks().forEach(t => t.stop()); box.remove(); };
  cancel.onclick = close; box.oncancel = close;
  navigator.geolocation.getCurrentPosition(p => { spot = p.coords; const where = box.querySelector('#where');
    const off = outside(spot), far = fence ? metersAway(spot) : 0;
    where.textContent = off ? `⚠️ You are outside ${fence.place || 'campus'} (${far < 1000 ? `${far} m` : `${(far / 1000).toFixed(1)} km`} away). Move closer to ${arriving ? 'time in' : 'time out'}.` : `✅ You are at ${fence?.place || 'campus'}.`;
    where.style.cssText = `padding:14px;border-radius:8px;border:2px solid;font-weight:700;color:${off ? '#a11d24' : '#1f6b3a'};background:${off ? '#fdecec' : '#e8f6ec'}`;
    save.disabled = off;
    if (off) err.textContent = ''; },
    () => { box.querySelector('#where').textContent = '📍 Location blocked. Allow it, then reopen this window.'; }, { enableHighAccuracy: true, timeout: 20000 });
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } }).then(s => {
    if (!box.isConnected) return s.getTracks().forEach(t => t.stop());
    video.srcObject = stream = s;
  }).catch(() => { err.textContent = 'Camera is blocked or unavailable.'; });
  save.onclick = async () => {
    if (!video.videoWidth || !spot) { err.textContent = 'Wait for your location and camera.'; return; }
    if (outside(spot)) { err.textContent = `You are about ${metersAway(spot)} m from ${fence.place || 'campus'}. Move within ${fence.radius_m} m, then reopen this window.`; return; }
    const taken = new Date().toISOString();
    save.disabled = true;
    photo = await shrink(video, 320);
    let result;
    try {
      result = await enqueue('clock', { p_id: crypto.randomUUID(), p_in: arriving, p_note: box.querySelector('textarea').value.trim(), p_lat: spot?.latitude ?? null, p_lng: spot?.longitude ?? null, p_photo: photo, p_taken: taken });
    } catch (e) { console.error(e); err.textContent = 'This device could not store the record. Free some space and try again.'; save.disabled = false; return; }
    if (result.error) { err.textContent = `Not saved: ${result.error}`; save.disabled = false; return; }
    showClocked(arriving);
    if (!result.sent) { close(); say('Saved on this device with the time you tapped. It will sync when you are back online.', true); return; }
    close(); say('Saved to your DTR.', true); $('month').value = day(new Date()).slice(0, 7); $('month').dispatchEvent(new Event('change'));
  };
}

async function weekPrint() {
  const start = $('weekPick').value;
  if (!start || !who()) throw fail('Choose a date first.');
  const first = new Date(`${start}T00:00Z`); first.setUTCDate(first.getUTCDate() - (first.getUTCDay() + 6) % 7);
  const a = first.toISOString().slice(0, 10), b = new Date(+first + 6 * 864e5).toISOString().slice(0, 10);
  const range = t => supabase.from(t).select('*').eq('student', who()).gte('day', a).lte('day', b).order('day');
  const [entries, dtr] = (await Promise.all([range('entries'), range('dtr')])).map(ok);
  const name = me.role === 'student' ? me.full_name : $('student').selectedOptions[0].text;
  const out = $('wprint');
  out.replaceChildren(node('h2', 'Weekly Journal Summary'), node('p', `${name} · ${a} to ${b}`),
    node('p', `Total hours: ${dtr.reduce((s, r) => s + hours(r), 0).toFixed(2)}`), node('h3', 'Daily journal'));
  for (const e of entries.filter(e => e.kind === 'journal')) out.append(node('h4', e.day), node('p', e.body));
  out.append(node('h3', 'Weekly accomplishment'), node('p', entries.find(e => e.kind === 'weekly')?.body || 'None recorded.'),
    node('p', '\n\n______________________\nStudent\n\n\n______________________\nSupervisor / Coordinator'));
  document.body.classList.add('pw'); onafterprint = () => document.body.classList.remove('pw'); print();
}

async function profile() {
  const x = ok(await supabase.from('profile_extras').select('*').eq('id', me.id).maybeSingle()) || {};
  const paint = () => {
    $('cover').style.backgroundImage = x.cover ? `url(${x.cover})` : '';
    $('avatar').src = x.avatar || 'images/doodle-badge.png';
    $('pname').textContent = x.nickname ? `${me.full_name} “${x.nickname}”` : me.full_name;
    $('pinfo').textContent = `${me.major} · Student ID ${me.student_id}`;
  };
  for (const k of ['nickname', 'bio', 'company', 'skills', 'hobbies']) $(k).value = x[k] || '';
  paint();
  for (const [input, key, width] of [['avatarFile', 'avatar', 256], ['coverFile', 'cover', 900]])
    $(input).onchange = e => guard(e.target, async () => {
      x[key] = await shrink(await createImageBitmap(e.target.files[0]), width); paint(); say('Press Save profile to keep it.', true);
    });
  $('profileForm').onsubmit = e => { e.preventDefault(); guard(e.submitter, async () => {
    for (const k of ['nickname', 'bio', 'company', 'skills', 'hobbies']) x[k] = $(k).value.trim();
    ok(await supabase.from('profile_extras').upsert({ ...x, id: me.id })); paint(); say('Profile saved.', true);
  }); };
}

const refresh = () => history().catch(e => say(e.message));
$('month').addEventListener('change', refresh);
if ($('student')) { $('student').addEventListener('change', refresh); new MutationObserver(refresh).observe($('student'), { childList: true }); }
$('weekPick').value = day(new Date());
$('weekBtn').onclick = e => guard(e.currentTarget, weekPrint);
if (me.role === 'student') { $('timeBtn').onclick = timeDialog; profile().catch(e => say(e.message)); }
setTimeout(refresh, 300);
if (!navigator.onLine) showClocked(localStorage.getItem(`inside-${me.id}`) === new Date().toDateString());
