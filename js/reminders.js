// Phone-style notifications and schedule reminders (work while the app is open or in the background)
import { supabase } from './supabase-client.js';

export async function notify(title, body, tag) {
  if (window.Notification?.permission !== 'granted') return;
  const reg = await navigator.serviceWorker?.ready;
  reg?.showNotification(title, { body, tag, icon: 'images/app-192.png', data: 'schedule.html' });
}

// Next date of a schedule, counted in Philippine time (UTC+8)
export function next(s, now = Date.now()) {
  const shift = 8 * 3600e3, first = new Date(+new Date(s.starts) + shift);
  for (let i = 0; i < 600; i++) {
    const d = new Date(first);
    if (s.repeat === 'weekly') d.setUTCDate(first.getUTCDate() + 7 * i);
    if (s.repeat === 'monthly') {
      d.setUTCDate(1); d.setUTCMonth(first.getUTCMonth() + i);
      d.setUTCDate(Math.min(first.getUTCDate(), new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
    }
    const at = +d - shift;
    if (at >= now) return new Date(at);
    if (s.repeat === 'once') return null;
  }
  return null;
}
export const when = d => d.toLocaleString('en-PH', { timeZone: 'Asia/Manila', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

async function check() {
  const { data } = await supabase.from('schedules').select('*');
  for (const s of data || []) {
    const at = next(s);
    if (!at) continue;
    const left = at - Date.now();
    for (const [limit, label] of [[3600e3, 'Within 1 hour'], [86400e3, 'Within 24 hours']]) {
      if (left > limit) continue;
      const key = `rem-${s.id}-${+at}-${limit}`;
      if (!localStorage.getItem(key) && window.Notification?.permission === 'granted') {
        localStorage.setItem(key, '1');
        notify(`${label}: ${s.title}`, [when(at), s.place].filter(Boolean).join(' · '), key);
      }
      break;
    }
  }
}
check(); setInterval(check, 60000);

// True only when opened as the installed app, not in a browser tab
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// Reminder times chosen on this device. An empty time means that reminder is off.
export function remindTimes() {
  const usual = { am_in: '07:50', am_out: '11:50', pm_in: '12:50', pm_out: '16:50' };
  try { return { ...usual, ...JSON.parse(localStorage.getItem('remind-times')) }; } catch { return usual; }
}

// Time in / time out reminder (Philippine time, Monday to Saturday)
async function clockReminder() {
  if (!installed() || window.Notification?.permission !== 'granted') return;
  const now = new Date(Date.now() + 8 * 3600e3), minutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  const slot = Object.entries(remindTimes()).find(([, t]) => {
    const at = t ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : NaN;
    return minutes >= at && minutes < at + 10;
  })?.[0];
  const day = now.toISOString().slice(0, 10), key = `clock-${day}-${slot}-${remindTimes()[slot]}`;
  if (!now.getUTCDay() || !slot || localStorage.getItem(key)) return;
  const user = (await supabase.auth.getSession()).data.session?.user.id;
  if (!user) return;
  const { data: me } = await supabase.from('profiles').select('role').eq('id', user).maybeSingle();
  if (me?.role !== 'student') return;
  const { data: row, error } = await supabase.from('dtr').select('*').eq('student', user).eq('day', day).maybeSingle();
  if (error) return;
  const out = slot.endsWith('out');
  if (out ? !row?.[slot.replace('out', 'in')] || row[slot] : row?.[slot]) return;
  localStorage.setItem(key, '1');
  notify(`Time ${out ? 'out' : 'in'} soon`, `Don't forget to time ${out ? 'out' : 'in'}.`, key);
}
clockReminder(); setInterval(clockReminder, 60000);
