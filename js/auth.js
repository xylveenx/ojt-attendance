import { supabase } from './supabase-client.js';

export const $ = id => document.getElementById(id);
export const MAJORS = {
  'BIT-ET': 'Bachelor of Industrial Technology Major in Electrical Technology',
  'BIT-CT': 'Bachelor of Industrial Technology Major in Computer Technology'
};
export const home = role => ({ instructor: 'instructor.html', supervisor: 'supervisor.html' })[role] || 'student.html';

export function say(text, ok = false) {
  const el = $('msg');
  if (el) { el.textContent = text; el.className = ok ? 'ok' : 'err'; }
}
function friendly(e) {
  const m = e?.message || '';
  if (/invalid login/i.test(m)) return 'Wrong email, Student ID or password.';
  if (/already registered/i.test(m)) return 'That email already has an account. Log in instead.';
  if (/rate limit|too many/i.test(m)) return 'Too many tries. Wait a minute and try again.';
  if (/failed to fetch|network/i.test(m)) return 'Cannot reach the server. Check your connection.';
  if (e?.name === 'NotAllowedError' || /not allowed|cancel|abort/i.test(m)) return 'Cancelled or permission denied. Try again.';
  if (e?.friendly) return m;
  console.error(e);
  return 'Something went wrong. Try again.';
}
export const fail = message => Object.assign(new Error(message), { friendly: true });
export async function guard(button, task) {
  button.disabled = true; say('');
  try { await task(); } catch (e) { say(friendly(e)); }
  button.disabled = false;
}

let refreshed = false;
export async function getProfile(fresh = false) {
  const { data: { session } } = await supabase.auth.getSession();
  const saved = JSON.parse(localStorage.getItem('profile') || 'null');
  if (!session) return navigator.onLine ? null : saved;
  // Same account as last time: answer at once and check the server in the background
  if (!fresh && saved?.id === session.user.id) {
    if (!refreshed) { refreshed = true; getProfile(true).catch(() => {}); }
    return saved;
  }
  const { data, error } = await supabase.from('profiles')
    .select('id,student_id,full_name,email,role,major,has_face,has_passkey')
    .eq('id', session.user.id).single();
  if (error) {
    if (saved?.id === session.user.id) return saved;
    throw error;
  }
  localStorage.setItem('profile', JSON.stringify(data));
  return data;
}
export async function goHome() {
  const p = await getProfile();
  if (!p) throw fail('Please log in.');
  sessionStorage.setItem('unlocked', '1'); // just logged in, do not lock right away
  location.replace(home(p.role));
}
export async function requireRole(role) {
  const p = await getProfile().catch(() => null);
  if (!p) { location.replace('login.html'); return null; }
  if (p.role !== role) { location.replace(home(p.role)); return null; }
  document.body.hidden = false;
  return p;
}
export async function loginWithPassword(identifier, password) {
  let email = identifier.trim();
  if (!email.includes('@')) {
    const { data, error } = await supabase.rpc('login_email', { p_student_id: email, p_password: password });
    if (error) throw error;
    if (!data) throw fail('Wrong Student ID or password. After 5 tries, wait 10 minutes or use your email.');
    email = data;
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}
export async function logout() {
  await supabase.auth.signOut({ scope: 'local' });
  localStorage.removeItem('profile');
  Object.keys(localStorage).filter(k => k.startsWith('c:')).forEach(k => localStorage.removeItem(k)); // saved records
  location.replace('login.html');
}
