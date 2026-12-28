// New students wait here until a coordinator approves them (the database enforces it too)
import { supabase } from './supabase-client.js';
import { getProfile, logout } from './auth.js';

const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text ?? '', ...props });

function holdingScreen() {
  const cover = el('div');
  cover.style.cssText = 'position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:16px;background:linear-gradient(160deg,#7d1a2c,#3b0a13)';
  const card = el('div', '', { className: 'card' });
  card.style.cssText = 'max-width:420px;text-align:center';
  const note = el('p', '', { role: 'status' });
  const check = el('button', 'Check again', { type: 'button', className: 'ojt-btn ojt-btn-primary full' });
  const out = el('button', 'Log out', { type: 'button', className: 'ojt-btn ojt-btn-outline full', onclick: logout });
  card.append(el('h2', '⏳ Waiting for approval'), el('p', 'Your account was created. Your coordinator needs to approve it before you can continue.'), check, out, note);
  cover.append(card); document.body.append(cover);
  const ask = async () => {
    const { data } = await supabase.rpc('is_approved');
    if (data === true) location.reload();
    else note.textContent = 'Not approved yet.';
  };
  check.onclick = ask;
  setInterval(ask, 20000);
}

async function pendingList() {
  const card = el('div', '', { className: 'card' });
  card.style.border = '2px solid #c7821a';
  document.querySelector('main').prepend(card);
  async function load() {
    const { data, error } = await supabase.rpc('pending_students');
    if (error) return card.replaceChildren(el('p', `Could not load approvals: ${error.message}`));
    card.hidden = !data.length;
    card.replaceChildren(el('h2', `📝 Waiting for approval: ${data.length}`), ...data.map(s => {
      const row = el('div');
      row.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:10px 0;border-top:1px solid #8884';
      if (s.avatar) row.append(el('img', '', { src: s.avatar, alt: 'Student photo', width: 56, height: 56, style: 'border-radius:50%;object-fit:cover' }));
      const info = el('div', '', { style: 'flex:1;min-width:180px' });
      info.append(el('strong', s.full_name), el('div', `${s.student_id} · ${s.major}`), el('div', s.email));
      row.append(info);
      for (const [label, approve] of [['Approve', true], ['Reject', false]]) {
        const b = el('button', label, { type: 'button', className: `ojt-btn ${approve ? 'ojt-btn-primary' : 'ojt-btn-outline'}` });
        b.onclick = async () => {
          if (!approve && !confirm(`Reject and delete the account of ${s.full_name}?`)) return;
          b.disabled = true;
          const { error } = await supabase.rpc('decide_student', { p_id: s.id, p_approve: approve });
          if (error) alert(error.message);
          load();
        };
        row.append(b);
      }
      return row;
    }));
  }
  load(); setInterval(load, 20000);
}

getProfile().then(async me => {
  if (me?.role === 'student') {
    const { data } = await supabase.rpc('is_approved');
    if (data === false) holdingScreen(); // no answer (offline): the database still refuses pending students
  } else if (me && /instructor|admin/.test(location.pathname)) pendingList();
}).catch(console.error);
