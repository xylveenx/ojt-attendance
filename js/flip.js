// Page-turn animation for the Highlights and the compiled book
const style = document.createElement('style');
style.textContent = `#book,#highlights{position:relative;perspective:3200px}
#book .pg.flip,.spread{animation:none}
.leaf,.still{position:absolute;pointer-events:none;z-index:5}
.leaf{transform-style:preserve-3d}
.face{position:absolute;inset:0;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:0 10px 30px #0006}
.face.back{transform:rotateY(180deg)}
.face::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#0005,#fff2 18%,transparent 45%,#0002)}
.face>*,.still>*{margin:0!important}
.leaf{will-change:transform}
#book.folio{padding-block:14px}
@media print{#book.folio{padding:0!important}}
@media screen{#book .pg.solo-right{margin-left:816px}#book .pg.solo-left{margin-right:816px}}
@media print{.leaf,.still{display:none!important}}`;
document.head.append(style);

const host = id => document.getElementById(id);
function visible(box) {
  if (box.id === 'book') return [...box.querySelectorAll(':scope > .pg.on')];
  const spread = box.querySelector('.spread');
  if (!spread) return [];
  const [a, b] = spread.children;
  return a.offsetTop === b.offsetTop ? [a, b] : [spread]; // stacked on phones: turn as one page
}
function snapshot(box) {
  const origin = box.getBoundingClientRect();
  return visible(box).map(node => {
    const r = node.getBoundingClientRect(), copy = node.cloneNode(true);
    copy.classList.remove('flip');
    if (box.id !== 'book') Object.assign(copy.style, { width: `${r.width}px`, height: `${r.height}px`, animation: 'none' });
    return { copy, text: node.textContent, x: r.left - origin.left - box.clientLeft, y: r.top - origin.top - box.clientTop, w: r.width, h: r.height };
  });
}
function block(cls, page, ...kids) {
  const div = document.createElement('div');
  div.className = cls;
  if (page) Object.assign(div.style, { left: `${page.x}px`, top: `${page.y}px`, width: `${page.w}px`, height: `${page.h}px` });
  div.append(...kids);
  return div;
}
const face = (cls, page) => block(`face ${cls}`, null, page.copy);

// One sheet swings over the centre fold. Each copy is drawn at full size and scaled, so it cannot resize mid-turn.
function sheets(box) {
  const origin = box.getBoundingClientRect();
  return visible(box).map(node => {
    const r = node.getBoundingClientRect(), copy = node.cloneNode(true);
    copy.classList.remove('flip');
    Object.assign(copy.style, { display: 'block', position: 'absolute', left: '0', top: '0', zoom: '1', transformOrigin: '0 0', transform: `scale(${r.width / 816})` });
    return { copy, node, x: r.left - origin.left - box.clientLeft + box.scrollLeft, y: r.top - origin.top - box.clientTop + box.scrollTop, w: r.width, h: r.height };
  });
}
function turnBook(box, direction) {
  box.querySelectorAll('.leaf,.still').forEach(n => n.remove());
  box.querySelectorAll('.pg').forEach(n => n.style.visibility = '');
  const before = sheets(box);
  requestAnimationFrame(() => {
    const after = sheets(box), next = direction > 0;
    if (!before.length || !after.length || before[0].node === after[0].node) return;
    const pick = (list, right) => list.length === 2 ? list[right ? 1 : 0] : list[0];
    const front = pick(before, next), back = pick(after, !next);
    const leaf = block('leaf', front, face('', front), face('back', { copy: back.copy }));
    leaf.style.transformOrigin = next ? 'left center' : 'right center';
    // a single page hinges on its own edge; a spread hinges on the fold
    if (before.length === 1 && after.length === 1) leaf.style.transformOrigin = 'left center';
    const stay = before.length === 2 ? before[next ? 0 : 1] : null;
    const still = stay && block('still', stay, stay.copy);
    const hidden = !stay && before.length === 1 && after.length === 2 ? after[next ? 0 : 1].node : null;
    if (hidden) hidden.style.visibility = 'hidden';
    if (still) box.append(still);
    box.append(leaf);
    const done = () => { leaf.remove(); still?.remove(); if (hidden) hidden.style.visibility = ''; };
    const single = before.length === 1 && after.length === 1;
    const frames = single
      ? [{ transform: 'rotateY(0deg)', opacity: 1 }, { transform: 'rotateY(-120deg)', opacity: 0 }]
      : [{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${next ? -180 : 180}deg)` }];
    leaf.animate(frames, { duration: 900, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).finished.then(done, done);
  });
}

function turn(box, direction) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (box.id === 'book') return turnBook(box, direction);
  box.querySelectorAll('.leaf,.still').forEach(n => n.remove());
  visible(box).forEach(n => n.style.visibility = '');
  const before = snapshot(box);
  // runs after the pages change but before the browser draws them, so nothing flashes
  requestAnimationFrame(() => {
    const nodes = visible(box), after = snapshot(box);
    if (!before.length || !after.length || before.map(p => p.text).join() === after.map(p => p.text).join()) return;
    const next = direction > 0, mid = box.clientWidth / 2;
    const side = (list, right) => list.findIndex(p => (p.x + p.w / 2 >= mid) === right);
    const twoSided = before.length === 2 || after.length === 2 || box.querySelector(':scope > .solo-right, :scope > .solo-left');
    let leaf, frames, still, hidden;
    if (twoSided) {
      // one sheet hinged on the center fold: old page on the front, new page on the back
      const front = before[side(before, next)], back = after[side(after, !next)];
      if (!front || !back) return;
      leaf = block('leaf', front, face('', front), face('back', back));
      leaf.style.transformOrigin = next ? 'left center' : 'right center';
      const stay = before[side(before, !next)];
      if (stay) still = block('still', stay, stay.copy);
      else hidden = nodes[side(after, !next)];
      frames = [{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${next ? -180 : 180}deg)` }];
    } else {
      const page = next ? before[0] : after[0];
      leaf = block('leaf', page, face('', page));
      leaf.style.transformOrigin = 'left center';
      if (!next) still = block('still', before[0], before[0].copy);
      const closed = { transform: 'rotateY(0deg)', opacity: 1 }, open = { transform: 'rotateY(-110deg)', opacity: 0 };
      frames = next ? [closed, open] : [open, closed];
    }
    if (hidden) hidden.style.visibility = 'hidden';
    if (still) box.append(still);
    box.append(leaf);
    const done = () => { leaf.remove(); still?.remove(); if (hidden) hidden.style.visibility = ''; };
    leaf.animate(frames, { duration: 1000, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).finished.then(done, done);
  });
}

document.addEventListener('click', e => {
  const button = e.target.closest('#folioBar button, #highlights .turns button');
  const direction = button?.textContent.includes('Next') ? 1 : button?.textContent.includes('Previous') ? -1 : 0;
  if (direction) turn(host(button.closest('#folioBar') ? 'book' : 'highlights'), direction);
}, true);
document.addEventListener('keydown', e => {
  const direction = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (direction && host('folioBar') && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) turn(host('book'), direction);
}, true);
