// One table style for interns, supervisors and coordinators. On phones each row becomes a small block.
document.head.append(Object.assign(document.createElement('style'), { textContent: `
.tbl-wrap{overflow-x:auto;border:1px solid var(--color-border);border-radius:12px}
table.tbl{width:100%;border-collapse:collapse;font-size:.925rem;font-variant-numeric:tabular-nums}
table.tbl th,table.tbl td{position:static;padding:12px 14px;text-align:left;vertical-align:middle;white-space:normal;border-bottom:1px solid var(--color-border)}
table.tbl th{background:var(--color-surface-alt);color:var(--color-text-muted);font-size:.8125rem;font-weight:600}
table.tbl tbody tr:last-child td{border-bottom:0}
table.tbl tbody tr:hover{background:var(--color-surface-alt)}
table.tbl button{min-height:36px;margin:2px 4px 2px 0;padding:6px 14px;font-size:.875rem}
table.tbl td>div:has(>button){min-width:170px}
table.tbl select{min-width:180px;margin:0}
table.tbl summary{cursor:pointer;color:var(--link);font-weight:600}
table.tbl .photo img{width:100%;max-width:140px;border-radius:8px}
table.tbl small{display:block;color:var(--color-text-muted)}
.pill{display:inline-block;padding:3px 10px;border:1px solid currentColor;border-radius:99px;font-size:.8125rem;font-weight:600;white-space:nowrap}
.pill.good{color:#3fbf7f}.pill.bad{color:#f4616f}.pill.wait{color:#d99420}.pill.none{color:var(--color-text-muted)}
#rosters{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
@media(max-width:700px){
.tbl-wrap{border:0;overflow:visible}
table.tbl,table.tbl tbody,table.tbl tr,table.tbl td{display:block;width:100%}
table.tbl thead{display:none}
table.tbl tr{margin-bottom:10px;border:1px solid var(--color-border);border-radius:12px}
table.tbl td{display:flex;justify-content:space-between;align-items:center;gap:12px;text-align:right;padding:9px 12px;overflow-wrap:anywhere}
table.tbl td::before{content:attr(data-label);color:var(--color-text-muted);font-size:.8125rem;text-align:left}
}` }));

const el = (tag, props) => Object.assign(document.createElement(tag), props);
export const pill = (text, tone) => el('span', { className: `pill ${tone}`, textContent: text });

// rows: one array of cells per row; a cell is text, a node, or a list of nodes
export function table(columns, rows) {
  const wrap = el('div', { className: 'tbl-wrap' }), t = el('table', { className: 'tbl' });
  const head = t.createTHead().insertRow();
  columns.forEach(c => head.append(el('th', { scope: 'col', textContent: c })));
  const body = t.createTBody();
  for (const cells of rows) {
    const tr = body.insertRow();
    cells.forEach((cell, i) => {
      const td = tr.insertCell(), inner = el('div');
      td.dataset.label = columns[i];
      inner.append(...[cell].flat());
      td.append(inner);
    });
  }
  wrap.append(t);
  return wrap;
}
