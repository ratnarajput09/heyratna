/*
 * Scooter intro for the portfolio homepage.
 * A cartoon scooter spins 360°, starts its engine, rides away down the road,
 * leaves a cloud of smoke that fills the screen, then the smoke clears to reveal the page.
 *
 * Usage (at the end of <body>):
 *   <script type="module" src="scooter-intro.js"></script>
 *
 * - Plays once per visitor (remembered in localStorage). Add ?intro to the URL to force it.
 * - Skipped for people who prefer reduced motion.
 * - Style: smooth glossy 3D by default. Set window.SCOOTER_INTRO_CONFIG = { outline: true } for cartoon ink outlines.
 * - Skip button + Esc key. Optional engine sound (only after the visitor clicks "Sound").
 * - Events (on document):
 *     "scooter-intro:reveal" – the smoke now covers the screen (or the intro was skipped / not played).
 *                              Start the homepage intro on this one: the smoke clears onto it.
 *                              Also sets window.scooterIntroRevealed = true
 *     "scooter-intro:done"   – the overlay is gone. Also sets window.scooterIntroDone = true
 * - Optional, to avoid any flash of the homepage before the intro: put this in <head>
 *     <script>try{if((!localStorage.getItem('scooterIntroSeen')||/[?&]intro\b/.test(location.search))&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('scooter-intro-pending')}catch(e){}</script>
 *     <style>html.scooter-intro-pending{background:#0E0E10}html.scooter-intro-pending body{visibility:hidden}</style>
 * - Replay from anywhere:  window.ScooterIntro.play()
 */

const CONFIG = Object.assign(
  {
    threeUrl: 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
    storageKey: 'scooterIntroSeen',
    force: false,          // always play (useful while designing)
    autoplay: true,
    paused: false,         // testing only: don't advance time on its own
    outline: false,        // true = cartoon ink outlines
    askTimeout: 6,         // seconds to wait on the question before riding off anyway
    font: 'inherit',       // subtitle font, e.g. "'Caveat Brush', cursive" to match your headings
    lines: {
      hello: "Oh, hi! I'm really glad you're here.",
      tour: "Got a minute? I'd love to show you around.",
      ask: 'Ready to hop on?',
      yes: "Let's ride →",
      no: 'Skip to the site',
      ride: "Let's take a ride. You'll get to know me, and the work I've done.",
    },
    colors: {
      paper: '#F7F5EF',
      grid: 'rgba(28,28,30,0.06)',
      body: '#FFD34E',     // sunflower yellow paint
      seat: '#E2553A',     // orange-red seat
      accent: '#E2553A',   // road dashes
      ink: '#1C1C1E',
      tyre: '#1F1F22',
      floor: '#2E2E32',
      chrome: '#EDEDED',
      rim: '#D9DADC',
      plate: '#FBF7EC',
      smoke: '#FFFDF6',
      road: '#DED6C6',
      skyTop: '#F3EEE4',
      skyMid: '#FBE6C8',
      horizon: '#F4D8B8',  // warm golden-hour haze
      ground: '#DDD0B9',
      sunLight: '#FFD49A',
    },
  },
  window.SCOOTER_INTRO_CONFIG || {}
);

// ---- timeline (seconds) ----
const T = {
  fadeIn: 0.6,
  spinStart: 0.2, spinEnd: 3.7,
  ask: 3.7,                       // the scooter waits here for an answer
  revStart: 3.7, revEnd: 4.5,
  rideStart: 4.5, rideEnd: 6.4,
  fogStart: 5.65, fogFull: 6.75,
  clearEnd: 7.9,
};
// subtitles: [line key, from, to]
const SUBS = [['hello', 0.7, 2.15], ['tour', 2.25, 3.7], ['ride', 3.85, 6.1]];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const easeIn = (x) => x * x * x;

let running = false;

// "reveal": the screen is covered by smoke (or the intro was skipped / not played) → start the homepage intro now
let revealed = false;
function reveal() {
  if (revealed) return;
  revealed = true;
  window.scooterIntroRevealed = true;
  document.documentElement.classList.remove('scooter-intro-pending');
  document.dispatchEvent(new CustomEvent('scooter-intro:reveal'));
}
function finish() {
  reveal();
  window.scooterIntroDone = true;
  document.documentElement.classList.remove('scooter-intro-running', 'scooter-intro-pending');
  document.dispatchEvent(new CustomEvent('scooter-intro:done'));
}

function shouldPlay() {
  if (CONFIG.force || /[?&]intro\b/.test(location.search)) return true;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try { if (localStorage.getItem(CONFIG.storageKey)) return false; } catch (e) {}
  return true;
}

function injectStyles() {
  if (document.getElementById('scooter-intro-css')) return;
  const c = CONFIG.colors;
  const s = document.createElement('style');
  s.id = 'scooter-intro-css';
  s.textContent = `
  .si-root{position:fixed;inset:0;z-index:99999;overflow:hidden;
    background-color:${c.paper};
    background-image:linear-gradient(${c.grid} 1px,transparent 1px),linear-gradient(90deg,${c.grid} 1px,transparent 1px);
    background-size:40px 40px;transition:opacity .35s ease}
  .si-root{visibility:visible}
  .si-root.si-cine{background:#0E0E10}
  .si-root.si-clear{background:transparent}
  .si-root canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
  .si-btn{position:absolute;bottom:22px;z-index:3;font:600 13px/1 system-ui,-apple-system,"Segoe UI",sans-serif;
    color:${c.ink};background:#fff;border:2px solid ${c.ink};border-radius:999px;padding:9px 16px;cursor:pointer;
    box-shadow:3px 3px 0 ${c.ink};transition:transform .12s, box-shadow .12s}
  .si-btn:hover{transform:translate(-1px,-1px);box-shadow:4px 4px 0 ${c.ink}}
  .si-btn:active{transform:translate(2px,2px);box-shadow:1px 1px 0 ${c.ink}}
  .si-btn:focus-visible{outline:3px solid ${c.accent};outline-offset:3px}
  .si-skip{right:22px}
  .si-sound{left:22px}
  .si-sound[aria-pressed="true"]{background:${c.body}}
  .si-hide-ui .si-btn{opacity:0;pointer-events:none;transition:opacity .3s}
  .si-bar{position:absolute;left:0;right:0;height:11vh;background:#0E0E10;z-index:4;transition:transform .9s cubic-bezier(.7,0,.2,1)}
  .si-bar.top{top:0;transform:translateY(-100%)} .si-bar.bot{bottom:0;transform:translateY(100%)}
  .si-root.si-bars .si-bar{transform:translateY(0)}
  .si-sub{position:absolute;left:50%;top:50%;width:min(70%,760px);text-align:center;color:#fff;
    font:500 clamp(15px,1.6vw,21px)/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.01em;
    opacity:0;transform:translate(-50%,-30%);transition:opacity .45s ease,transform .45s ease;pointer-events:none}
  .si-sub.on{opacity:1;transform:translate(-50%,-50%)}
  .si-ask{position:absolute;left:50%;top:calc(11vh + 4vh);width:min(90%,640px);transform:translate(-50%,-14px);z-index:5;text-align:center;
    opacity:0;pointer-events:none;transition:opacity .45s ease,transform .45s ease}
  .si-ask.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}
  .si-ask h2{margin:0 0 16px;font:600 clamp(26px,3.4vw,44px)/1.1 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1C1C1E;
    text-shadow:0 1px 0 rgba(255,255,255,.6)}
  .si-ask .row{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
  .si-ask button{font:600 15px/1 system-ui,-apple-system,"Segoe UI",sans-serif;border-radius:999px;padding:13px 22px;cursor:pointer;position:relative;overflow:hidden}
  .si-yes{background:#1C1C1E;color:#fff;border:2px solid #1C1C1E}
  .si-yes:hover{background:#000}
  .si-yes .bar{position:absolute;left:0;bottom:0;height:3px;width:0;background:#FFD34E}
  .si-ask.on .si-yes .bar{animation:si-count var(--si-wait,6s) linear forwards}
  @keyframes si-count{to{width:100%}}
  .si-no{background:rgba(255,255,255,.75);color:#1C1C1E;border:2px solid rgba(28,28,30,.25)}
  .si-no:hover{border-color:#1C1C1E}
  .si-ask button:focus-visible{outline:3px solid #E2553A;outline-offset:3px}
  .si-vignette{position:absolute;inset:0;z-index:1;pointer-events:none;
    background:radial-gradient(ellipse at 50% 55%,transparent 55%,rgba(40,24,8,.28) 100%)}
  .si-grain{position:absolute;inset:-50%;z-index:1;pointer-events:none;opacity:.045;mix-blend-mode:multiply;animation:si-grain .5s steps(4) infinite}
  @keyframes si-grain{0%{transform:translate(0,0)}25%{transform:translate(-3%,2%)}50%{transform:translate(2%,-3%)}75%{transform:translate(-2%,-1%)}100%{transform:translate(1%,3%)}}
  .si-bar .si-btn{position:absolute;top:50%;bottom:auto;transform:translateY(-50%);background:transparent;color:#fff;
    border:1.5px solid rgba(255,255,255,.55);box-shadow:none;font-weight:500;letter-spacing:.04em}
  .si-bar .si-btn:hover{transform:translateY(-50%);box-shadow:none;border-color:#fff}
  .si-bar .si-btn:active{transform:translateY(-50%)}
  .si-bar .si-sound[aria-pressed="true"]{background:rgba(255,255,255,.14);color:#fff}
  @media (max-width:760px){.si-sub{width:88%}.si-bar .si-btn{padding:7px 12px;font-size:12px}.si-ask button{padding:12px 18px;font-size:14px}}
  html.scooter-intro-running, html.scooter-intro-running body{overflow:hidden}
  `;
  document.head.appendChild(s);
}

// ---------------- engine sound (synthesised, starts only after a click) ----------------
function createEngineSound() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC();
  const master = ctx.createGain(); master.gain.value = 0;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700; filter.Q.value = 4;
  const o1 = ctx.createOscillator(); o1.type = 'sawtooth';
  const o2 = ctx.createOscillator(); o2.type = 'square';
  const g2 = ctx.createGain(); g2.gain.value = 0.35;
  const trem = ctx.createGain(); trem.gain.value = 0.6;
  const lfo = ctx.createOscillator(); lfo.type = 'square';
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.4;
  lfo.connect(lfoGain); lfoGain.connect(trem.gain);
  o1.connect(trem); o2.connect(g2); g2.connect(trem); trem.connect(filter); filter.connect(master); master.connect(ctx.destination);
  [o1, o2, lfo].forEach((o) => o.start());
  let on = false;
  return {
    get on() { return on; },
    enable() { on = true; ctx.resume(); },
    disable() { on = false; master.gain.setTargetAtTime(0, ctx.currentTime, 0.05); },
    // rpm 0..1, vol 0..1
    set(rpm, vol) {
      if (!on) return;
      const now = ctx.currentTime;
      const f = 38 + rpm * 85;
      o1.frequency.setTargetAtTime(f, now, 0.06);
      o2.frequency.setTargetAtTime(f * 0.5, now, 0.06);
      lfo.frequency.setTargetAtTime(f / 4, now, 0.06);
      filter.frequency.setTargetAtTime(500 + rpm * 1400, now, 0.08);
      master.gain.setTargetAtTime(vol * 0.16, now, 0.06);
    },
    close() { try { master.gain.setTargetAtTime(0, ctx.currentTime, 0.05); setTimeout(() => ctx.close(), 400); } catch (e) {} },
  };
}

// ---------------- main ----------------
async function play(opts = {}) {
  if (running) return;
  running = true;
  window.scooterIntroDone = false;
  document.documentElement.classList.add('scooter-intro-running');

  revealed = false;
  window.scooterIntroRevealed = false;
  // cover the page straight away (before three.js has loaded) so the homepage never flashes
  injectStyles();
  const C = CONFIG.colors;
  const root = document.createElement('div');
  root.className = 'si-root';
  root.setAttribute('role', 'presentation');
  root.classList.add('si-cine');
  document.body.appendChild(root);
  document.documentElement.classList.remove('scooter-intro-pending');

  let THREE;
  try {
    THREE = await import(CONFIG.threeUrl);
    const test = document.createElement('canvas');
    if (!(test.getContext('webgl2') || test.getContext('webgl'))) throw new Error('no webgl');
  } catch (e) {
    root.remove(); running = false; finish(); return;
  }

  const skipBtn = document.createElement('button');
  skipBtn.className = 'si-btn si-skip'; skipBtn.type = 'button'; skipBtn.textContent = 'Skip intro →';
  const soundBtn = document.createElement('button');
  soundBtn.className = 'si-btn si-sound'; soundBtn.type = 'button';
  soundBtn.setAttribute('aria-pressed', 'false'); soundBtn.textContent = '🔈 Sound';
  const barTop = document.createElement('div'); barTop.className = 'si-bar top';
  const barBot = document.createElement('div'); barBot.className = 'si-bar bot';
  const L = Object.assign({}, CONFIG.lines);
  const sub = document.createElement('div'); sub.className = 'si-sub'; sub.setAttribute('aria-live', 'polite');
  if (CONFIG.font && CONFIG.font !== 'inherit') sub.style.fontFamily = CONFIG.font;
  barBot.append(sub, soundBtn, skipBtn);
  const ask = document.createElement('div'); ask.className = 'si-ask';
  ask.style.setProperty('--si-wait', (CONFIG.askTimeout || 6) + 's');
  const askH = document.createElement('h2'); askH.textContent = L.ask;
  if (CONFIG.font && CONFIG.font !== 'inherit') askH.style.fontFamily = CONFIG.font;
  const askRow = document.createElement('div'); askRow.className = 'row';
  const yesBtn = document.createElement('button'); yesBtn.type = 'button'; yesBtn.className = 'si-yes';
  yesBtn.innerHTML = '<span></span><i class="bar"></i>'; yesBtn.firstChild.textContent = L.yes;
  const noBtn = document.createElement('button'); noBtn.type = 'button'; noBtn.className = 'si-no'; noBtn.textContent = L.no;
  askRow.append(yesBtn, noBtn); ask.append(askH, askRow);
  const vignette = document.createElement('div'); vignette.className = 'si-vignette';
  const grain = document.createElement('div'); grain.className = 'si-grain';
  (function () { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = g.createImageData(128, 128);
    for (let i = 0; i < d.data.length; i += 4) { const v = 150 + Math.random() * 105; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0); grain.style.backgroundImage = `url(${c.toDataURL()})`; grain.style.backgroundSize = '128px 128px'; })();
  root.append(vignette, grain, barTop, barBot, ask);

  // ---- renderer / scene ----
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.opacity = '0';
  root.appendChild(renderer.domElement);

  const fogCanvas = document.createElement('canvas');
  fogCanvas.style.zIndex = '2';
  root.appendChild(fogCanvas);
  const fctx = fogCanvas.getContext('2d');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  let fitScale = 1;

  // warm sky + haze that the road disappears into
  (function sky() {
    const geo = new THREE.SphereGeometry(150, 32, 24);
    const top = new THREE.Color(C.skyTop), mid = new THREE.Color(C.skyMid), hor = new THREE.Color(C.horizon);
    const pos = geo.getAttribute('position'), cols = [], col = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const h = pos.getY(i) / 150; // -1..1
      if (h <= 0) col.copy(hor);
      else if (h < 0.18) col.copy(hor).lerp(mid, h / 0.18);
      else col.copy(mid).lerp(top, Math.min(1, (h - 0.18) / 0.5));
      cols.push(col.r, col.g, col.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    dome.renderOrder = -10; scene.add(dome);
    scene.userData.dome = dome;
  })();
  scene.fog = new THREE.Fog(C.horizon, 5, 34);

  scene.add(new THREE.HemisphereLight(0xfff8ee, 0xcdbfa6, 0.85));
  const fill = new THREE.DirectionalLight(0xffffff, 0.55); fill.position.set(2, 3, 6); scene.add(fill);
  // low golden sun from behind-left: glossy rim highlights + a long shadow towards the camera
  const sun = new THREE.DirectionalLight(C.sunLight, 2.4);
  sun.castShadow = true;
  const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 700;
  sun.shadow.mapSize.set(smallScreen ? 1024 : 2048, smallScreen ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: 0.5, far: 20 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  const SUN_OFFSET = new THREE.Vector3(-4.2, 3.4, -4.5);

  // soft studio reflections (painted softboxes), so the paint and chrome look glossy
  (function studioEnv() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#e9e6df'); g.addColorStop(0.52, '#bdb8ad'); g.addColorStop(1, '#8f8a80');
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#ffffff';
    x.fillRect(60, 40, 120, 60); x.fillRect(300, 30, 160, 50); x.fillRect(200, 90, 60, 30);
    const tex = new THREE.CanvasTexture(c); tex.mapping = THREE.EquirectangularReflectionMapping;
    if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(tex).texture;
    tex.dispose(); pm.dispose();
  })();

  // toon ramp
  const ramp = new Uint8Array([120, 200, 255]);
  const gradientMap = new THREE.DataTexture(ramp, ramp.length, 1, THREE.RedFormat);
  gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter; gradientMap.needsUpdate = true;
  const toon = (color, extra = {}) => new THREE.MeshToonMaterial(Object.assign({ color, gradientMap }, extra));
  const inkMat = new THREE.MeshBasicMaterial({ color: C.ink, side: THREE.BackSide });

  function outline(mesh, amount = 0.035) {
    if (!CONFIG.outline) return mesh;
    const o = new THREE.Mesh(mesh.geometry, inkMat);
    o.scale.setScalar(1 + amount);
    o.renderOrder = -1;
    mesh.add(o);
    return mesh;
  }
  function mk(geo, mat, pos, rot, amount) {
    const m = new THREE.Mesh(geo, mat);
    if (pos) m.position.set(...pos);
    if (rot) m.rotation.set(...rot);
    return outline(m, amount);
  }
  function extrude(points, depth, bevel = 0.05) {
    const sh = new THREE.Shape();
    sh.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      const p = points[i];
      if (p.length === 4) sh.quadraticCurveTo(p[0], p[1], p[2], p[3]); else sh.lineTo(p[0], p[1]);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 14 });
    g.computeBoundingBox();
    const bb = g.boundingBox, cx = (bb.min.x + bb.max.x) / 2, cy = (bb.min.y + bb.max.y) / 2, cz = (bb.min.z + bb.max.z) / 2;
    g.translate(-cx, -cy, -cz);
    return { g, cx, cy };
  }

  // ---- build the scooter (forward = +X, ground at y = 0) ----
  // merge duplicate vertices and recompute normals → smooth, pillowy surfaces
  function smooth(geo) {
    const pos = geo.getAttribute('position'), map = new Map(), verts = [], index = [];
    for (let i = 0; i < pos.count; i++) {
      const key = `${Math.round(pos.getX(i) * 1e4)}_${Math.round(pos.getY(i) * 1e4)}_${Math.round(pos.getZ(i) * 1e4)}`;
      let id = map.get(key);
      if (id === undefined) { id = verts.length / 3; map.set(key, id); verts.push(pos.getX(i), pos.getY(i), pos.getZ(i)); }
      index.push(id);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(index); g.computeVertexNormals();
    return g;
  }
  function soft(points, depth, bevel, deform) {
    const sh = new THREE.Shape();
    sh.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      const p = points[i];
      if (p.length === 4) sh.quadraticCurveTo(p[0], p[1], p[2], p[3]); else sh.lineTo(p[0], p[1]);
    }
    let g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.85, bevelSegments: 10, curveSegments: 28 });
    g.translate(0, 0, -depth / 2);
    if (deform) {
      const pa = g.getAttribute('position');
      for (let i = 0; i < pa.count; i++) {
        const v = deform(pa.getX(i), pa.getY(i), pa.getZ(i));
        pa.setXYZ(i, v[0], v[1], v[2]);
      }
    }
    return smooth(g);
  }
  function tube(a, b, r, mat) { // cylinder between two points
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 14), mat);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    return m;
  }

  const scooter = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: C.body, roughness: 0.32, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.45 });
  const chrome = new THREE.MeshStandardMaterial({ color: C.chrome, metalness: 1, roughness: 0.16 });
  const rimMat = new THREE.MeshStandardMaterial({ color: C.rim, metalness: 0.85, roughness: 0.28 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: C.tyre, roughness: 0.85 });
  const seatMat = new THREE.MeshStandardMaterial({ color: C.seat, roughness: 0.62, envMapIntensity: 0.3 });
  const floorMat = new THREE.MeshStandardMaterial({ color: C.floor, roughness: 0.7 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.6 });
  const plateMat = new THREE.MeshStandardMaterial({ color: C.plate, roughness: 0.5 });
  const add = (geo, mat, pos, rot) => { const m = new THREE.Mesh(geo, mat); if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); scooter.add(m); return m; };

  // wheels: black tyres, silver rims, chrome hub caps (bolts show the spin)
  const wheels = [];
  function wheel(x) {
    const g = new THREE.Group(); g.position.set(x, 0.25, 0);
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.075, 20, 48), tyreMat));
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 36), rimMat); rim.rotation.x = Math.PI / 2; g.add(rim);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 16), chrome); hub.scale.z = 0.9; g.add(hub);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      for (const z of [-0.052, 0.052]) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 10), darkMat);
        b.rotation.x = Math.PI / 2; b.position.set(Math.cos(a) * 0.105, Math.sin(a) * 0.105, z); g.add(b);
      }
    }
    scooter.add(g); wheels.push(g);
  }
  wheel(0.7); wheel(-0.64);

  // front fender
  add(soft([[0.42, 0.30], [0.43, 0.56, 0.66, 0.58], [0.9, 0.6, 0.99, 0.38], [0.96, 0.33],
    [0.88, 0.5, 0.7, 0.505], [0.52, 0.5, 0.49, 0.3]], 0.16, 0.075), paint);
  scooter.add(tube([0.68, 0.32, 0], [0.62, 0.56, 0], 0.03, darkMat)); // fork (hidden under the fender)

  // leg shield, curved so the sides wrap backwards
  add(soft([[0.28, 0.36], [0.5, 0.36], [0.64, 0.72, 0.58, 1.12], [0.5, 1.2], [0.42, 1.0, 0.36, 0.72], [0.31, 0.5, 0.28, 0.36]],
    0.34, 0.06, (x, y, z) => [x - 1.5 * z * z, y, z]), paint);
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.02, 0.016, 0.12), darkMat, [0.612 - i * 0.004, 0.86 + i * 0.045, 0]); // vents

  // floorboard with ribs
  add(new THREE.BoxGeometry(0.62, 0.05, 0.42), floorMat, [0.08, 0.335, 0]);
  for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(0.52, 0.012, 0.02), darkMat, [0.08, 0.364, -0.16 + i * 0.064]);

  // rear cowl: sweeps up from the floor, narrow at the front, round and full at the back
  add(soft([[-0.17, 0.34], [-0.1, 0.5, -0.24, 0.74], [-0.31, 0.84, -0.46, 0.84], [-0.92, 0.84],
    [-1.13, 0.82, -1.15, 0.6], [-1.13, 0.4, -0.94, 0.39], [-0.5, 0.37]], 0.22, 0.15,
    (x, y, z) => {
      const along = clamp((x + 0.17) / -0.98);                 // 0 at the front of the cowl, 1 at the back
      const u = clamp(along / 0.7), sm = u * u * (3 - 2 * u);
      const width = 0.6 + 0.55 * sm;
      const belly = 1 + 0.18 * Math.max(0, 1 - Math.pow((y - 0.55) / 0.3, 2));
      return [x, y, z * width * belly];
    }), paint);

  // seat
  add(soft([[-0.96, 0.85], [-0.24, 0.85], [-0.17, 0.87, -0.21, 0.95], [-0.3, 1.0, -0.55, 1.0], [-0.96, 1.01, -1.01, 0.93], [-1.0, 0.86, -0.96, 0.85]],
    0.24, 0.06), seatMat);
  add(new THREE.BoxGeometry(0.66, 0.018, 0.34), chrome, [-0.6, 0.845, 0]); // seat trim

  // steering column, headset, chrome-ringed headlight
  scooter.add(tube([0.53, 1.12, 0], [0.5, 1.3, 0], 0.055, paint));
  const nacelle = add(new THREE.SphereGeometry(1, 32, 20), paint, [0.5, 1.33, 0]); nacelle.scale.set(0.17, 0.095, 0.13);
  add(new THREE.TorusGeometry(0.066, 0.016, 14, 36), chrome, [0.655, 1.335, 0], [0, Math.PI / 2, 0]);
  const lampMat = new THREE.MeshBasicMaterial({ color: '#FFF4D2' });
  add(new THREE.CircleGeometry(0.062, 32), lampMat, [0.662, 1.335, 0], [0, Math.PI / 2, 0]);

  // handlebar, grips, long chrome mirror stalks
  add(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 14), chrome, [0.45, 1.37, 0], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.032, 0.032, 0.13, 14), darkMat, [0.45, 1.37, s * 0.36], [Math.PI / 2, 0, 0]);
    scooter.add(tube([0.45, 1.39, s * 0.2], [0.36, 1.74, s * 0.38], 0.011, chrome));
    const mirror = add(new THREE.SphereGeometry(1, 24, 16), chrome, [0.36, 1.78, s * 0.39]); mirror.scale.set(0.022, 0.075, 0.075);
  }

  // tail light, number plate, exhaust
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xb8432d });
  add(new THREE.BoxGeometry(0.05, 0.08, 0.16), tailMat, [-1.2, 0.7, 0]);
  add(new THREE.BoxGeometry(0.02, 0.1, 0.17), plateMat, [-1.19, 0.56, 0], [0, 0, -0.25]);
  add(new THREE.CylinderGeometry(0.055, 0.065, 0.42, 20), chrome, [-0.78, 0.2, 0.26], [0, 0, Math.PI / 2]);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 14), darkMat, [-1.0, 0.205, 0.26], [0, 0, Math.PI / 2]);
  const exhaustTip = new THREE.Object3D(); exhaustTip.position.set(-1.04, 0.205, 0.26); scooter.add(exhaustTip);

  const rig = new THREE.Group(); // handles lean/vibration
  scooter.position.x = 0.0;
  rig.add(scooter);
  const holder = new THREE.Group(); // handles spin + travel
  holder.add(rig);
  scene.add(holder);

  scooter.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  // ground that catches the long shadow and fades into the haze
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: C.ground, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -100); ground.receiveShadow = true;
  scene.add(ground);

  // light glows (headlight + tail light) that bloom when the engine starts
  function glowTexture(rgb) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.25, `rgba(${rgb},.55)`); g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  }
  const headGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('255,244,214'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false }));
  headGlow.position.set(0.7, 1.335, 0); headGlow.scale.setScalar(0.6); scooter.add(headGlow);
  const tailGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('255,80,50'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false }));
  tailGlow.position.set(-1.24, 0.7, 0); tailGlow.scale.setScalar(0.5); scooter.add(tailGlow);

  // blob shadow (soft contact shadow under the wheels)
  function blobTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(28,28,30,0.35)'); g.addColorStop(1, 'rgba(28,28,30,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); return t;
  }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.8), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.6 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.005;
  scene.add(shadow);

  // road (appears when the engine starts)
  const roadGroup = new THREE.Group();
  const roadMat = new THREE.MeshBasicMaterial({ color: C.road, transparent: true, opacity: 0, depthWrite: false });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 220), roadMat);
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0.001, -95); roadGroup.add(road);
  const edgeMat = new THREE.MeshBasicMaterial({ color: '#FBF7EC', transparent: true, opacity: 0, depthWrite: false });
  for (const x of [-1.4, 1.4]) {
    const e = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 220), edgeMat);
    e.rotation.x = -Math.PI / 2; e.position.set(x, 0.002, -95); roadGroup.add(e);
  }
  const dashMat = new THREE.MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0, depthWrite: false });
  for (let i = 0; i < 40; i++) {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.9), dashMat);
    d.rotation.x = -Math.PI / 2; d.position.set(0, 0.003, -2.2 - i * 3.0); roadGroup.add(d);
  }
  scene.add(roadGroup);

  // cartoon smoke puffs (3D sprites)
  function puffTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const blobs = [[64, 70, 40], [40, 74, 26], [88, 74, 26], [64, 46, 26]];
    if (CONFIG.outline) {
      x.fillStyle = C.ink; blobs.forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r + 4, 0, Math.PI * 2); x.fill(); });
      x.fillStyle = C.smoke; blobs.forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, Math.PI * 2); x.fill(); });
    } else {
      blobs.forEach(([a, b, r]) => {
        const g = x.createRadialGradient(a - r * 0.3, b - r * 0.35, r * 0.1, a, b, r);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.75, '#f1eee7'); g.addColorStop(1, 'rgba(225,220,210,0)');
        x.fillStyle = g; x.beginPath(); x.arc(a, b, r, 0, Math.PI * 2); x.fill();
      });
    }
    return new THREE.CanvasTexture(c);
  }
  const puffTex = puffTexture();
  const puffs = [];
  const tmpV = new THREE.Vector3();
  function spawnPuff(t, big = 1) {
    const m = CONFIG.outline ? new THREE.SpriteMaterial({ map: puffTex, alphaTest: 0.5, depthWrite: true })
      : new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false });
    const s = new THREE.Sprite(m);
    exhaustTip.getWorldPosition(tmpV);
    s.position.copy(tmpV);
    s.userData = { o: tmpV.clone(), born: t, life: 1.1 + Math.random() * 0.5, big: (0.22 + Math.random() * 0.14) * big,
      vx: (Math.random() - 0.5) * 0.5, vy: 0.35 + Math.random() * 0.3, vz: 0.1 + Math.random() * 0.2, rot: Math.random() * 6 };
    m.rotation = s.userData.rot;
    scene.add(s); puffs.push(s);
  }

  // ---- full-screen fog (2D) ----
  let W = 1, H = 1, fogPuffs = [], fogCenter = null;
  function buildFog() {
    fogPuffs = [];
    const R = Math.max(W, H);
    const cx = fogCenter ? fogCenter.x : W / 2, cy = fogCenter ? fogCenter.y : H * 0.45;
    const cols = 9, rows = 7;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = (i + 0.5) / cols * W + (Math.random() - 0.5) * W / cols;
      const y = (j + 0.5) / rows * H + (Math.random() - 0.5) * H / rows;
      const d = Math.hypot(x - cx, y - cy) / R;
      fogPuffs.push({ x, y, r: R * (0.12 + Math.random() * 0.08), delay: d * 0.7 + Math.random() * 0.1,
        dx: (x - cx) / R, dy: (y - cy) / R });
    }
    // a few small puffs right where the scooter disappeared, so the cloud grows out of it
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      fogPuffs.push({ x: cx + Math.cos(a) * R * 0.03, y: cy + Math.sin(a) * R * 0.02, r: R * (0.06 + Math.random() * 0.03),
        delay: 0.02 * k, dx: Math.cos(a) * 0.3, dy: Math.sin(a) * 0.3 });
    }
    fogPuffs.sort((a, b) => b.delay - a.delay); // far puffs drawn first
  }
  function drawFog(t) {
    fctx.clearRect(0, 0, W, H);
    if (t < T.fogStart) return;
    const inP = prog(t, T.fogStart, T.fogFull);
    const outP = prog(t, T.fogFull, T.clearEnd);
    const items = fogPuffs.map((p) => {
      const local = clamp((inP * 1.6 - p.delay) / 0.8);
      let r = local > 0 ? p.r * (0.35 + 0.65 * easeOut(local)) : 0, x = p.x, y = p.y, a = 1;
      if (outP > 0) {
        const o = easeInOut(clamp(outP * 1.25 - p.delay * 0.35));
        r *= 1 + o * 0.5; x += p.dx * W * o * 0.6; y += p.dy * H * o * 0.6 - o * 40; a = 1 - o;
      }
      return { x, y, r, a };
    }).filter((p) => p.r > 1 && p.a > 0.01);
    const dpr = fogCanvas.width / W;
    fctx.save(); fctx.scale(dpr, dpr);
    // outlines first, then fills → only the outer edge of the cloud keeps an ink line
    const lineA = outP > 0 ? clamp(1 - outP * 2.2) : 1;
    if (!CONFIG.outline) {
      // pass 1: soft shadow under the cloud; pass 2 (below) covers the inner shadows
      fctx.shadowColor = 'rgba(60,50,30,' + (0.16 * lineA) + ')'; fctx.shadowBlur = 28; fctx.shadowOffsetY = 6;
      fctx.fillStyle = C.smoke;
      items.forEach((p) => { fctx.globalAlpha = p.a; fctx.beginPath(); fctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); fctx.fill(); });
      fctx.shadowColor = 'transparent'; fctx.shadowBlur = 0; fctx.shadowOffsetY = 0;
    } else if (lineA > 0) {
      fctx.fillStyle = C.ink;
      items.forEach((p) => { fctx.globalAlpha = p.a * lineA; fctx.beginPath(); fctx.arc(p.x, p.y, p.r + 3, 0, Math.PI * 2); fctx.fill(); });
    }
    fctx.fillStyle = C.smoke;
    items.forEach((p) => { fctx.globalAlpha = p.a; fctx.beginPath(); fctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); fctx.fill(); });
    fctx.restore();
  }

  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    // small screens: Sound/Skip move to the top bar so the subtitles have the whole bottom bar
    const bar = W < 760 ? barTop : barBot; bar.append(soundBtn, skipBtn);
    renderer.setSize(W, H, false);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fogCanvas.width = W * dpr; fogCanvas.height = H * dpr;
    camera.aspect = W / H;
    // narrow screens: pull the camera back so the scooter still fits
    const halfV = Math.tan((camera.fov * Math.PI) / 360);
    fitScale = Math.max(1, (1.75 / (halfV * camera.aspect)) / 6.2);
    camera.updateProjectionMatrix();
    buildFog();
  }
  resize();
  window.addEventListener('resize', resize);

  // ---- sound ----
  let engine = null;
  soundBtn.addEventListener('click', () => {
    if (!engine) engine = createEngineSound();
    if (!engine) return;
    if (engine.on) { engine.disable(); soundBtn.setAttribute('aria-pressed', 'false'); soundBtn.textContent = '🔈 Sound'; }
    else { engine.enable(); soundBtn.setAttribute('aria-pressed', 'true'); soundBtn.textContent = '🔊 Sound on'; }
  });

  // ---- camera: one continuous take ----
  // keyframes are [camera position, look-at target] in world space (scooter at the origin)
  const shotA = {
    pos: new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.85, 1.0, 1.9),     // low close-up on the headlight
      new THREE.Vector3(2.6, 0.75, 3.2),     // pulling back as it turns
      new THREE.Vector3(1.2, 0.85, 5.3),
      new THREE.Vector3(0.0, 0.92, 5.9),     // settles low, behind the scooter
    ], false, 'catmullrom', 0.4),
    tgt: new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.45, 1.15, 0.35),
      new THREE.Vector3(0.1, 0.8, 0),
      new THREE.Vector3(0.0, 0.72, 0),
      new THREE.Vector3(0.0, 0.7, 0),
    ], false, 'catmullrom', 0.4),
  };
  const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3(), tmpOff = new THREE.Vector3();

  // ---- timeline ----
  const spinFrom = -0.65, spinTo = Math.PI / 2 + Math.PI * 2; // full turn, ends facing away from the viewer
  let lastPuff = 0, ended = false, clearedBg = false;
  let start = performance.now(), simT = 0;
  let answered = !!CONFIG.paused, waiting = false, drift = 0, lastNow = performance.now(), pausedAt = null, pausedTotal = 0, askTimer = null, curSub = '';
  function ride() {
    if (answered) return;
    answered = true; waiting = false; clearTimeout(askTimer);
    ask.classList.remove('on');
  }
  yesBtn.addEventListener('click', ride);
  noBtn.addEventListener('click', () => skip());

  function update(t) {
    renderer.domElement.style.opacity = String(easeOut(prog(t, 0.15, 0.15 + T.fadeIn * 1.4)));
    root.classList.toggle('si-bars', t > 0.05 && t < T.fogFull + 0.15);
    // subtitles
    let want = '';
    for (const [k, a, b] of SUBS) if (t >= a && t < b && L[k]) want = L[k];
    if (t >= T.ask && !answered) want = '';
    if (want !== curSub) {
      curSub = want; sub.classList.remove('on');
      if (want) { sub.textContent = want; void sub.offsetWidth; sub.classList.add('on'); }
    }
    // the question
    if (t >= T.ask && !answered && !waiting) {
      waiting = true; ask.classList.add('on');
      askTimer = setTimeout(ride, (CONFIG.askTimeout || 6) * 1000);
    }

    // spin (pop-in scale at the start)
    const sp = easeInOut(prog(t, T.spinStart, T.spinEnd));
    holder.rotation.y = spinFrom + (spinTo - spinFrom) * sp;
    holder.scale.setScalar(1);

    // engine rev: vibration + lights
    const rev = prog(t, T.revStart, T.revEnd);
    const riding = prog(t, T.rideStart, T.rideEnd);
    const vib = (t > T.revStart && t < T.fogFull) ? (1 - riding * 0.6) : 0;
    rig.position.y = vib ? Math.sin(t * 70) * 0.012 * vib : 0;
    rig.rotation.x = vib ? Math.sin(t * 53) * 0.01 * vib : 0;
    lampMat.color.set(t > T.revStart ? 0xffffff : 0xfff4d2);
    tailMat.color.set(t > T.revStart ? 0xff5a3c : 0xb8432d);

    // ride away
    const rideP = easeIn(riding);
    holder.position.z = -48 * rideP;
    rig.rotation.z = -0.08 * Math.sin(Math.PI * clamp(riding * 1.4)); // small wheelie lean on take-off
    wheels.forEach((w) => (w.rotation.z = -(riding > 0 ? rideP * 120 : 0) - (rev > 0 ? rev * 2 : 0)));
    shadow.position.set(holder.position.x, 0.005, holder.position.z);
    shadow.material.opacity = 1;

    // camera
    const shotT = easeInOut(prog(t, 0, T.spinEnd));
    shotA.pos.getPoint(shotT, camPos); shotA.tgt.getPoint(shotT, camTgt);
    // slow push-in during the rev, then a low follow as it rides off into the haze
    const push = easeInOut(rev) * (1 - riding);
    camPos.z -= 0.5 * push; camPos.y -= 0.06 * push;
    const follow = easeInOut(riding);
    camPos.z -= 1.4 * follow; camPos.y -= 0.12 * follow;
    camTgt.z -= 14 * follow; camTgt.y -= 0.15 * follow;
    // while it waits for an answer the camera keeps breathing (slow drift), so it never looks frozen
    const driftAmt = 1 - prog(t, T.ask, T.ask + 0.8) * (answered ? 1 : 0);
    camPos.x += Math.sin(drift * 0.7) * 0.25 * driftAmt; camPos.y += Math.sin(drift * 0.5) * 0.04 * driftAmt;
    // ease back + up while the question is on screen (leaves the sky free for it), glide back in for the ride
    const askAmt = easeInOut(clamp(drift / 1.2)) * (1 - easeInOut(prog(t, T.ask, T.ask + 0.8)));
    camPos.z += 1.8 * askAmt; camPos.y += 0.3 * askAmt; camTgt.y += 0.5 * askAmt;
    // narrow screens: same framing, further away
    tmpOff.copy(camPos).sub(camTgt).multiplyScalar(fitScale); camPos.copy(camTgt).add(tmpOff);
    // handheld shake on the rev
    const shake = (t > T.revStart && t < T.rideStart + 0.5) ? 0.012 * (1 - prog(t, T.rideStart, T.rideStart + 0.5)) : 0;
    camPos.x += Math.sin(t * 37) * shake; camPos.y += Math.sin(t * 51 + 1) * shake;
    camera.position.copy(camPos); camera.lookAt(camTgt);
    scene.userData.dome.position.copy(camPos);

    // lights bloom on
    const lightsOn = easeOut(prog(t, T.revStart, T.revStart + 0.35));
    headGlow.material.opacity = 0.9 * lightsOn; tailGlow.material.opacity = 0.8 * lightsOn;
    tailGlow.scale.setScalar(0.25 + 0.15 * lightsOn);

    // the sun (and its shadow) follow the scooter
    sun.target.position.copy(holder.position);
    sun.position.copy(holder.position).add(SUN_OFFSET);

    // road fades in with the engine
    const roadA = easeOut(prog(t, T.revStart - 0.2, T.rideStart + 0.2));
    roadMat.opacity = roadA; edgeMat.opacity = roadA * 0.8; dashMat.opacity = roadA;

    // exhaust puffs
    if (t > T.revStart && t < T.rideEnd) {
      const gap = t < T.rideStart ? 0.09 : 0.045;
      if (t - lastPuff > gap) { spawnPuff(t, t < T.rideStart ? 0.9 : 1.25); lastPuff = t; }
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const s = puffs[i], u = s.userData, age = (t - u.born) / u.life;
      if (age >= 1 || age < 0) { scene.remove(s); s.material.dispose(); puffs.splice(i, 1); continue; }
      const dt = t - u.born;
      s.position.set(u.o.x + u.vx * dt, u.o.y + u.vy * dt, u.o.z + u.vz * dt);
      // cartoon puff: grows, then shrinks away (no see-through fading)
      const grow = age < 0.7 ? easeOut(age / 0.7) : 1 - easeIn((age - 0.7) / 0.3);
      s.scale.setScalar(u.big * (0.4 + 2.2 * grow) * (age < 0.7 ? 1 : (CONFIG.outline ? grow : 1)));
      if (!CONFIG.outline) s.material.opacity = age < 0.55 ? 1 : 1 - (age - 0.55) / 0.45;
    }

    // sound
    if (engine && engine.on) {
      let rpm = 0, vol = 0;
      if (t > T.revStart) { vol = 1; rpm = 0.25 + 0.5 * Math.sin(Math.PI * rev) * (1 - riding); }
      if (riding > 0) rpm = 0.3 + 0.7 * riding;
      if (t > T.rideEnd - 0.4) vol = 1 - prog(t, T.rideEnd - 0.4, T.fogFull);
      engine.set(rpm, vol);
    }

    if (t >= T.fogStart && !fogCenter) {
      const v = new THREE.Vector3(); exhaustTip.getWorldPosition(v); v.project(camera);
      fogCenter = { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H };
      buildFog();
    }
    drawFog(t);

    // once the screen is covered: drop the 3D scene + paper so the homepage shows through as the fog clears
    if (t >= T.fogFull && !clearedBg) {
      clearedBg = true;
      reveal(); // homepage intro starts behind the smoke, so the smoke clears onto it
      renderer.domElement.style.visibility = 'hidden';
      root.classList.add('si-clear', 'si-hide-ui');
    }
    if (t >= T.clearEnd && !ended) end();
  }

  function frame() {
    if (ended) return;
    const now = performance.now();
    if (waiting) drift += (now - lastNow) / 1000;
    lastNow = now;
    if (waiting) { if (pausedAt === null) pausedAt = now; }
    else if (pausedAt !== null) { pausedTotal += now - pausedAt; pausedAt = null; }
    if (!CONFIG.paused) simT = waiting ? T.ask : (now - start - pausedTotal) / 1000;
    update(simT);
    if (!clearedBg) renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  function end() {
    if (ended === true) return;
    ended = true;
    try { localStorage.setItem(CONFIG.storageKey, '1'); } catch (e) {}
    window.removeEventListener('resize', resize);
    window.removeEventListener('keydown', onKey);
    if (engine) engine.close();
    renderer.dispose();
    root.remove();
    running = false;
    finish();
  }
  function skip() {
    if (ended) return;
    clearTimeout(askTimer);
    reveal();
    root.style.transition = 'opacity .35s ease';
    root.style.opacity = '0';
    root.classList.add('si-hide-ui');
    setTimeout(end, 360);
    ended = 'skipping';
  }
  function onKey(e) {
    if (e.key === 'Escape') skip();
    else if (e.key === 'Enter' && waiting && document.activeElement !== noBtn) { e.preventDefault(); ride(); }
  }
  skipBtn.addEventListener('click', skip);
  window.addEventListener('keydown', onKey);

  // testing hook: render a specific moment
  window.ScooterIntro._seek = (t) => { simT = t; update(t); if (!clearedBg) renderer.render(scene, camera); };

  requestAnimationFrame(frame);
}

window.ScooterIntro = { play: () => play({}) };

function boot() {
  if (CONFIG.autoplay && shouldPlay()) play();
  else finish();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
