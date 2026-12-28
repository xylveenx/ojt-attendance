import { $, guard, getProfile, MAJORS } from './auth.js';
import { enrollFace, enrollPasskey } from './biometrics.js';

function show(p) {
  $('name').textContent = p.full_name;
  $('sid').textContent = p.student_id;
  $('major').textContent = `${MAJORS[p.major]} (${p.major})`;
  $('faceState').textContent = p.has_face ? 'Enrolled' : 'Not enrolled';
  $('keyState').textContent = p.has_passkey ? 'Enrolled' : 'Not enrolled';
  $('faceBtn').textContent = p.has_face ? 'Re-enroll face' : 'Enroll face';
  $('keyBtn').textContent = p.has_passkey ? 'Add passkey on this device' : 'Enroll fingerprint / passkey';
}
const me = await getProfile();
if (me?.role === 'student') {
  show(me);
  for (const [id, enroll] of [['faceBtn', enrollFace], ['keyBtn', enrollPasskey]])
    $(id).onclick = e => guard(e.currentTarget, async () => {
      $('bioMsg').textContent = '';
      if (!$('consent').checked) { $('bioMsg').textContent = 'Tick the consent box first.'; return; }
      await enroll(); show(await getProfile()); $('bioMsg').textContent = 'Saved.';
    });
}
