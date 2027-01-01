// Cinematic 3D park and city background. Replaces the old flat SVG scene.
const C = 'https://cdn.jsdelivr.net/npm/three@0.188.0';
const body = document.body;
const hero = () => body.dataset.bgMode === 'hero';
const isDay = () => document.documentElement.dataset.theme !== 'dark'; // light mode = day
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.head.insertAdjacentHTML('beforeend', `<style>
#bg3d,#bgveil{position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}
#bgfall{position:fixed;inset:0;z-index:-2;background:linear-gradient(#0b0d1f,#1d2140 55%,#5a2b2a 72%,#0d0e12 85%)}
#bgveil{background:radial-gradient(ellipse at 50% 20%,#0000 25%,var(--color-bg,#0d0e12));opacity:0}
body[data-bg-mode=ambient] #bgveil{opacity:.35}
:root:not([data-theme=dark]) #bgfall{background:linear-gradient(#5b9fe0,#a9d3f2 55%,#e8f2f7 72%,#7fa668 85%)}
:root:not([data-theme=dark]) body[data-bg-mode=ambient] #bgveil{background:var(--color-bg,#faf6f0);opacity:.2;backdrop-filter:none}
@media print{#bg3d,#bgveil,#bgfall{display:none!important}}</style>`);
const make = (tag, id) => body.appendChild(Object.assign(document.createElement(tag), { id, ariaHidden: 'true' }));
make('div', 'bgfall');

async function start() {
  const [T, ...P] = await Promise.all(['+esm', ...['EffectComposer', 'RenderPass', 'UnrealBloomPass', 'ShaderPass', 'OutputPass']
    .map(n => `examples/jsm/postprocessing/${n}.js/+esm`)].map(p => import(`${C}/${p}`)));
  const canvas = make('canvas', 'bg3d'); make('div', 'bgveil');
  const gl = new T.WebGLRenderer({ canvas, powerPreference: 'low-power' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.1;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .1, 300);
  scene.fog = new T.FogExp2(0x171a33, .016);
  const time = { value: 0 }, warm = { value: 0 }, day = { value: 0 };
  let seed = 7; const rnd = (a = 1, b = 0) => b + (seed = seed * 16807 % 2147483647) / 2147483647 * (a - b);
  const noise = (x, z) => Math.sin(x * .31 + Math.sin(z * .23) * 2) * .55 + Math.sin(z * .57 - x * .19) * .3 + Math.sin((x + z) * 1.3) * .15;
  const add = (geo, mat, x = 0, y = 0, z = 0, shadow = true) => {
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = shadow; scene.add(m); return m;
  };
  const std = (color, roughness = .85, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
  const glow = (hex, k) => new T.MeshBasicMaterial({ color: new T.Color(hex).multiplyScalar(k), fog: false });
  const shader = (uniforms, vertexShader, fragmentShader, extra) => new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...extra });
  const H = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}';

  // Sky: gradient, stars, drifting clouds
  add(new T.SphereGeometry(150, 32, 16), shader({ time, warm, day },
    'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    `uniform float time,warm,day;varying vec3 d;${H}void main(){float y=max(d.y,0.);
    vec3 c=mix(vec3(.05,.065,.15),vec3(.006,.007,.025),smoothstep(.1,.6,y));
    c+=mix(vec3(.3,.08,.07),vec3(.45,.19,.05),warm)*exp(-y*11.);
    vec2 u=d.xz/(y+.15);float k=n(u*2.+time*.01)*.6+n(u*5.-time*.015)*.4;
    c+=vec3(.09,.05,.07)*smoothstep(.5,.85,k)*(1.-y);
    vec2 s=vec2(atan(d.x,d.z),d.y)*160.;c+=step(.993,h(floor(s)))*smoothstep(.12,.35,y)*(.5+.4*sin(time*2.+h(floor(s))*90.))*smoothstep(.4,.1,length(fract(s)-.5));
    vec3 b=mix(vec3(.62,.76,.88),vec3(.09,.27,.65),smoothstep(0.,.5,y));b=mix(b,vec3(.95),smoothstep(.45,.8,k)*.8);
    gl_FragColor=vec4(mix(c,b,day),1.);}`, { side: T.BackSide, depthWrite: false }), 0, 0, 0, false);

  // Stepped towers with shader windows, instanced
  const boxes = [], beacons = [];
  for (let row = 0; row < 2; row++) for (let x = -60; x < 60; x += rnd(7, 4.5)) {
    const w = rnd(5, 3), h = rnd(row ? 26 : 16, 7), z = -42 - row * 16 - rnd(5);
    boxes.push([x, h / 2 - 1, z, w, h, w], [x, h, z, w * .65, 2, w * .65], [x, h + 1.1, z, w * .75, .2, w * .75]);
    if (h > 19) { boxes.push([x, h + 2.5, z, .12, 3, .12]); beacons.push([x, h + 4.1, z]); }
  }
  const city = new T.InstancedMesh(new T.BoxGeometry(), shader({ time, day },
    'varying vec3 w,m;void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);w=p.xyz;m=normal;gl_Position=projectionMatrix*viewMatrix*p;}',
    `uniform float time,day;varying vec3 w,m;${H}void main(){vec3 c=vec3(.012,.014,.028)*(1.+m.x*.4);
    vec2 g=vec2(abs(m.x)>.5?w.z:w.x,w.y)*vec2(1.6,1.3),id=floor(g),f=fract(g);
    float win=step(.2,f.x)*step(f.x,.8)*step(.25,f.y)*step(f.y,.75)*(1.-abs(m.y));
    float r=h(id+floor(w.z)),on=step(.72,h(id+floor(time*.04+r*9.)+floor(w.z)));
    vec3 l=r<.45?vec3(1.,.55,.16):r<.85?vec3(1.,.38,.07):vec3(.6,.75,1.);
    c=mix(c,mix(vec3(.02,.03,.07),l*(.8+f.y)*(.95+.05*sin(time*3.+r*60.)),on),win);
    c=mix(c,vec3(.09,.06,.11),.15+.7*exp(-max(w.y,0.)*.3));
    vec3 s=mix(vec3(.3,.33,.38)*(1.+m.x*.3),vec3(.1,.18,.3),win);
    gl_FragColor=vec4(mix(c,mix(s,vec3(.55,.68,.8),.3),day),1.);}`), boxes.length);
  const o = new T.Object3D();
  boxes.forEach(([x, y, z, a, b, c], i) => { o.position.set(x, y, z); o.scale.set(a, b, c); o.updateMatrix(); city.setMatrixAt(i, o.matrix); });
  scene.add(city);
  const red = glow('#e11d48', 5);
  beacons.forEach(p => add(new T.SphereGeometry(.22, 8, 8), red, ...p, false));

  // Winding path and rolling ground (flat under the path)
  const curve = new T.CatmullRomCurve3([[1, 14], [-2.5, 6], [2.5, -3], [-2, -13], [1, -26], [0, -38]].map(([x, z]) => new T.Vector3(x, 0, z)));
  const pts = curve.getSpacedPoints(90);
  const height = (x, z) => noise(x, z) * 1.3 * T.MathUtils.smoothstep(Math.min(...pts.map(p => Math.hypot(p.x - x, p.z - z))), 1.8, 7);
  const ground = new T.PlaneGeometry(100, 62, 120, 80).rotateX(-Math.PI / 2).translate(0, 0, -10), gp = ground.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, height(gp.getX(i), gp.getZ(i)));
  ground.computeVertexNormals(); const grass = add(ground, std(0x14291f, .95));
  const v = [], ix = [];
  pts.forEach((p, i) => {
    const t = curve.getTangentAt(i / 90), sx = -t.z * 1.3, sz = t.x * 1.3;
    v.push(p.x - sx, .05, p.z - sz, p.x + sx, .05, p.z + sz);
    if (i < 90) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    if (i % 4 === 0) add(new T.SphereGeometry(.05, 6, 6), glow('#ffb03a', 3), p.x + sx * 1.1, .08, p.z + sz * 1.1, false);
  });
  const road = new T.BufferGeometry(); road.setAttribute('position', new T.Float32BufferAttribute(v, 3)); road.setIndex(ix); road.computeVertexNormals();
  add(road, std(0x2a2c36, .42, .15)).castShadow = false;

  // Trees: tapered trunk and forking branches, with leaf sprigs growing from every branch end
  const bark = std(0x6f604c, 1);
  const sprig = document.createElement('canvas'); sprig.width = sprig.height = 128;
  const pen = sprig.getContext('2d');
  for (let i = 0; i < 90; i++) {
    const a = rnd(6.28), r = Math.sqrt(rnd()) * 54, shade = Math.round(rnd(255, 175));
    pen.fillStyle = `rgb(${shade},${shade},${shade})`; pen.beginPath();
    pen.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 9, 4, rnd(3.14), 0, 6.29); pen.fill();
  }
  const sprigMap = new T.CanvasTexture(sprig); sprigMap.colorSpace = T.SRGBColorSpace;
  const leafMat = new T.MeshLambertMaterial({ map: sprigMap, alphaTest: .45, side: T.DoubleSide });
  leafMat.onBeforeCompile = s => { s.uniforms.time = time; s.vertexShader = 'uniform float time;\n' + s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\ntransformed.x+=sin(time*1.4+instanceMatrix[3].x*2.+instanceMatrix[3].y)*.06;'); };
  const spots = [[-8, 5], [8, 3], [-10, -5], [6, -8], [-6, -16], [10, -17], [-13, -24], [7, -27], [14, -6], [-16, 0]];
  const PER_TIP = 75, TIPS = 13;
  const foliage = new T.InstancedMesh(new T.PlaneGeometry(1, 1), leafMat, spots.length * TIPS * PER_TIP);
  foliage.castShadow = true;
  const up = new T.Vector3(0, 1, 0), dir = new T.Vector3(), tint = new T.Color(), leaf = new T.Object3D();
  const limb = (from, to, r0, r1) => {
    dir.subVectors(to, from);
    const m = add(new T.CylinderGeometry(r1, r0, dir.length(), 8), bark);
    m.position.addVectors(from, to).multiplyScalar(.5); m.quaternion.setFromUnitVectors(up, dir.normalize());
  };
  let n = 0;
  spots.forEach(([x, z]) => {
    const s = rnd(1.25, .9), base = new T.Vector3(x, height(x, z) - .1, z);
    const at = (dx, dy, dz) => new T.Vector3(dx, dy, dz).multiplyScalar(s).add(base);
    const fork = at(rnd(.2, -.2), 2.2, 0);
    limb(base, fork, .34 * s, .24 * s);
    limb(base, at(0, .35, 0), .55 * s, .3 * s); // root flare
    const tips = [];
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + rnd(.7), mid = at(Math.cos(a) * 1.1, rnd(4, 3.4), Math.sin(a) * .9);
      limb(fork, mid, .2 * s, .11 * s);
      for (let j = 0; j < 3; j++) {
        const b = a + (j - 1) * .75, reach = j === 1 ? 2.5 : 2;
        const tip = at(Math.cos(b) * reach, rnd(5.2, 3.9), Math.sin(b) * reach * .8);
        limb(mid, tip, .09 * s, .025 * s); tips.push(tip);
      }
    }
    const top = at(0, 5.8, 0); limb(fork, top, .18 * s, .03 * s); tips.push(top);
    for (const tip of tips) for (let k = 0; k < PER_TIP; k++) {
      const a = rnd(6.28), u = rnd(1, -1), r = Math.cbrt(rnd()) * s, flat = Math.sqrt(1 - u * u);
      const off = new T.Vector3(Math.cos(a) * flat * 1.25, u * .75, Math.sin(a) * flat * 1.15).multiplyScalar(r);
      leaf.position.copy(tip).add(off);
      leaf.lookAt(leaf.position.x + off.x + rnd(.6, -.6), leaf.position.y + off.y + .7, leaf.position.z + off.z + rnd(.6, -.6));
      leaf.rotateZ(rnd(6.28)); leaf.scale.setScalar(rnd(.75, .45) * s); leaf.updateMatrix();
      foliage.setMatrixAt(n, leaf.matrix);
      const lift = T.MathUtils.clamp((leaf.position.y - base.y) / s / 3 - 1, 0, 1); // lighter toward the top
      foliage.setColorAt(n++, tint.setHSL(.23 + rnd(.03, -.03), .55, .14 + lift * .17 + rnd(.05)));
    }
  });
  scene.add(foliage);

  // Bench
  const wood = std(0x6b4225, .55), iron = std(0x17181d, .35, .85), bench = new T.Group();
  const part = (w, h, d, x, y, z, m) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; bench.add(b); };
  for (let i = 0; i < 3; i++) { part(2.4, .07, .18, 0, .55, i * .22 - .22, wood); part(2.4, .16, .06, 0, .8 + i * .2, -.38, wood); }
  for (const x of [-1.05, 1.05]) { part(.09, .55, .6, x, .28, 0, iron); part(.09, .75, .09, x, .9, -.42, iron); }
  bench.position.set(4.2, 0, 1.5); bench.rotation.y = -.9; scene.add(bench);

  // Lamp posts with glowing globes, warm pools and soft light cones
  const cone = shader({}, 'varying float y,f;void main(){y=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);f=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
    'varying float y,f;void main(){gl_FragColor=vec4(1.,.55,.18,pow(y,2.)*pow(f,2.)*.2);}', { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const lamps = [], dots = [];
  [.12, .3, .47, .64, .8].forEach((t, i) => {
    const p = curve.getPointAt(t), x = p.x + (i % 2 ? 2 : -2);
    add(new T.CylinderGeometry(.05, .09, 3.6, 8), iron, x, 1.8, p.z);
    dots.push(add(new T.SphereGeometry(.17, 12, 8), glow('#ffc46b', 4), x, 3.7, p.z, false));
    add(new T.ConeGeometry(1.7, 3.5, 24, 1, true), cone, x, 1.85, p.z, false);
    const l = new T.PointLight(0xffa23a, 18, 11, 2); l.position.set(x, 3.5, p.z); scene.add(l); lamps.push(l);
  });
  const sky = new T.HemisphereLight(0x5566aa, 0x1a1008, .8); scene.add(sky);
  const moon = new T.DirectionalLight(0x9db4ff, 1.4); moon.position.set(-18, 16, 6); moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, far: 60 });
  moon.shadow.bias = -.0005; moon.shadow.normalBias = .03; scene.add(moon);

  // Tumbling leaves and fireflies
  const leafGeo = new T.PlaneGeometry(.22, .14, 2, 1); leafGeo.attributes.position.setZ(1, .05); leafGeo.attributes.position.setZ(4, .05);
  const leaves = new T.InstancedMesh(leafGeo, new T.MeshStandardMaterial({ color: 0x8db33a, emissive: 0x14200a, side: T.DoubleSide }), 90);
  const seeds = Array.from({ length: 90 }, () => [rnd(14, -14), rnd(7), rnd(10, -20), rnd(6.3)]);
  scene.add(leaves);
  const flies = new T.BufferGeometry();
  flies.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: 70 }, () => [rnd(10, -10), rnd(3.5, .4), rnd(8, -22)]).flat(), 3));
  const fireflies = new T.Points(flies, shader({ time },
    'uniform float time;varying float a;void main(){vec3 p=position;p.x+=sin(time*.5+p.z)*.6;p.y+=sin(time*.8+p.x*2.)*.3;a=.5+.5*sin(time*2.+p.z*7.);vec4 v=modelViewMatrix*vec4(p,1.);gl_PointSize=70./-v.z;gl_Position=projectionMatrix*v;}',
    'varying float a;void main(){float d=smoothstep(.5,0.,length(gl_PointCoord-.5));gl_FragColor=vec4(vec3(3.,1.9,.6)*a,d*d);}', { transparent: true, depthWrite: false, blending: T.AdditiveBlending })); scene.add(fireflies);

  // Bloom and color grade
  const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }] = P;
  const fx = new EffectComposer(gl);
  fx.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new T.Vector2(512, 512), .38, .45, .9); fx.addPass(bloom);
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, time },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float time;varying vec2 u;${H}void main(){vec3 c=texture2D(tDiffuse,u).rgb;float l=dot(c,vec3(.299,.587,.114));
    c+=vec3(.002,.001,.009)*(1.-smoothstep(0.,.2,l));c*=mix(vec3(1.),vec3(1.08,1.,.9),smoothstep(.2,1.,l));
    c*=1.-.4*dot(u-.5,u-.5);c+=(h(u*900.+fract(time))-.5)*.006;gl_FragColor=vec4(max(c,0.),1.);}` });
  fx.addPass(grade); fx.addPass(new OutputPass());

  function theme() {
    const d = isDay(); day.value = d ? 1 : 0;
    scene.fog.color.set(d ? 0xb5cfe3 : 0x171a33); scene.fog.density = d ? .009 : .016;
    sky.color.set(d ? 0xcfe6ff : 0x5566aa); sky.groundColor.set(d ? 0x8a7a55 : 0x1a1008); sky.intensity = d ? 2 : .8;
    moon.color.set(d ? 0xfff1d6 : 0x9db4ff); moon.intensity = d ? 3 : 1.4;
    lamps.forEach(l => l.intensity = d ? 0 : 18);
    dots.forEach(m => m.material.color.set('#ffc46b').multiplyScalar(d ? .8 : 4));
    grass.material.color.set(d ? 0x4f7a35 : 0x14291f);
    cone.visible = fireflies.visible = !d; bloom.strength = d ? 0 : .38;
  }

  let ratio = Math.min(devicePixelRatio, innerWidth < 700 ? 1 : 1.5), paused = false, last = 0, raf = 0, slow = 0, mx = 0, my = 0, px = 0, py = 0;
  function frame(now = 0) {
    const dt = Math.min((now - last) / 1000 || 0, .1); last = now;
    time.value += dt * (hero() ? 1 : .5); warm.value = hero() ? 1 : 0;
    px += (mx - px) * .03; py += (my - py) * .03;
    const t = time.value;
    cam.position.set(px * .5 + Math.sin(t * .15) * .15, 3.6 - py * .25 + Math.sin(t * .22) * .08, 15);
    cam.lookAt(0, hero() ? 4 : 6.5, -18);
    red.color.set('#e11d48').multiplyScalar(t % 2.4 < 1.2 ? 5 : .3);
    seeds.forEach(([x, y, z, s], i) => {
      o.position.set(x + Math.sin(t * .6 + s) * 1.2, ((y - t * .35) % 7 + 7) % 7, z + Math.cos(t * .4 + s));
      o.rotation.set(t + s, t * .7 + s, Math.sin(t + s));
      o.scale.setScalar(Math.min(1, o.position.y)); o.updateMatrix(); leaves.setMatrixAt(i, o.matrix);
    });
    leaves.instanceMatrix.needsUpdate = true;
    fx.render();
    slow = dt > .04 ? slow + 1 : 0;
    if (slow > 40 && ratio > 1) { ratio = 1; size(); }
    if (!still && !paused && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const run = () => { cancelAnimationFrame(raf); last = 0; raf = requestAnimationFrame(frame); };
  function size() {
    cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
    gl.setPixelRatio(ratio); gl.setSize(innerWidth, innerHeight, false);
    fx.setPixelRatio(ratio); fx.setSize(innerWidth, innerHeight);
  }
  addEventListener('resize', () => { size(); run(); });
  document.addEventListener('visibilitychange', run);
  if (!still) addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; } });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); canvas.hidden = true; paused = true; });
  canvas.addEventListener('webglcontextrestored', () => { canvas.hidden = false; paused = false; run(); });
  leaves.visible = !still; flies.setDrawRange(0, still ? 0 : 70);
  window.OJTScene = { setMode(m) { body.dataset.bgMode = m; run(); }, setPaused(p) { paused = p; run(); } };
  theme(); size(); run();
  new MutationObserver(() => { theme(); run(); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });
}
body.dataset.bgMode ||= 'ambient';
start().catch(e => { console.warn('3D background unavailable', e); document.getElementById('bg3d')?.remove(); });
