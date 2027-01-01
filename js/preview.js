// Turns the compiled book into letter-size pages with an open-book preview. Printing uses the same pages.
let pages = [], at = 0, single = false, bar, zoomed = false;
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || '', textContent: text || '' });

export async function layout(book, titles) {
  const sections = [...book.querySelectorAll(':scope > section')];
  await Promise.all([...book.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
  book.replaceChildren(); book.classList.add('folio', 'measuring'); pages = [];
  const starts = {};
  let body;
  const newPage = cls => {
    const page = el('div', `pg ${cls || ''}`); body = el('div', 'body');
    page.append(body); book.append(page); pages.push(page);
  };
  const over = () => body.scrollHeight > body.clientHeight + 1;

  function place(node) {
    body.append(node);
    if (!over()) return;
    if (body.children.length > 1) {
      node.remove();
      // keep a heading together with what follows it
      const last = body.lastElementChild, head = last?.tagName === 'H2' && body.children.length === 1 ? last : null;
      if (!head) newPage();
      body.append(node);
      if (!over()) return;
    }
    if (node.matches('table, .photos')) return split(node);
    const text = node.matches('p') ? node : node.querySelector(':scope > p');
    if (text && !node.matches('.dtr')) return splitText(node, text);
    node.style.zoom = Math.max(0.5, (body.clientHeight - node.offsetTop - 4) / node.offsetHeight);
  }
  function split(node) {
    const table = node.matches('table');
    const items = table ? [...node.rows].slice(1) : [...node.children], head = table ? node.rows[0] : null;
    const shell = () => { const c = node.cloneNode(false); if (head) c.createTBody().append(head.cloneNode(true)); return c; };
    let box = shell(); node.replaceWith(box);
    for (const item of items) {
      const host = table ? box.tBodies[0] : box;
      host.append(item);
      if (over() && host.children.length > 1) { item.remove(); newPage(); box = shell(); body.append(box); (table ? box.tBodies[0] : box).append(item); }
    }
  }
  function splitText(node, text) {
    let words = text.textContent.split(/(\s+)/);
    while (words.length) {
      let low = 1, high = words.length;
      while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        text.textContent = words.slice(0, mid).join('');
        if (over()) high = mid - 1; else low = mid;
      }
      text.textContent = words.slice(0, low).join('');
      words = words.slice(low);
      if (words.length) { newPage(); node = el(node.tagName, node.className); text = node.tagName === 'P' ? node : node.appendChild(el('p')); body.append(node); }
    }
  }

  for (const section of sections) {
    newPage(section.className);
    const name = section.querySelector(':scope > h2')?.textContent || (section.querySelector('.dtr') ? 'Daily Time Records' : '');
    if (name && !(name in starts)) starts[name] = pages.length - 1;
    for (const child of [...section.children]) place(child);
  }
  pages.forEach((page, i) => { if (i) page.append(el('span', 'num', String(i))); });

  const toc = pages[1].querySelectorAll('p');
  titles.forEach((t, i) => {
    if (!toc[i]) return;
    toc[i].className = 'toc'; toc[i].replaceChildren(el('span', '', `${i + 1}. ${t}`), el('i'), el('span', '', String(starts[t] ?? '')));
  });
  book.classList.remove('measuring');
  controls(book, titles.filter(t => t in starts).map(t => [t, starts[t]]));
  at = 0; single = innerWidth < 800; show(book);
  book.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function controls(book, chapters) {
  bar?.remove(); bar = el('div'); bar.id = 'folioBar';
  const button = (label, task) => { const b = el('button', '', label); b.type = 'button'; b.onclick = task; return b; };
  const jump = el('select'); jump.setAttribute('aria-label', 'Contents');
  jump.append(new Option('☰ Contents', ''), new Option('Cover', 0), ...chapters.map(([t, i]) => new Option(t, i)));
  jump.onchange = () => { if (jump.value !== '') { at = +jump.value; show(book); jump.value = ''; } };
  const turn = dir => {
    const step = single ? 1 : 2;
    at = Math.max(0, Math.min(pages.length - 1, at + dir * (!single && (at === 0 || (at === 1 && dir < 0)) ? 1 : step)));
    show(book);
  };
  const where = el('span'); where.id = 'where';
  const full = on => { document.body.classList.toggle('reading', on); expand.textContent = on ? '✕ Close full view' : '⛶ Full view'; fit(book); };
  const expand = button('⛶ Full view', () => full(!document.body.classList.contains('reading')));
  document.body.classList.remove('reading');
  addEventListener('keydown', e => { if (e.key === 'Escape' && expand.isConnected) full(false); });
  bar.append(expand, jump, button('← Previous', () => turn(-1)), where, button('Next →', () => turn(1)),
    button('Single page', () => { single = !single; show(book); }),
    button('🔍 Zoom in', function () { zoomed = !zoomed; this.textContent = zoomed ? '🔍 Fit page' : '🔍 Zoom in'; fit(book); }));
  zoomed = false;
  book.after(bar);
  onkeydown = e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'ArrowRight') turn(1); };
  onresize = () => { if (innerWidth < 800 && !single) { single = true; show(book); } else fit(book); };
}
function show(book) {
  if (!single && at > 0 && at % 2 === 0) at -= 1; // spreads are 1-2, 3-4, …
  const open = !single && at > 0;
  pages.forEach((p, i) => {
    p.classList.toggle('on', i === at || (open && i === at + 1));
    p.classList.toggle('left', open && i === at);
    p.classList.toggle('right', open && i === at + 1);
    // a lone page keeps its side of the book, so every page stays the same size
    p.classList.toggle('solo-right', !single && i === at && at === 0);
    p.classList.toggle('solo-left', !single && i === at && at > 0 && !pages[at + 1]);
  });
  document.getElementById('where').textContent = at === 0 ? 'Cover' : `Page ${at}${open && pages[at + 1] ? `–${at + 1}` : ''} of ${pages.length - 1}`;
  fit(book);
}
function fit(book) {
  // fit the whole page on screen; "Zoom in" shows it large, with scrollbars
  const room = Math.min(book.clientWidth, innerWidth) - 32;
  const whole = Math.min(1.25, room / (single ? 816 : 1632), Math.max(360, innerHeight - 120) / 1056);
  book.style.setProperty('--z', zoomed ? Math.min(1, Math.max(whole * 1.8, 0.85)) : whole);
}

document.head.append(el('style', '', `
.ojt-app,.ojt-app main,#book,#highlights{min-width:0;max-width:100%}
@media(min-width:1000px){.ojt-app:has(.ojt-nav){grid-template-columns:250px minmax(0,1fr)}}
@media screen{#book.folio{overflow:auto;justify-content:safe center;max-height:calc(100svh - 90px);scrollbar-width:auto}
#book.folio::-webkit-scrollbar{width:14px;height:14px}#book.folio::-webkit-scrollbar-thumb{background:#f3efe2aa;border-radius:9px}}
@media screen{body.reading{overflow:hidden}
body.reading #book.folio{position:fixed!important;inset:0 0 76px;z-index:200;max-height:none;margin:0;border-radius:0;align-items:safe center;background:#0b0710ee}
body.reading #folioBar{position:fixed;inset:auto 0 0;height:76px;z-index:201;flex-wrap:nowrap;overflow-x:auto;justify-content:safe center;border-radius:0;background:#0b0710!important}}
@media(max-width:600px){#folioBar{padding:8px}#folioBar select,#folioBar #where{width:100%;text-align:center}#folioBar button{flex:1 1 30%}}`));
