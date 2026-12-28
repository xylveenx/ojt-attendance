// "Highlights": a two-page spread for each OJT figure. Appears after Prepare book.
import { supabase } from './supabase-client.js';
import { getProfile } from './auth.js';

const me = await getProfile().catch(() => null);
const host = document.getElementById('highlights'), ready = document.getElementById('printBook');
const el = (tag, cls, ...kids) => { const n = document.createElement(tag); n.className = cls || ''; n.append(...kids.map(k => k ?? '')); return n; };
const value = id => document.getElementById(id).value;
const min = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const worked = r => [[r.am_in, r.am_out], [r.pm_in, r.pm_out]].reduce((s, [i, o]) => s + (i && o ? (min(o) - min(i)) / 60 : 0), 0);
const month = m => new Date(`${m}-01T00:00`).toLocaleDateString('en-PH', { month: 'short', year: 'numeric' });
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
let slides = [], at = 0;

document.head.append(el('style', '', `
@import url('https://fonts.googleapis.com/css2?family=EB+Garamond:wght@600;700&family=IBM+Plex+Mono&family=Instrument+Serif&display=swap');
#highlights{margin-bottom:16px;padding:20px 16px;border-radius:14px;background:radial-gradient(circle at 25% 0,#1f4a3c,#12291f 70%)}
.spread{min-height:600px;grid-auto-rows:1fr;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));max-width:760px;margin:auto;box-shadow:0 30px 50px -20px #000c;border:3px solid #b9975b;border-radius:6px;overflow:hidden;animation:turn .4s ease-out}
@keyframes turn{from{opacity:.2;transform:translateX(14px)}}
.plate{padding:28px 24px;text-align:center;color:#f6e9d5;background:var(--plate);box-shadow:inset 0 0 0 8px var(--plate),inset 0 0 0 9px #f6e9d555,inset -24px 0 30px -18px #0009}
.tag{font:13px 'IBM Plex Mono',monospace;letter-spacing:.2em;text-transform:uppercase}
.big{font:400 clamp(56px,9vw,82px)/1.1 'Instrument Serif',serif;margin:6px 0}
.ticket{margin:26px auto;max-width:220px;padding:14px 16px 20px;background:#efe0bd;color:#2a1d10;font:12px 'IBM Plex Mono',monospace;transform:rotate(-2.5deg);box-shadow:0 8px 16px #0006;clip-path:polygon(0 0,100% 0,100% 96%,94% 100%,88% 96%,82% 100%,76% 96%,70% 100%,64% 96%,58% 100%,52% 96%,46% 100%,40% 96%,34% 100%,28% 96%,22% 100%,16% 96%,10% 100%,4% 96%,0 100%)}
.line{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px dashed #8a755055;text-align:left}
.dots{display:grid;grid-template-columns:74px 1fr 48px;gap:8px;align-items:center;margin-top:14px;font:12px 'IBM Plex Mono',monospace;text-align:left}
.track{position:relative;height:1px;background:#f6e9d566}.track i{position:absolute;top:-4px;width:9px;height:9px;margin-left:-4px;border-radius:50%;background:#ffd58a}
.cream{position:relative;padding:28px 26px;color:#14130f;background:linear-gradient(90deg,#ddd3bd,#f8f2e4 9%)}
.cream .tag{color:#b3260f;max-width:70%}
.ribbon{position:absolute;top:0;right:22px;width:34px;padding:14px 0 20px;text-align:center;color:#fff;font:13px 'IBM Plex Mono',monospace;background:#b3260f;clip-path:polygon(0 0,100% 0,100% 100%,50% 78%,0 100%)}
.cream h3{margin:18px 0 10px;font:700 clamp(23px,4vw,31px)/1.15 'EB Garamond',Georgia,serif}
.cream h3 em{font-style:normal;color:#b3260f;text-decoration:underline wavy 1px;text-underline-offset:6px}
.cream .line{border-bottom:1px solid #00000026;font-size:.95rem}
.turns{display:flex;justify-content:center;align-items:center;gap:12px;margin-top:14px;color:#f3efe2}
#highlights .turns button{min-height:44px;margin:0;padding:0 18px;border:0;border-radius:99px;background:#f3efe2;color:#12291f}
@media(prefers-reduced-motion:reduce){.spread{animation:none}}
@media print{#highlights{display:none!important}}`));

const lines = rows => rows.map(([a, b]) => el('div', 'line', el('span', '', a), el('span', '', String(b))));
function draw() {
  const s = slides[at];
  const headline = el('h3', '', s.before, el('em', '', s.figure), s.after);
  const chart = s.series.flatMap(([name, n]) => {
    const dot = el('i'); dot.style.left = `${Math.min(100, n / (Math.max(...s.series.map(x => x[1])) || 1) * 100)}%`;
    return [el('span', '', name), el('span', 'track', dot), el('span', '', String(+n.toFixed(1)))];
  });
  const plate = el('div', 'plate', el('div', 'tag', `— ${s.title} —`), el('div', 'big', s.big), el('div', '', s.caption),
    el('div', 'ticket', el('div', '', s.title.toUpperCase()), ...lines(s.ticket)), el('div', 'dots', ...chart));
  plate.style.setProperty('--plate', s.color);
  const cream = el('div', 'cream', el('div', 'ribbon', String(at + 1).padStart(2, '0')), el('div', 'tag', s.kicker),
    headline, el('p', '', s.detail), ...lines(s.rows.length ? s.rows : [['No records yet', '—']]));
  const turn = (label, step) => { const b = el('button', '', label); b.type = 'button'; b.onclick = () => { at = (at + step + slides.length) % slides.length; draw(); }; return b; };
  host.replaceChildren(el('div', 'spread', plate, cream), el('div', 'turns', turn('← Previous', -1), el('span', '', `${at + 1} of ${slides.length}`), turn('Next →', 1)));
}

async function load() {
  const id = me.role === 'student' ? me.id : value('student');
  const from = value('from') || '2000-01-01', to = value('to') || '2100-01-01';
  const get = (t, col, start = from) => supabase.from(t).select('*').eq('student', id).gte(col, start).lte(col, to).order(col);
  const results = await Promise.all([get('dtr', 'day'), get('entries', 'day'), get('evaluations', 'month', `${from.slice(0, 7)}-01`)]);
  const failed = results.find(r => r.error);
  if (failed) throw failed.error;
  const [dtr, entries, grades] = results.map(r => r.data);
  const months = [...new Set([...dtr, ...entries].map(r => r.day.slice(0, 7)))].sort().slice(-6);
  const by = (list, count) => months.map(m => [month(m), count(list.filter(x => x.day.startsWith(m)))]);
  const total = dtr.reduce((s, r) => s + worked(r), 0), left = Math.max(0, 1800 - total);
  const arrivals = dtr.flatMap(r => [r.am_in && r.am_in > '08:00:00', r.pm_in && r.pm_in > '13:00:00'].filter((_, i) => [r.am_in, r.pm_in][i]));
  const late = arrivals.filter(Boolean).length, onTime = arrivals.length ? Math.round((arrivals.length - late) / arrivals.length * 100) : 0;
  const journal = entries.filter(e => e.kind === 'journal'), weekly = entries.filter(e => e.kind === 'weekly');
  const average = grades.length ? (grades.reduce((s, g) => s + g.rating, 0) / grades.length).toFixed(1) : '—';
  const hoursBy = by(dtr, rows => rows.reduce((s, r) => s + worked(r), 0));
  slides = [
    { title: 'Hours', color: '#4f2745', big: total.toFixed(1), caption: 'hours rendered of 1,800', kicker: 'All records, by month',
      before: 'You have completed ', figure: `${total.toFixed(1)} hours`, after: `, leaving ${left.toFixed(1)} to go.`,
      detail: `That is ${(total / 18).toFixed(1)}% of the required 1,800 hours.`, ticket: [['Required', 1800], ['Rendered', total.toFixed(1)], ['Left', left.toFixed(1)]],
      series: hoursBy, rows: hoursBy.map(([m, n]) => [m, `${n.toFixed(2)} h`]) },
    { title: 'Attendance', color: '#1d3557', big: String(dtr.length), caption: 'days with a time record', kicker: 'Days present, by month',
      before: 'Your time record covers ', figure: plural(dtr.length, 'day'), after: '.', detail: 'A day counts once it has a time in.',
      ticket: [['Days', dtr.length], ['Average hours', dtr.length ? (total / dtr.length).toFixed(2) : 0]],
      series: by(dtr, r => r.length), rows: by(dtr, r => r.length) },
    { title: 'Punctuality', color: '#7a2e17', big: arrivals.length ? `${onTime}%` : '—', caption: 'of time ins were on time', kicker: 'Time ins after 8:00 AM or 1:00 PM',
      before: 'You were late ', figure: plural(late, 'time'), after: ` out of ${plural(arrivals.length, 'time in')}.`, detail: 'There is no grace period in this count.',
      ticket: [['Time ins', arrivals.length], ['Late', late], ['On time', arrivals.length - late]],
      series: by(dtr, rows => rows.filter(r => r.am_in > '08:00:00' || r.pm_in > '13:00:00').length), rows: [['On time', arrivals.length - late], ['Late', late]] },
    { title: 'Journal', color: '#1f4d3a', big: String(journal.length), caption: 'daily journal entries', kicker: 'Written records',
      before: 'You wrote ', figure: plural(journal.length, 'daily entry').replace('entrys', 'entries'), after: ` and ${plural(weekly.length, 'weekly report')}.`,
      detail: 'Full entries are printed in the compiled book below.', ticket: [['Daily', journal.length], ['Weekly', weekly.length]],
      series: by(journal, r => r.length), rows: journal.slice(-4).map(e => [e.day, e.body.slice(0, 34) + (e.body.length > 34 ? '…' : '')]) },
    { title: 'Rating', color: '#6b1422', big: average, caption: 'average rating out of 5', kicker: 'Monthly performance evaluation',
      before: 'Your average rating is ', figure: average, after: grades.length ? ' out of 5.' : ' until you are evaluated.',
      detail: 'Ratings are given by the coordinator.', ticket: [['Evaluations', grades.length], ['Average', average]],
      series: grades.slice(-6).map(g => [month(g.month.slice(0, 7)), g.rating]), rows: grades.map(g => [month(g.month.slice(0, 7)), `${g.rating} of 5`]) }
  ];
  at = 0; host.hidden = false; draw();
}

if (me) new MutationObserver(() => {
  if (ready.disabled) { host.hidden = true; return; }
  load().catch(e => { console.error(e); host.hidden = false; host.replaceChildren(el('p', 'turns', `Highlights could not load: ${e.message}`)); });
}).observe(ready, { attributes: true, attributeFilter: ['disabled'] });
