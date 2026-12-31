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
