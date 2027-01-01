// Login <-> register: a crimson wave sweeps over the page, then settles where the picture is on the next one
(() => {
  const KEY = 'ojt-wave';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const NS = 'http://www.w3.org/2000/svg';
  let busy = false;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const skip = e => e.viewTransition?.skipTransition(); // no page-turn on top of the wave

  function overlay() {
    const svg = document.createElementNS(NS, 'svg');
    svg.id = 'wave';
    svg.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:50;display:block';
    svg.innerHTML = '<defs><linearGradient id="wg" x2="1" y2="1"><stop stop-color="#c81e3a"/><stop offset="1" stop-color="#3b0816"/></linearGradient></defs><path fill="url(#wg)"/>';
    document.body.append(svg);
    return svg;
  }
  // l and r are the left and right edges in pixels, a is how wavy they are
  function draw(svg, l, r, a) {
    const h = innerHeight;
    svg.lastChild.setAttribute('d', `M${l} 0H${r}C${r + a} ${h * .3} ${r - a} ${h * .7} ${r} ${h}H${l}C${l - a} ${h * .7} ${l + a} ${h * .3} ${l} 0Z`);
  }
  const full = () => [-180, innerWidth + 180];
  function run(svg, from, to, done) {
    const start = performance.now();
    (function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / 700)), k = ease(t);
      draw(svg, from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, Math.sin(Math.PI * t) * 150);
      if (t < 1) requestAnimationFrame(step); else done();
    })(start);
  }
  const panel = () => {
    const box = document.querySelector('main>.hero')?.getBoundingClientRect();
    return box ? [box.left, box.right] : [0, 0];
  };

  window.addEventListener('click', e => {
    const a = e.target.closest('a[href="login.html"],a[href="register.html"]');
    if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (busy) return;
    busy = true;
    addEventListener('pageswap', skip, { once: true });
    const svg = overlay(), from = panel();
    draw(svg, ...from, 0);
    run(svg, from, full(), () => {
      try { sessionStorage.setItem(KEY, '1'); } catch {}
      location.href = a.href;
    });
  }, true);
  window.addEventListener('pageshow', e => { if (e.persisted) { document.getElementById('wave')?.remove(); busy = false; } });

  let arriving = false;
  try { arriving = sessionStorage.getItem(KEY) === '1'; sessionStorage.removeItem(KEY); } catch {}
  if (!arriving) return;
  addEventListener('pagereveal', skip, { once: true });
  const svg = overlay();
  draw(svg, ...full(), 0);
  document.addEventListener('DOMContentLoaded', () => run(svg, full(), panel(), () => {
    svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' }).onfinish = () => svg.remove();
  }), { once: true });
})();
