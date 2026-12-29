// Save on the device first, then sync. Also keeps typed drafts and caches the app.
import { supabase } from './supabase-client.js';

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v)); // throws when storage is full
const queue = () => read('queue', []);
const uid = async () => (await supabase.auth.getSession()).data.session?.user.id || read('profile', {}).id;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn);

const bar = document.createElement('div');
bar.setAttribute('role', 'status');
bar.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:60;max-width:92vw;padding:8px 16px;border-radius:99px;font:600 14px Inter,system-ui,sans-serif;background:#fff3d6;color:#4a2b00;border:2px solid #c7821a';
function status(note) {
  const n = queue().length;
  bar.textContent = note || (!navigator.onLine ? `📴 Offline. ${n} waiting to sync.` : n ? `⏳ ${n} waiting to sync…` : '');
  bar.hidden = !bar.textContent; document.body.append(bar);
}

let busy = null;
export function flush() {
  return busy ||= (async () => {
    const results = {};
    const me = await uid();
    for (const item of queue().filter(x => x.user === me)) {
      if (!navigator.onLine) break;
      const request = item.type === 'clock' ? supabase.rpc('sync_clock', item.data)
        : supabase.from('entries').upsert(item.data, { onConflict: 'student,kind,day' });
      const { error } = await request.abortSignal(AbortSignal.timeout(45000));
      if (error && !/^(P0001|22|23)/.test(error.code || '')) break; // network or sign-in trouble: keep it
      write('queue', queue().filter(x => x.id !== item.id));
      results[item.id] = error?.message || '';
      if (error) alert(`A saved record was not accepted: ${error.message}`);
    }
    if (Object.keys(results).length) document.getElementById('month')?.dispatchEvent(new Event('change'));
    return results;
  })().finally(() => { busy = null; status(); });
}
export async function enqueue(type, data, key) {
  const id = type === 'clock' ? data.p_id : key;
  write('queue', [...queue().filter(x => x.id !== id), { id, type, data, user: await uid() }]);
  status();
  await busy; // let an earlier sync finish first
  const results = await flush();
  return id in results ? { sent: !results[id], error: results[id] } : { sent: false };
}

// Journal and weekly: keep the draft, queue on save
const draftKey = k => `draft-${read('profile', {}).id}-${k}-${document.getElementById(`${k}Day`)?.value}`;
document.addEventListener('input', e => {
  const k = e.target.id?.match(/^(journal|weekly)Body$/)?.[1];
  if (k) write(draftKey(k), e.target.value);
});
for (const k of ['journal', 'weekly']) {
  const list = document.getElementById(`${k}List`);
  const restore = () => { const d = read(draftKey(k)); if (d) document.getElementById(`${k}Body`).value = d; };
  if (list) { new MutationObserver(restore).observe(list, { childList: true }); document.getElementById(`${k}Day`)?.addEventListener('change', restore); }
}
document.addEventListener('submit', async e => {
  const k = e.target.id?.match(/^(journal|weekly)Form$/)?.[1];
  if (!k) return;
  e.preventDefault(); e.stopPropagation();
  const day = document.getElementById(`${k}Day`).value, body = document.getElementById(`${k}Body`).value.trim(), key = draftKey(k);
  const student = await uid();
  const result = await enqueue('entry', { student, kind: k, day, body }, `${student}-${k}-${day}`);
  if (!result.error) localStorage.removeItem(key);
  status(result.sent ? '✅ Saved and synced.' : result.error || '💾 Saved on this device. It will sync later.');
  setTimeout(status, 4000);
}, true);

addEventListener('online', flush); addEventListener('offline', () => status());
setInterval(() => queue().length && flush(), 30000);
status(); flush();
