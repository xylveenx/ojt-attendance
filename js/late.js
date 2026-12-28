// Coordinator notice: students who timed in late today (Philippine time)
import { supabase } from './supabase-client.js';
import { getProfile } from './auth.js';

const LIMITS = [['am_in', '08:00:00', 'Morning'], ['pm_in', '13:00:00', 'Afternoon']];
const el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
const hm = t => `${(+t.slice(0, 2) % 12) || 12}:${t.slice(3, 5)} ${+t.slice(0, 2) < 12 ? 'AM' : 'PM'}`;
const box = el('div', '');
box.className = 'card'; box.hidden = true; box.setAttribute('role', 'alert');
box.style.cssText = 'border:2px solid var(--bad,#a11d24);border-left-width:10px;color:var(--bad,#a11d24)';

async function check() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
  const { data, error } = await supabase.from('dtr').select('am_in,pm_in,profiles(full_name,student_id,major)').eq('day', today);
  if (error) {
    box.replaceChildren(el('strong', `Late check failed: ${error.message}`));
    box.hidden = false; return;
  }
  const late = data.flatMap(r => LIMITS.filter(([slot, limit]) => r[slot] > limit).map(([slot, limit, part]) => {
    const [h, m] = r[slot].split(':').map(Number);
    const minutes = h * 60 + m - Number(limit.slice(0, 2)) * 60;
    return `${r.profiles.full_name} (${r.profiles.student_id}, ${r.profiles.major}): ${part} time in ${hm(r[slot])}, ${minutes} min late`;
  }));
  box.replaceChildren(el('h2', `⚠️ Late today: ${late.length}`), ...late.map(line => el('p', line)));
  box.hidden = !late.length;
}

if ((await getProfile())?.role === 'instructor') {
  document.querySelector('main').prepend(box);
  check(); setInterval(check, 30000);
}
