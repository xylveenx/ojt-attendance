import './nosignal.js';
// Park and city background: Philippine season by month, sky from live weather (San Fernando, Cebu)
// Preview any look by adding ?sky=sunny|cloudy|rainy|night &season=summer|rainy|cool to the address
const q = new URLSearchParams(location.search);
const month = +new Intl.DateTimeFormat('en-US', { month: 'numeric', timeZone: 'Asia/Manila' }).format(new Date());
const hour = +new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Manila' }).format(new Date());
const season = q.get('season') || (month >= 3 && month <= 5 ? 'summer' : month >= 6 && month <= 11 ? 'rainy' : 'cool');
const leaves = {
  summer: ['#3f8f3a', '#5caa3f', '#e2542c'], // fire trees bloom in summer
  rainy: ['#1f6b43', '#2f8452', '#276f4a'],
  cool: ['#6f9a3c', '#c99a2e', '#d27a2c'] // amihan: a few golden leaves
}[season] || ['#3f8f3a', '#5caa3f', '#2f8452'];

const towers = Array.from({ length: 17 }, (_, i) => {
  const x = i * 72 - 10, h = 150 + (i * 83) % 210, y = 560 - h;
  const lights = Array.from({ length: Math.floor(h / 34) }, (_, r) =>
    `<path class="win" d="M${x + 10} ${y + 16 + r * 32}h46"/>`).join('');
  return `<rect class="b${i % 3}" x="${x}" y="${y}" width="66" height="${h}"/>${lights}`;
}).join('');
const tree = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-7 0L-4-70h8L7 0z" fill="#6b4a32"/><g fill="${leaves[c % 3]}"><circle cy="-105" r="48"/><circle cx="-36" cy="-78" r="34"/><circle cx="36" cy="-78" r="34"/></g></g>`;
const back = Array.from({ length: 16 }, (_, i) => tree(i * 80 + 20, 600, .75 + (i % 3) * .12, i)).join('');
const front = [[70, 760, 1.9, 0], [250, 690, 1.2, 1], [930, 700, 1.3, 2], [1130, 770, 2, 1], [440, 660, .9, 2]].map(t => tree(...t)).join('');
const cloud = (x, y, s) => `<g class="cloud" transform="translate(${x} ${y}) scale(${s})"><circle r="30"/><circle cx="35" cy="-14" r="40"/><circle cx="75" r="30"/><rect x="0" width="75" height="30"/></g>`;

document.head.insertAdjacentHTML('beforeend', `<style>
.park{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none;--top:#6fbdf0;--low:#dff2ff}
.park>svg{width:100%;height:100%;display:block}
.park .b0{fill:#8fa3bd}.park .b1{fill:#a9b7c9}.park .b2{fill:#7b8ea8}
.park .win{stroke:#eaf4ff;stroke-width:9;stroke-dasharray:8 11;fill:none}
.park .cloud{fill:#fff;opacity:.9}
.park[data-sky=cloudy]{--top:#8fa6b8;--low:#dbe3e8}
.park[data-sky=rainy]{--top:#566b7d;--low:#aab8c2}
.park[data-sky=night]{--top:#0b1736;--low:#35466e}
.park[data-sky=night] [class^=b]{fill:#1d2943}
.park[data-sky=night] .win{stroke:#ffd873}
.park[data-sky=night] .land{filter:brightness(.55)}
.park[data-sky=night] .cloud{opacity:.15}
.park[data-sky=rainy] .sun,.park[data-sky=cloudy] .sun{display:none}
.park[data-sky=rainy] .cloud{fill:#8595a3}
.park[data-sky=night] .sun{fill:#f4f1dc}
.park::after{content:'';position:absolute;inset:0;background:var(--color-bg,#faf6f0);opacity:.28}
:root[data-theme=dark] .park::after{opacity:.6}
.park .rain{position:absolute;inset:-120px 0 0;display:none;background:repeating-linear-gradient(105deg,transparent 0 23px,#d9ecff99 23px 24px,transparent 24px 41px);-webkit-mask:repeating-linear-gradient(#000 0 38px,transparent 38px 60px);mask:repeating-linear-gradient(#000 0 38px,transparent 38px 60px);animation:rain .45s linear infinite}
.park[data-sky=rainy] .rain{display:block}
.park i{position:absolute;top:-20px;width:12px;height:9px;border-radius:12px 0;background:#d8902e;animation:fall 11s linear infinite}
.ojt-app main{background:color-mix(in srgb,var(--color-bg) 85%,transparent);border-radius:12px}
@keyframes rain{to{transform:translateY(120px)}}
@keyframes fall{to{transform:translate(60px,105vh) rotate(540deg)}}
@media(prefers-reduced-motion:reduce){.park .rain{animation:none}.park i{display:none}}
@media print{.park{display:none}}
</style>`);
const falling = season === 'cool' ? Array.from({ length: 8 }, (_, i) => `<i style="left:${i * 13 + 3}%;animation-delay:-${i * 1.4}s"></i>`).join('') : '';
document.body.insertAdjacentHTML('beforeend', `<div class="park" aria-hidden="true"><svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMax slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop style="stop-color:var(--top)"/><stop offset=".7" style="stop-color:var(--low)"/></linearGradient></defs>
<rect width="1200" height="800" fill="url(#sky)"/><circle class="sun" cx="760" cy="130" r="${season === 'summer' ? 62 : 48}" fill="#ffd34d"/>
${cloud(160, 150, 1)}${cloud(520, 90, .8)}${cloud(930, 190, 1.2)}${towers}
<g class="land">${back}<path d="M0 590q300-35 600 0t600 0V800H0z" fill="${season === 'summer' ? '#9bb84a' : '#5e9e4b'}"/>
<path d="M560 590q90 70-60 210h220q-30-130-130-210z" fill="#e4d3b0"/>${front}
<path d="M760 700h110M760 720h110M772 720v28M858 720v28" stroke="#5a3a24" stroke-width="9" fill="none"/></g></svg><div class="rain"></div>${falling}</div>`);

const park = document.querySelector('.park');
const night = hour >= 18 || hour < 6;
// Until the weather answers (or when offline): rainy months look cloudy, the rest sunny
park.dataset.sky = q.get('sky') || (night ? 'night' : season === 'rainy' ? 'cloudy' : 'sunny');
if (!q.get('sky')) fetch('https://api.open-meteo.com/v1/forecast?latitude=10.16&longitude=123.71&current=weather_code,cloud_cover,is_day')
  .then(r => r.json()).then(({ current: c }) => {
    park.dataset.sky = c.weather_code >= 51 ? 'rainy' : !c.is_day ? 'night' : c.cloud_cover > 70 ? 'cloudy' : 'sunny';
  }).catch(() => {});
