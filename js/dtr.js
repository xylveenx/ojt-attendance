// Civil Service Form No. 48, shared by the records page and the OJT book.
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const hm = t => t ? `${(+t.slice(0, 2) % 12) || 12}:${t.slice(3, 5)}` : '';
const min = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const short = (i, o, from, to) => i && o ? Math.max(0, min(i) - from) + Math.max(0, to - min(o)) : 240;

if (typeof document !== 'undefined') document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'css/dtr.css' }));

export function dtrForm(month, rows, name, today) {
  const [y, n] = month.split('-').map(Number);
  let total = 0, body = '';
  for (let d = 1; d <= 31; d++) {
    const r = rows.find(x => x.day === `${month}-${String(d).padStart(2, '0')}`) || {};
    let u = 0;
    if (r.day && r.day < today && new Date(y, n - 1, d).getDay()) u = short(r.am_in, r.am_out, 480, 720) + short(r.pm_in, r.pm_out, 780, 1020);
    total += u;
    const cells = [hm(r.am_in), hm(r.am_out), '', hm(r.pm_in), hm(r.pm_out), '', u ? Math.floor(u / 60) : '', u ? u % 60 : ''];
    body += `<tr><th>${d}</th>${cells.map((v, i) => `<td${i === 2 || i === 5 ? ' class="gap"' : ''}>${v}</td>`).join('')}</tr>`;
  }
  const monthText = new Date(y, n - 1).toLocaleString('en-PH', { month: 'long' });
  return `<div class="f48"><i class="no">Civil Service Form No. 48</i>
<h3>DAILY TIME RECORD</h3>
<div class="name">${esc(name)}</div><p class="c"><b><i>(Name)</i></b></p>
<p><i>For the month of</i> <u class="w">${monthText}</u>, <u>${y}</u></p>
<div class="hours"><i>Official hours of arrival<br>&emsp;&emsp;&emsp;and departure</i><i>Regular Days <u>8–12, 1–5</u><br>Saturdays <u>&nbsp;</u></i></div>
<table><colgroup><col class="day"><col><col><col class="g"><col><col><col class="g"><col><col></colgroup>
<thead><tr><th rowspan="2">Days</th><th colspan="2">A. M.</th><th class="gap" rowspan="2"></th><th colspan="2">P. M.</th><th class="gap" rowspan="2"></th><th colspan="2">UNDER<br>TIME</th></tr>
<tr class="sub"><th>ARRIVAL</th><th>DEPAR-<br>TURE</th><th>ARRIVAL</th><th>DEPAR-<br>TURE</th><th>Hours</th><th>Minutes</th></tr></thead>
<tbody>${body}</tbody></table>
<div class="total"><b>TOTAL</b><span>${total ? `${Math.floor(total / 60)} hr ${total % 60} min` : ''}</span></div>
<p class="cert"><i>I CERTIFY on my honor that the above is a true and correct report of the hours of work performed, record of which was made daily at the time of arrival and departure from office.</i></p>
<div class="sign thick"></div><div class="sign"></div>
<p class="r"><b><i>In-Charge</i></b></p><p class="c">(See Instructions on back)</p></div>`;
}
