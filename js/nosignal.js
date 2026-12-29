// Full-screen "No internet connection" notice. "Continue offline" keeps offline features usable.
const box = document.createElement('dialog');
box.setAttribute('aria-labelledby', 'nsTitle');
box.innerHTML = `<svg viewBox="0 0 160 150" width="150" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
<ellipse cx="80" cy="140" rx="45" ry="5" fill="#8884" stroke="none"/><rect x="50" y="30" width="60" height="100" rx="12"/><path d="M70 40h20"/>
<path d="M65 68l8 5M95 68l-8 5M68 100q12-12 24 0"/><circle cx="69" cy="80" r="2"/><circle cx="91" cy="80" r="2"/>
<path d="M50 90q-20 5-24-18M110 90q22-2 18-30M66 130v8M94 130v8"/><path d="M128 24q0-10 9-10t9 9q0 6-9 10v6M137 49v1" stroke="#c7821a"/></svg>
<h2 id="nsTitle">No internet connection</h2>
<p>Please check your Wi-Fi or mobile data, then try again.</p>
<p class="ns-note" role="status"></p>
<button type="button">Try again</button><button type="button">Continue offline</button>`;
document.head.insertAdjacentHTML('beforeend', `<style>dialog.nosignal{text-align:center;font-family:Inter,system-ui,sans-serif;background:#fff;color:#231917;border:0;border-radius:14px;padding:24px;width:min(92vw,400px)}
dialog.nosignal button{display:block;width:100%;min-height:46px;margin-top:8px;font:600 1rem Inter,system-ui,sans-serif;border:1px solid #6b1422;border-radius:8px;background:#6b1422;color:#fff;cursor:pointer}
dialog.nosignal button:last-child{background:#fff;color:#6b1422}dialog.nosignal::backdrop{background:#f0f4f8f2}</style>`);
box.className = 'nosignal';
document.body.append(box);
const [retry, skip] = box.querySelectorAll('button');
const show = () => { box.querySelector('.ns-note').textContent = ''; if (!box.open) box.showModal(); };
retry.onclick = () => navigator.onLine ? location.reload() : (box.querySelector('.ns-note').textContent = 'Still no connection.');
skip.onclick = () => box.close();
addEventListener('offline', show);
addEventListener('online', () => box.close());
if (!navigator.onLine) show();
