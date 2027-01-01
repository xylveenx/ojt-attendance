import { $, guard, getProfile, MAJORS } from './auth.js';
import { enrollFace, enrollPasskey } from './biometrics.js';

function show(p) {
  $('name').textContent = p.full_name;
  $('sid').textContent = p.student_id;
  $('major').textContent = `${MAJORS[p.major]} (${p.major})`;
  $('faceState').textContent = p.has_face ? 'Enrolled' : 'Not enrolled';
  $('keyState').textContent = p.has_passkey ? 'Enrolled' : 'Not enrolled';
  $('faceState').dataset.on = p.has_face ? 1 : 0;
  $('keyState').dataset.on = p.has_passkey ? 1 : 0;
  $('faceBtn').textContent = p.has_face ? 'Re-enroll face' : 'Enroll face';
  $('keyBtn').textContent = p.has_passkey ? 'Add passkey on this device' : 'Enroll fingerprint / passkey';
}
// Lets the user switch the fingerprint lock off on this device
const off = Object.assign(document.createElement('button'), { type: 'button', className: 'full alt', textContent: 'Turn off fingerprint on this device' });
off.onclick = () => { localStorage.removeItem('fp'); off.hidden = true; $('bioMsg').textContent = 'Fingerprint is off on this device.'; };
const showOff = p => { off.hidden = localStorage.getItem('fp') !== p.id; };
const me = await getProfile();
if (me?.role === 'student') {
  $('keyBtn').after(off); showOff(me);
  show(me);
  for (const [id, enroll] of [['faceBtn', enrollFace], ['keyBtn', enrollPasskey]])
    $(id).onclick = e => guard(e.currentTarget, async () => {
      $('bioMsg').textContent = '';
      if (!$('consent').checked) { $('bioMsg').textContent = 'Tick the consent box first.'; return; }
      await enroll(); const now = await getProfile(true); show(now); showOff(now); $('bioMsg').textContent = 'Saved.';
    });
}
