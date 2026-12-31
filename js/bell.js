// Notification bell: coordinator notices and schedules
import { supabase } from './supabase-client.js';
import { getProfile } from './auth.js';
import { notify } from './reminders.js';

const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text ?? '', ...props });
const when = t => new Date(t).toLocaleString('en-PH', { timeZone: 'Asia/Manila', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

getProfile().then(async me => {
  const actions = document.querySelector('.ojt-header-actions');
  if (!me || !actions) return;
  const boss = me.role === 'instructor', key = `seen-${me.id}`;
  let notices = [], students = [], failed = '', tab = 'all', panel = null;
  const bell = el('button', '', { type: 'button', className: 'ojt-icon-btn' });
  const count = el('span', '', { hidden: true, className: 'fb-count' });
  bell.style.position = 'relative'; bell.setAttribute('aria-haspopup', 'true');
  bell.append(Object.assign(document.createElement('span'), { className: 'li li-bell' }), count); actions.prepend(bell);
  document.head.append(el('style', `
.fb-count{position:absolute;top:-6px;right:-6px;min-width:20px;padding:0 5px;border-radius:99px;background:#e41e3f;color:#fff;font-size:12px;line-height:20px}
.fb-panel{position:fixed;top:68px;right:10px;z-index:50;width:min(370px,calc(100vw - 20px));max-height:calc(100svh - 150px);overflow-y:auto;padding:10px 8px;background:var(--color-surface,#fff);color:var(--color-text,#1c1e21);border:1px solid var(--color-border,#ddd);border-radius:12px;box-shadow:0 12px 32px #0004;font-family:Inter,system-ui,sans-serif;animation:fbin .18s ease-out}
.fb-panel h2{margin:4px 8px 8px;font:700 24px Inter,system-ui,sans-serif}
.fb-bar{display:flex;gap:6px;padding:0 8px 8px}
.fb-bar button{min-height:36px;padding:0 14px;border:0;border-radius:99px;background:none;color:inherit;font:600 14px Inter,system-ui,sans-serif;cursor:pointer}
.fb-bar button[aria-pressed=true]{background:#1877f226;color:#1877f2}
.fb-bar .new{margin-left:auto;background:#1877f2;color:#fff}
.fb-item{display:flex;align-items:center;gap:12px;width:100%;padding:8px;border:0;border-radius:10px;background:none;color:inherit;text-align:left;font:15px/1.35 Inter,system-ui,sans-serif;cursor:pointer}
.fb-item:hover{background:var(--color-surface-alt,#f0f2f5)}
.fb-icon{flex:none;display:grid;place-items:center;width:52px;height:52px;border-radius:50%;background:linear-gradient(135deg,#8b1c30,#520e19);font-size:24px}
.fb-text{flex:1;min-width:0;overflow-wrap:anywhere}.fb-text small{display:block;margin-top:2px;color:var(--color-text-muted,#65676b)}
.fb-item.unread small{color:#1877f2;font-weight:700}
.fb-dot{flex:none;width:12px;height:12px;border-radius:50%;background:#1877f2}
.fb-big{animation:fbzoom .22s ease-out}.fb-big h2{font-size:1.6rem}.fb-big p{font-size:1.1rem;white-space:pre-wrap;overflow-wrap:anywhere}
@keyframes fbin{from{opacity:0;transform:translateY(-8px)}}
@keyframes fbzoom{from{opacity:0;transform:scale(.8)}}`));

  const readIds = () => new Set(JSON.parse(localStorage.getItem(key) || '[]'));
  const isUnread = n => !boss && !readIds().has(n.id);
  const ago = t => {
    const m = Math.max(0, Math.floor((Date.now() - new Date(t)) / 60000));
    return m < 1 ? 'Just now' : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`;
  };
  const icon = n => /hr|paper|document/i.test(`${n.title} ${n.place}`) ? '📄' : /school|campus|report/i.test(`${n.title} ${n.place}`) ? '🏫' : n.when_at ? '🗓️' : '📢';
  const toName = n => n.student ? students.find(s => s.id === n.student)?.full_name || 'You' : 'All students';

  function badge() {
    const n = notices.filter(isUnread).length;
    count.textContent = n; count.hidden = !n;
    bell.setAttribute('aria-label', `Notifications, ${n} unread`);
  }
  async function load() {
    const { data, error } = await supabase.from('notices').select('*').order('id', { ascending: false }).limit(30);
    failed = error ? `Could not load notices: ${error.message}` : '';
    if (!error) notices = data;
    badge(); draw();
  }
  function popup(...content) {
    const box = el('dialog', '', { className: 'fb-big' }), close = el('button', 'Close', { type: 'button' });
    close.onclick = () => box.remove(); box.oncancel = () => box.remove();
    box.onclick = e => { if (e.target === box) box.remove(); };
    box.append(...content, close); document.body.append(box); box.showModal();
    return box;
  }
  // The enlarged view of one notification
  function enlarge(n) {
    if (!boss) localStorage.setItem(key, JSON.stringify([...readIds().add(n.id)].slice(-100)));
    badge(); shut();
    const parts = [el('h2', `${icon(n)} ${n.title}`)];
    if (n.when_at) parts.push(el('p', `🗓️ ${when(n.when_at)}`));
    if (n.place) parts.push(el('p', `📍 ${n.place}`));
    if (n.body) parts.push(el('p', n.body));
    parts.push(el('small', `To: ${toName(n)} · Posted ${when(n.created_at)}`));
    let remove;
    if (boss) { remove = el('button', 'Delete', { type: 'button' }); parts.push(remove); }
    const box = popup(...parts);
    if (remove) remove.onclick = async () => {
      if (!confirm(`Delete “${n.title}”?`)) return;
      const { error } = await supabase.from('notices').delete().eq('id', n.id);
      if (error) return alert(error.message);
      box.remove(); await load();
    };
  }
  function compose() {
    shut();
    const form = el('form');
    form.innerHTML = `<label>Send to<select name="student"><option value="">All students</option></select></label>
      <label>Title<input name="title" maxlength="100" required placeholder="e.g. Settle your papers"></label>
      <label>Date and time<input type="datetime-local" name="at"></label>
      <label>Place<input name="place" maxlength="100" list="places" placeholder="e.g. HR Office"></label>
      <datalist id="places"><option value="School"><option value="HR Office"><option value="OJT Coordinator’s Office"></datalist>
      <label>Details<textarea name="body" rows="3" maxlength="1000"></textarea></label>
      <button>Send notification</button><p role="status"></p>`;
    students.forEach(s => form.student.append(new Option(`${s.full_name} (${s.student_id})`, s.id)));
    const box = popup(el('h2', '📢 New notification'), form);
    form.onsubmit = async e => {
      e.preventDefault();
      const send = form.querySelector('button'); send.disabled = true;
      const f = Object.fromEntries(new FormData(form));
      const { error } = await supabase.from('notices').insert({ student: f.student || null, title: f.title.trim(),
        body: f.body.trim(), place: f.place.trim(), when_at: f.at ? `${f.at}:00+08:00` : null });
      if (error) { form.querySelector('p').textContent = `Not sent: ${error.message}`; send.disabled = false; return; }
      box.remove(); await load();
    };
  }
  function draw() {
    if (!panel) return;
    const chip = (text, value) => {
      const b = el('button', text, { type: 'button' }); b.setAttribute('aria-pressed', tab === value);
      b.onclick = e => { e.stopPropagation(); tab = value; draw(); }; return b;
    };
    const bar = el('div', '', { className: 'fb-bar' });
    if (boss) bar.append(el('button', '+ New', { type: 'button', className: 'new', onclick: compose }));
    else bar.append(chip('All', 'all'), chip('Unread', 'unread'));
    const shown = notices.filter(n => tab === 'all' || isUnread(n));
    const rows = shown.map(n => {
      const row = el('button', '', { type: 'button', className: `fb-item${isUnread(n) ? ' unread' : ''}`, onclick: () => enlarge(n) });
      const text = el('span', '', { className: 'fb-text' });
      text.append(el('strong', n.title), el('span', n.place ? ` · ${n.place}` : ''), el('small', ago(n.created_at)));
      row.append(el('span', icon(n), { className: 'fb-icon' }), text);
      if (isUnread(n)) row.append(el('span', '', { className: 'fb-dot' }));
      return row;
    });
    panel.replaceChildren(el('h2', 'Notifications'), bar, ...(rows.length ? rows : [el('p', failed || 'No notifications yet.', { className: 'fb-bar' })]));
  }
  function shut() { panel?.remove(); panel = null; }
  bell.onclick = () => {
    if (panel) return shut();
    if (!boss && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    panel = el('div', '', { className: 'fb-panel' });
    document.body.append(panel); draw();
  };
  document.addEventListener('click', e => { if (panel && !panel.contains(e.target) && !bell.contains(e.target) && e.target.isConnected) shut(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });

  if (boss) students = (await supabase.from('profiles').select('id,full_name,student_id').eq('role', 'student').order('full_name')).data || [];
  await load();
  supabase.channel('notices').on('postgres_changes', { event: '*', schema: 'public', table: 'notices' }, async change => {
    await load();
    const n = change.new;
    if (!boss && change.eventType === 'INSERT' && window.Notification?.permission === 'granted') {
      notify(n.title, [n.place, n.when_at && when(n.when_at)].filter(Boolean).join(' · '), `notice-${n.id}`);
    }
  }).subscribe();
  setInterval(load, 60000);
}).catch(console.error);
