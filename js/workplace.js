// Workplace location: the centre of the interns' time-in circle
import { supabase } from './supabase-client.js';

async function store(lat, lng, accuracy) {
  const { error } = await supabase.rpc('set_workplace', { p_lat: lat, p_lng: lng, p_accuracy: accuracy });
  if (error) throw new Error(error.message);
}

export function saveWorkplace() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('This browser cannot get a location.'));
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try { await store(coords.latitude, coords.longitude, coords.accuracy); resolve(coords); }
      catch (e) { reject(e); }
    }, () => reject(new Error('Location is blocked or unavailable. Allow it, then try again.')), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  });
}

export async function workplaceCard(before) {
  const el = (tag, text = '', className = '') => Object.assign(document.createElement(tag), { textContent: text, className });
  const card = el('div', '', 'card'), status = el('p'), note = el('p');
  const button = el('button', 'Set workplace to where I am now', 'ojt-btn ojt-btn-primary');
  note.setAttribute('role', 'status');
  card.append(el('h2', '📍 My workplace'), status,
    el('p', 'Press this only while you are at the company. Your interns must be near this spot to time in and out.'), button, note);
  const where = el('p'), link = el('a', 'Open in Google Maps'), map = el('iframe');
  link.target = '_blank'; link.rel = 'noopener';
  map.title = 'Map of my workplace'; map.loading = 'lazy';
  map.style.cssText = 'width:100%;height:220px;border:0;border-radius:12px';
  const label = el('label', 'Or type the exact coordinates (latitude, longitude)'), input = el('input', '', 'ojt-input');
  input.placeholder = 'Example: 10.162345, 123.705678';
  input.style.width = '100%';
  label.append(input);
  const typed = el('button', 'Save these coordinates', 'ojt-btn ojt-btn-outline');
  typed.style.marginTop = '8px';
  const next = el('button', 'Continue to dashboard →', 'ojt-btn ojt-btn-outline');
  const dashboard = document.getElementById('home');
  const view = () => {
    const setup = location.hash === '#workplace';
    card.hidden = !setup; dashboard.hidden = setup;
    if (location.hash === '#attendance') document.getElementById('title').scrollIntoView();
  };
  next.hidden = true; next.style.marginTop = '8px';
  status.after(where, map, link);
  const rangeBox = el('div'), rangeLabel = el('label', 'Time-in range in meters (20 to 1000)'), range = el('input', '', 'ojt-input');
  const saveRange = el('button', 'Save range', 'ojt-btn ojt-btn-outline');
  range.type = 'number'; range.min = 20; range.max = 1000; range.style.width = '100%';
  saveRange.type = 'button'; rangeBox.hidden = true;
  rangeLabel.append(range); const rangeNote = el('p'); rangeNote.setAttribute('role', 'status'); rangeBox.append(rangeLabel, saveRange, rangeNote); link.after(rangeBox);
  saveRange.onclick = async () => {
    const meters = Number(range.value);
    if (!Number.isInteger(meters) || meters < 20 || meters > 1000) { rangeNote.textContent = 'Type a whole number from 20 to 1000.'; return; }
    saveRange.disabled = true;
    const { error } = await supabase.rpc('set_radius', { p_radius: meters });
    rangeNote.textContent = error ? error.message : `Range saved. Interns must be within ${meters} m.`;
    saveRange.disabled = false;
  };
  card.append(el('p', 'Tip: in Google Maps, right-click the company building and click the numbers to copy them.'), label, typed, el('br'), next);
  // Search by name (OpenStreetMap). Runs only on a press, as the free service requires.
  const findLabel = el('label', 'Or search for your company or address in Cebu'), find = el('input', '', 'ojt-input');
  const go = el('button', 'Search', 'ojt-btn ojt-btn-outline alt'), found = el('div');
  find.type = 'search'; find.placeholder = 'Example: Carcar City Hall'; find.style.width = '100%';
  go.type = 'button'; findLabel.append(find); button.after(findLabel, go, found);
  async function search() {
    const q = find.value.trim();
    if (!q || go.disabled) return;
    go.disabled = true; found.replaceChildren(el('p', 'Searching…'));
    try {
      const reply = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q, format: 'jsonv2', countrycodes: 'ph', viewbox: '123.25,11.40,124.60,9.40', bounded: 1, limit: 10 })}`);
      if (!reply.ok) throw new Error();
      // The box around Cebu also touches its neighbours, so leave those out
      const places = (await reply.json()).filter(p => !/\b(Bohol|Negros|Leyte)\b/.test(p.display_name));
      found.replaceChildren(...(places.length ? places.map(p => {
        const pick = el('button', p.display_name, 'ojt-btn ojt-btn-outline alt');
        pick.type = 'button'; pick.style.cssText = 'display:block;width:100%;margin-top:8px;text-align:left';
        pick.onclick = async () => {
          if (!confirm(`Set this as the workplace?\n\n${p.display_name}`)) return;
          pick.disabled = true;
          try { await store(Number(p.lat), Number(p.lon), 0); found.replaceChildren(); note.textContent = 'Workplace saved. Check the pin on the map.'; await show(); }
          catch (e) { note.textContent = e.message; pick.disabled = false; }
        };
        return pick;
      }) : [el('p', 'Nothing found in Cebu. Try the street or town, or type the coordinates below.')]), el('small', 'Search data © OpenStreetMap contributors'));
    } catch { found.replaceChildren(el('p', 'Search is not available. Check your internet and try again.')); }
    go.disabled = false;
  }
  go.onclick = search;
  find.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); search(); } };
  next.onclick = () => { location.hash = ''; };
  addEventListener('hashchange', view);
  before.before(card);
  view();
  async function show() {
    const { data, error } = await supabase.rpc('my_workplace');
    status.textContent = error ? `Could not check: ${error.message}`
      : data.length ? `✓ Saved on ${new Date(data[0].updated_at).toLocaleDateString('en-PH', { dateStyle: 'medium' })}` : '⚠ Not set yet';
    const spot = !error && data[0]?.lat != null ? data[0] : null;
    where.hidden = link.hidden = map.hidden = rangeBox.hidden = !spot;
    if (spot) {
      const { lat, lng } = spot, d = 0.002;
      range.value = spot.radius_m ?? '';
      where.textContent = `Coordinates: ${lat.toFixed(6)}, ${lng.toFixed(6)}`;
      link.href = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
      map.src = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d},${lat - d},${lng + d},${lat + d}&layer=mapnik&marker=${lat},${lng}`;
    }
    next.hidden = !error && !data.length; // never trap the supervisor if the check fails
    return !error && data.length > 0;
  }
  button.onclick = async () => {
    if (!confirm('Use your current location as the workplace?')) return;
    button.disabled = true; note.textContent = 'Getting your location…';
    try { const c = await saveWorkplace(); note.textContent = `Workplace saved, accurate to about ${Math.round(c.accuracy)} m. Check the pin on the map.`; await show(); }
    catch (e) { note.textContent = e.message; }
    button.disabled = false;
  };
  typed.onclick = async () => {
    const m = input.value.trim().match(/^\(?\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)?$/);
    const lat = Number(m?.[1]), lng = Number(m?.[2]);
    if (!m || Math.abs(lat) > 90 || Math.abs(lng) > 180) { note.textContent = 'Type latitude, then a comma, then longitude.'; return; }
    if (!confirm(`Save ${lat}, ${lng} as the workplace?`)) return;
    typed.disabled = true;
    try { await store(lat, lng, 0); input.value = ''; note.textContent = 'Workplace saved. Check the pin on the map.'; await show(); }
    catch (e) { note.textContent = e.message; }
    typed.disabled = false;
  };
  if (!(await show()) && !location.hash) location.hash = 'workplace'; // first visit: set it up
}
