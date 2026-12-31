import { supabase } from './supabase-client.js';
import { $, say, getProfile } from './auth.js';
import { next, when } from './reminders.js';

const el = (tag, text = '', className = '') => Object.assign(document.createElement(tag), { textContent: text, className });
const me = await getProfile();
if (!me) location.replace('login.html');
const boss = me?.role === 'instructor';
if (boss) $('formTitle').textContent = 'Set a schedule for everyone';

const state = () => $('allow').textContent = !window.Notification ? 'On iPhone, add this app to the Home Screen first'
  : Notification.permission === 'granted' ? '🔔 Notifications are on' : Notification.permission === 'denied' ? 'Notifications are blocked in your browser settings' : '🔔 Turn on notifications';
state();
$('allow').onclick = async () => { await window.Notification?.requestPermission(); state(); };

async function load() {
  const { data, error } = await supabase.from('schedules').select('*');
  if (error) return say(`Could not load: ${error.message}`);
  const rows = data.map(s => ({ ...s, at: next(s) })).filter(s => s.at).sort((a, b) => a.at - b.at);
  $('list').replaceChildren(...rows.map(s => {
    const card = el('div', '', 'card');
    card.append(el('strong', s.title), el('p', `${when(s.at)}${s.place ? ` · ${s.place}` : ''}`),
      el('small', `${s.shared ? 'From coordinator' : 'My reminder'} · ${{ once: 'One time', weekly: 'Every week', monthly: 'Every month' }[s.repeat]}`));
    if (s.owner === me.id) {
      const del = el('button', 'Delete', 'alt');
      del.type = 'button'; del.style.marginLeft = '10px';
      del.onclick = async () => {
        if (!confirm(`Delete “${s.title}”?`)) return;
        const { error } = await supabase.from('schedules').delete().eq('id', s.id);
        if (error) say(error.message); else load();
      };
      card.append(del);
    }
    return card;
  }));
  if (!rows.length) $('list').replaceChildren(el('p', 'No upcoming schedules.', 'card'));
}

$('form').onsubmit = async e => {
  e.preventDefault();
  const row = { title: $('what').value.trim(), starts: `${$('at').value}:00+08:00`, repeat: $('repeat').value, place: $('where').value.trim(), shared: boss };
  e.submitter.disabled = true;
  const { error } = await supabase.from('schedules').insert(row);
  e.submitter.disabled = false;
  if (error) return say(`Not saved: ${error.message}`);
  let message = 'Saved.';
  if (boss) { // also send it to the students' bell
    const sent = await supabase.from('notices').insert({ student: null, title: row.title, body: row.repeat === 'once' ? '' : `Repeats ${row.repeat}`, place: row.place, when_at: row.starts });
    message = sent.error ? `Saved, but the notification was not sent: ${sent.error.message}` : 'Saved and students notified.';
  }
  e.target.reset(); say(message, true); load();
};
load();
