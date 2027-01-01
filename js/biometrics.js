import { supabase } from './supabase-client.js';
import { fail } from './auth.js';

// The match threshold is now set in the database (verify_face).
const CDN = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15';
// Models load from the CDN. To self-host, copy the package's /model files to ./models.
const MODELS = `${CDN}/model`;

export function passkeyProblem() {
  if (/FBAN|FBAV|Messenger|Instagram|Line\//i.test(navigator.userAgent))
    return 'Open this page in Chrome or Safari. In-app browsers cannot use passkeys.';
  if (!window.isSecureContext || !window.PublicKeyCredential)
    return 'Passkeys are not supported here. Use your password instead.';
  return '';
}
// Experimental API: if a method is renamed, see https://supabase.com/docs/guides/auth/passkeys
export async function signInPasskey() {
  if (passkeyProblem()) throw fail(passkeyProblem());
  const { error } = await supabase.auth.signInWithPasskey();
  if (error) throw error;
}
export async function enrollPasskey() {
  if (passkeyProblem()) throw fail(passkeyProblem());
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) throw fail('Log in with a confirmed account first.');
  const { error } = await supabase.auth.registerPasskey();
  if (error && !/previously.?registered|already registered/i.test(`${error.code} ${error.message}`)) throw error;
  await saveOwn({ has_passkey: true });
  localStorage.setItem('fp', user.id); // turns on fingerprint lock and login on this device
}
export async function enrollFace() {
  const descriptor = await captureDescriptor();
  await saveOwn({ face_descriptor: descriptor });
}
async function saveOwn(values) {
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from('profiles').update(values).eq('id', user.id).select('id').single();
  if (error) throw error;
}

export async function verifyFace(studentId) {
  const live = await captureDescriptor();
  const { data, error } = await supabase.rpc('verify_face', { p_student_id: studentId, p_descriptor: live });
  if (error) throw error;
  if (!data?.[0]) throw fail('Face not verified. Check your ID and lighting. After 5 tries, wait 10 minutes.');
  return data[0];
}
// PRODUCTION HOOK: send a live capture to an Edge Function that matches and checks
// liveness server-side, then returns a real session. A client-side match cannot
// create a session, so Phase 1 only reuses a valid one belonging to this student.
export async function sessionForVerifiedFace(record) {
  const { data: { user } } = await supabase.auth.getUser();
  return user?.email?.toLowerCase() === record.email.toLowerCase();
}

let api;
async function loadFaceApi() {
  if (api) return api;
  const lib = await import(`${CDN}/dist/face-api.esm.js`);
  await Promise.all([lib.nets.tinyFaceDetector, lib.nets.faceLandmark68Net, lib.nets.faceRecognitionNet]
    .map(net => net.loadFromUri(MODELS)));
  return (api = lib);
}
async function captureDescriptor() {
  if (!navigator.mediaDevices?.getUserMedia) throw fail('Camera is not available. Use HTTPS in Chrome or Safari.');
  const box = document.createElement('dialog');
  box.innerHTML = `<div class="cam"><video autoplay muted playsinline></video><i></i></div>
    <p role="status">Loading camera…</p><button type="button" disabled>Capture face</button>
    <button type="button" class="alt">Cancel</button>`;
  document.body.append(box); box.showModal();
  const video = box.querySelector('video'), note = box.querySelector('p');
  const [capture, cancel] = box.querySelectorAll('button');
  let stream, closed = false;
  try {
    return await new Promise((resolve, reject) => {
      const stop = () => reject(fail('Face capture cancelled.'));
      cancel.onclick = stop; box.oncancel = stop;
      (async () => {
        const faceapi = await loadFaceApi();
        if (closed) return;
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        if (closed) return stream.getTracks().forEach(t => t.stop());
        video.srcObject = stream; await video.play();
        note.textContent = 'Center your face in the oval.'; capture.disabled = false;
        capture.onclick = async () => {
          capture.disabled = true; note.textContent = 'Checking…';
          try {
            const faces = await faceapi.detectAllFaces(video, new faceapi.TinyFaceDetectorOptions())
              .withFaceLandmarks().withFaceDescriptors();
            if (faces.length === 1) return resolve(Array.from(faces[0].descriptor));
            note.textContent = faces.length ? 'More than one face. Only you should be in view.' : 'No face found. Move closer or add light.';
            capture.disabled = false;
          } catch (e) { reject(e); }
        };
      })().catch(reject);
    });
  } finally {
    closed = true; stream?.getTracks().forEach(t => t.stop()); box.remove();
  }
}
