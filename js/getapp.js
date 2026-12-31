// "Get app" button: describes the app and adds it to the home screen
const el = (tag, text = '', props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });
let offer = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; });
addEventListener('appinstalled', () => { offer = null; });

document.head.append(el('style', `dialog.getapp{width:min(92vw,420px);padding:22px;border:1px solid #ffffff24;border-radius:18px;background:#15171e;color:#f3f4f6;text-align:center;font:16px/1.5 Inter,system-ui,sans-serif}
dialog.getapp::backdrop{background:#000a}dialog.getapp img{width:80px;height:80px}dialog.getapp h2{margin:8px 0;color:#fff}
dialog.getapp ul{text-align:left;padding-left:20px}
dialog.getapp :is(button,a){display:block;width:100%;box-sizing:border-box;min-height:48px;margin-top:10px;padding:12px;border:1px solid #c81e3a;border-radius:99px;background:#c81e3a;color:#fff;font:600 1rem Inter,system-ui,sans-serif;text-decoration:none;cursor:pointer}
dialog.getapp button.close{background:none;color:#fda4af}
@media(max-width:600px){.ojt-header .getapp-label{display:none}}`));

function open() {
  const box = el('dialog', '', { className: 'getapp' }), steps = el('p');
  const list = el('ul');
  list.append(...['Time in and time out with selfie and location', 'Daily journal, weekly reports and your DTR', 'Schedules, meetings and reminders'].map(t => el('li', t)));
  const add = el('button', '📲 Add to Home Screen', { type: 'button' });
  add.onclick = async () => {
    if (offer) { const ask = offer; offer = null; await ask.prompt(); return; }
    const apple = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
    steps.textContent = apple ? 'In Safari, tap the Share button, then “Add to Home Screen”.'
      : 'Open your browser menu (⋮), then tap “Add to Home screen” or “Install app”. If you already added it, look for OJT Logbook on your home screen.';
  };
  const close = el('button', 'Close', { type: 'button', className: 'close', onclick: () => box.close() });
  box.append(el('img', '', { src: 'images/app-192.png', alt: '' }), el('h2', 'OJT Logbook app'),
    el('p', 'The OJT attendance and logbook system of CTU San Fernando - Extension Campus, for BIT-ET and BIT-CT interns, supervisors and coordinators. It opens from your home screen like any app and needs internet.'),
    list, add, steps, close);
  // The download appears only after you upload the APK to your site with this name
  fetch('ojt-logbook.apk', { method: 'HEAD' }).then(r => {
    if (r.ok) add.after(el('a', '⬇ Download Android APK', { href: 'ojt-logbook.apk', download: '' }));
  }).catch(() => {});
  box.onclose = () => box.remove();
  document.body.append(box); box.showModal();
}

// Returns nothing when the site is already running as the installed app
export function getAppButton() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return null;
  const button = el('button', '⬇', { type: 'button', title: 'Get app', onclick: open });
  button.setAttribute('aria-label', 'Get app');
  button.append(el('span', ' Get app', { className: 'getapp-label' }));
  return button;
}
