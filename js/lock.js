// Fingerprint screen lock, like unlocking a phone. Only on devices where the user turned it on.
// The user is already signed in; this asks the device to confirm it is really them (works offline).
import { supabase } from './supabase-client.js';
import { logout } from './auth.js';

const AWAY = 60000; // ask again after 1 minute away
let box;

async function lock() {
  if (box) return;
  const { data: { session } } = await supabase.auth.getSession();
  if (box || !session || localStorage.getItem('fp') !== session.user.id) return;
  sessionStorage.removeItem('unlocked');
  box = document.createElement('dialog');
  box.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;padding:24px;background:#3d0a13;color:#fff;text-align:center';
  box.innerHTML = '<h2 style="margin-top:25vh">OJT Logbook is locked</h2><p role="status">Use your fingerprint or screen lock.</p><button type="button" class="full">Unlock</button><button type="button" class="full alt">Use password instead</button>';
  const [open, password] = box.querySelectorAll('button'), note = box.querySelector('p');
  box.addEventListener('cancel', e => e.preventDefault());
  box.addEventListener('close', () => { if (box) box.showModal(); });
  open.onclick = async () => {
    open.disabled = true;
    try {
      await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), userVerification: 'required' } });
      sessionStorage.setItem('unlocked', '1');
      const done = box; box = null; done.close(); done.remove();
    } catch { note.textContent = 'Not unlocked. Try again.'; open.disabled = false; }
  };
  password.onclick = () => { sessionStorage.removeItem('unlocked'); logout(); };
  document.body.append(box); box.showModal();
  open.click();
}

if (!sessionStorage.getItem('unlocked')) lock();
let left = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) left = Date.now();
  else if (left && Date.now() - left > AWAY) lock();
});
