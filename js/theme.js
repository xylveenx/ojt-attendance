// Light / dark button for login and register. Uses the same saved choice as the rest of the app.
(() => {
  const L = ':root[data-theme=light]', D = ':root[data-theme=dark]';
  const colors = (root, list) => `${root} label{--lc:${list[0]};color:var(--lc)}` +
    [2, 3, 4, 5, 6].map((n, i) => `${root} label:nth-of-type(6n+${n % 6}){--lc:${list[i + 1]}}`).join('');
  const css = `
:root main{padding-top:calc(64px + env(safe-area-inset-top))}
#themeBtn{position:fixed;top:calc(12px + env(safe-area-inset-top));right:14px;z-index:50;width:auto;min-height:40px;margin:0;padding:6px 14px;border:1px solid #c7821a;border-radius:99px;background:#fff;color:#231917;font:600 .9rem Inter,system-ui,sans-serif;cursor:pointer}
${L} body{background:#f7f8fa;color:#1f2430;color-scheme:light}
${L} header{background:linear-gradient(#741727,#5c101d);color:#fff8ef}
${L} main>.card,${L} .panel>.card{background:#fff;border:1px solid #e1e4ea;border-top:6px solid #6b1422;color:#1f2430}
${L} input:not([type=checkbox],[type=radio]),${L} select{background:#fff;color:#1f2430;border:1px solid #c9ced8}
${L} #tabs{background:#f0f2f5}${L} #tabs button{color:#6b1422}${L} #tabs button[aria-pressed=true]{color:#fff}
${L} .panel>:not(.card):is(a,button),${L} .panel>.card>a{background:#fff;color:#8a1c2c;border-color:#8a1c2c}
${L} a[href="login.html"][style]{background:#fff!important}
${L} a{color:#8a1c2c}${L} .panel h2{color:#6b1422}
${L} .err{color:#a11d24}${L} .ok,${L} #strength li.met{color:#1f6b3a}
${L} label.choice:has([name=major]){border-color:#c9ced8}
${L} #eye,${L} #eye2,${L} #strength ul{color:#5d6574}${L} #strength .bar{background:#e1e4ea}
${L} dialog{background:#fff;color:#1f2430}${L} .panel #msg{background:#f0f2f5}
${colors(L, ['#8a1c2c', '#8a5a00', '#9f1d35', '#9a5b00', '#7a4a12', '#6b1422'])}
${L} label.choice{color:#1f2430}
${D} body{background:#0d0e12;color:#f3f4f6;color-scheme:dark}
${D} header{background:#15171e}
${D} main>.card,${D} .panel>.card{background:#15171ef2;border:1px solid #ffffff14;border-top:6px solid #c81e3a;color:#f3f4f6}
${D} input:not([type=checkbox],[type=radio]),${D} select{background:#1c1f28;color:#f3f4f6;border:1px solid #ffffff24}
${D} #tabs{background:#1c1f28}${D} #tabs button{color:#fda4af}${D} #tabs button[aria-pressed=true]{background:#c81e3a;color:#fff}
${D} a:not(.register),${D} .panel h2{color:#fda4af}
${D} a.register{background:#2a2116;color:#ffd58a}${D} button.alt{background:#1c1f28;color:#fda4af}
${D} .err{color:#ffa9a9}${D} .ok{color:#8fd3a4}
${D} .or{color:#a7adba}${D} #faq{background:#15171e;color:#f3f4f6}${D} #faq details{background:#1c1f28;border-color:#ffffff24}${D} #faq h2{color:#fda4af}
${colors(D, ['#f09aa6', '#f0be6b', '#fda4af', '#f0be6b', '#e8b56a', '#f6d08a'])}
${D} label.choice{color:#f3f4f6}`;
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }));

  const root = document.documentElement, button = Object.assign(document.createElement('button'), { id: 'themeBtn', type: 'button' });
  const set = t => { root.dataset.theme = t; button.textContent = t === 'dark' ? '☀️ Light mode' : '🌙 Dark mode'; };
  let saved; try { saved = localStorage.getItem('theme'); } catch {}
  set(saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  button.onclick = () => { const t = root.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('theme', t); } catch {} set(t); };
  addEventListener('DOMContentLoaded', () => document.body.append(button));
})();
