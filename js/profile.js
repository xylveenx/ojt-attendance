// Profile for supervisors and coordinators (interns have theirs in records.html)
import { supabase } from './supabase-client.js';
import { $, say, guard, getProfile } from './auth.js';

const FIELDS = ['nickname', 'skills', 'company', 'bio'];
const ok = ({ data, error }) => { if (error) { say(`Not done: ${error.message}`); throw error; } return data; };

async function shrink(file, width, square) {
  const pic = await createImageBitmap(file);
  const side = Math.min(pic.width, pic.height), w = square ? width : Math.min(width, pic.width);
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: square ? width : Math.round(w * pic.height / pic.width) });
  const from = square ? [(pic.width - side) / 2, (pic.height - side) / 2, side, side] : [0, 0, pic.width, pic.height];
  canvas.getContext('2d').drawImage(pic, ...from, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

async function start() {
  const me = await getProfile();
  if (!me) return location.replace('login.html');
  if (me.role === 'student') return location.replace('records.html#profile');
  const boss = me.role === 'instructor';
  if (boss) $('placeLabel').textContent = 'Office or department';
  const x = ok(await supabase.from('profile_extras').select('*').eq('id', me.id).maybeSingle()) || {};
  const paint = () => {
    $('cover').style.backgroundImage = x.cover ? `url(${x.cover})` : '';
    $('avatar').src = x.avatar || 'images/doodle-badge.png';
    $('pname').textContent = x.nickname ? `${me.full_name} “${x.nickname}”` : me.full_name;
    $('pinfo').textContent = [boss ? 'OJT Coordinator' : 'Supervisor', x.skills, x.company].filter(Boolean).join(' · ');
    $('pbio').textContent = x.bio || '';
  };
  for (const k of FIELDS) $(k).value = x[k] || '';
  paint();
  for (const [input, key, width, square] of [['avatarFile', 'avatar', 256, true], ['coverFile', 'cover', 900, false]])
    $(input).onchange = async () => {
      if (!$(input).files[0]) return;
      try { x[key] = await shrink($(input).files[0], width, square); paint(); say('Press Save profile to keep it.', true); }
      catch { say('That photo could not be read. Try a JPG or PNG.'); }
    };
  $('clear').onclick = () => {
    x.avatar = x.cover = null; $('avatarFile').value = $('coverFile').value = ''; paint(); say('Press Save profile to remove them.', true);
  };
  $('profileForm').onsubmit = e => {
    e.preventDefault();
    guard(e.submitter, async () => {
      for (const k of FIELDS) x[k] = $(k).value.trim();
      const row = Object.fromEntries([...FIELDS, 'avatar', 'cover'].map(k => [k, x[k] ?? null]));
      ok(await supabase.from('profile_extras').upsert({ ...row, id: me.id }));
      paint(); say('Profile saved.', true);
    });
  };
}
start().catch(e => { console.error(e); say(`Could not load your profile: ${e.message}`); });
