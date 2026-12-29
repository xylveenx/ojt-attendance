// Shows each student's profile photo beside their ID on the coordinator roster
import { supabase } from './supabase-client.js';

const rosters = document.getElementById('rosters');
let photos = new Map();
function paint() {
  for (const cell of rosters.querySelectorAll('tbody tr td:first-child')) {
    const src = photos.get(cell.textContent);
    if (!src || cell.querySelector('img')) continue;
    const img = Object.assign(document.createElement('img'), { src, alt: 'Student photo', width: 44, height: 44 });
    img.style.cssText = 'border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:8px;max-width:none';
    cell.prepend(img);
  }
}
async function load() {
  const { data, error } = await supabase.from('profile_extras').select('avatar,profiles(student_id)').not('avatar', 'is', null);
  if (error) return console.error(error);
  photos = new Map(data.map(x => [x.profiles.student_id, x.avatar]));
  paint();
}
// Reload photos whenever the roster redraws
for (const body of rosters.querySelectorAll('tbody')) new MutationObserver(load).observe(body, { childList: true });
load();
