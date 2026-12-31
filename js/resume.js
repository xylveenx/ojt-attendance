// Resume and application letter tab (records.html#resume). Entries stay on this device.
import { supabase } from './supabase-client.js';
import { getProfile } from './auth.js';

// The resume print layout applies only while this tab is open, so DTR printing is unchanged
const printCss = document.getElementById('cvPrintCss');
const printMode = () => { printCss.media = location.hash === '#resume' ? 'print' : 'not all'; };
addEventListener('hashchange', printMode); printMode();

async function start() {
const me = await getProfile().catch(() => null);
if (me?.role !== 'student') return;
const { data } = await supabase.auth.getUser();
const COURSE = { 'BIT-ET': 'Bachelor of Industrial Technology Major in Electrical Technology', 'BIT-CT': 'Bachelor of Industrial Technology Major in Computer Technology' };
const fields = [['name', 'Full name', me.full_name], ['title', 'Title under your name', 'OJT Trainee'], ['email', 'Email', data.user?.email], ['phone', 'Phone number'], ['address', 'Home address'],
  ['course', 'Course', COURSE[me.major]], ['objective', 'Career objective', 'To apply what I have learned in class and gain hands-on experience through on-the-job training.', 3],
  ['skills', 'Skills (one per line)', '', 4], ['education', 'Education (one school per line)', 'Cebu Technological University, San Fernando - Extension Campus', 3],
  ['experience', 'Experience, projects or seminars (optional)', '', 4], ['languages', 'Languages (one per line)', 'English\nFilipino\nCebuano', 3],
  ['reference', 'Reference: name, position, contact (ask their permission first)', '', 3], ['company', 'Company you are applying to'], ['manager', 'Name of the person receiving the letter'],
  ['companyAddress', 'Company address'], ['hours', 'Required OJT hours', '1800']];
const $ = id => document.getElementById(`cv${id}`);
const key = `resume:${me.id}`;
let saved = {};
try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch { /* start empty */ }
for (const [id, label, start = '', rows] of fields) {
  const wrap = document.createElement('label'), box = document.createElement(rows ? 'textarea' : 'input');
  box.id = `cv${id}`; if (rows) box.rows = rows; box.value = saved[id] ?? start ?? '';
  wrap.append(label, box); $('Form').append(wrap);
}
const pic = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
const picLabel = Object.assign(document.createElement('label'), { textContent: 'Resume photo (optional)' });
picLabel.append(pic); $('Form').append(picLabel);
let photo = '';
try { photo = localStorage.getItem(`${key}:photo`) || ''; } catch { /* none */ }
pic.onchange = async e => {
  e.stopPropagation();
  if (!pic.files[0]) return;
  try {
    const img = await createImageBitmap(pic.files[0]), side = Math.min(img.width, img.height);
    const c = Object.assign(document.createElement('canvas'), { width: 360, height: 360 });
    c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 360, 360);
    photo = c.toDataURL('image/jpeg', .85); draw();
    localStorage.setItem(`${key}:photo`, photo);
  } catch (err) { console.error(err); }
};
const v = id => $(id).value.trim();
const put = (to, tag, text) => text && to.append(Object.assign(document.createElement(tag), { textContent: text }));
const section = (to, title, text) => { if (text) { put(to, 'h2', title); put(to, 'p', text); } };

function draw() {
  const r = $('Resume'), l = $('Letter'); r.replaceChildren(); l.replaceChildren();
  const box = (to, tag, cls) => to.appendChild(Object.assign(document.createElement(tag), { className: cls || '' }));
  const lines = id => v(id).split('\n').map(x => x.trim()).filter(Boolean);
  const list = (to, title, items) => { if (!items.length) return; put(to, 'h2', title); const ul = box(to, 'ul'); items.forEach(x => put(ul, 'li', x)); };

  const top = box(r, 'div', 'top');
  if (photo) Object.assign(box(top, 'img'), { src: photo, alt: 'Photo' });
  const who = box(top, 'div'); put(who, 'h1', v('name')); put(who, 'p', v('title'));
  const cols = box(r, 'div', 'cols'), side = box(cols, 'div', 'side'), body = box(cols, 'div', 'body');
  section(side, 'Contact', [v('phone'), v('email'), v('address')].filter(Boolean).join('\n'));
  list(side, 'Skills', lines('skills')); list(side, 'Languages', lines('languages'));
  section(side, 'Reference', v('reference'));
  section(body, 'Profile', v('objective')); section(body, 'Experience and projects', v('experience'));
  section(body, 'Education', [v('course'), v('education')].filter(Boolean).join('\n'));

  const add = (text, cls) => text && l.append(Object.assign(document.createElement('p'), { textContent: text, className: cls || '' }));
  add([v('name'), v('address'), v('phone'), v('email')].filter(Boolean).join('\n'), 'tight');
  add(new Date().toLocaleDateString('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'long' }), 'tight');
  add([v('manager'), v('company'), v('companyAddress')].filter(Boolean).join('\n'), 'tight');
  add(`Dear ${v('manager') || 'Sir or Madam'}:`);
  add(`I am ${v('name')}, a student of ${v('course') || 'Cebu Technological University'} at Cebu Technological University, San Fernando - Extension Campus. I would like to apply as an on-the-job trainee at ${v('company') || 'your company'}${v('hours') ? ` to complete my required ${v('hours')} training hours` : ''}.`, 'just');
  const skills = lines('skills').join(', ');
  add(`${skills ? `My skills include: ${skills}. ` : ''}I am willing to learn, to follow your company rules and to work well with your team.`, 'just');
  add('My resume is attached. I hope to discuss my application with you at your most convenient time. Thank you for your consideration.', 'just');
  add('Respectfully yours,');
  add(v('name'), 'sign');
}
$('Form').oninput = () => { draw(); try { localStorage.setItem(key, JSON.stringify(Object.fromEntries(fields.map(([id]) => [id, v(id)])))); } catch { /* not saved */ } };
$('Form').onsubmit = e => e.preventDefault();
$('Print').onclick = () => print();
$('Clear').onclick = () => { if (confirm('Clear your saved entries?')) { try { localStorage.removeItem(key); localStorage.removeItem(`${key}:photo`); } catch {} location.reload(); } };
draw();
}
start().catch(console.error);
