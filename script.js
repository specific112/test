import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ---------------------------------------------------------------
//  Config
// ---------------------------------------------------------------
const isMobile =
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 0 && window.innerWidth < 900);

const lowMode = new URLSearchParams(location.search).has('low');
const COUNT = lowMode ? 1200 : isMobile ? 11000 : 18000;
const STAR_COUNT = 220;

const HEART_SCALE = 1.9;          // world units
const FORM_DURATION = 3.4;        // seconds a particle takes to arrive
const MAX_STAGGER = 1.6;          // seconds of random start delay
const START_DELAY = 0.9;          // before formation begins
const T_PHOTO = 7.2;              // seconds -> photo appears
const T_TITLE = 8.6;              // seconds -> title appears
const T_SUBTITLE = 10.4;          // seconds -> subtitle appears
const BEAT_PERIOD = 1.25;         // seconds per heartbeat

// ---------------------------------------------------------------
//  Renderer / Scene / Camera
// ---------------------------------------------------------------
const container = document.getElementById('scene');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.75 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0.3, 6.6);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.enableZoom = false;
controls.enablePan = false;
controls.rotateSpeed = 0.55;
controls.minPolarAngle = Math.PI * 0.28;
controls.maxPolarAngle = Math.PI * 0.72;

// ---------------------------------------------------------------
//  Heart group
// ---------------------------------------------------------------
const heart = new THREE.Group();
scene.add(heart);

// ---------------------------------------------------------------
//  Heart surface (implicit 3D heart) — filled volume sampling
//  (x^2 + 9/4 y^2 + z^2 - 1)^3 - x^2 z^3 - 9/80 y^2 z^3 <= 0
//  Equation axis: x (width), z (height/up), y (depth)
// ---------------------------------------------------------------
function heartTarget() {
  for (;;) {
    const x = (Math.random() * 2 - 1) * 1.35;
    const y = (Math.random() * 2 - 1) * 1.0;
    const z = (Math.random() * 2 - 1) * 1.5;
    const f = x * x + (9 / 4) * y * y + z * z - 1;
    const v = f * f * f - x * x * z * z * z - (9 / 80) * y * y * z * z * z;
    if (v <= 0) {
      // map equation (x, depth=y, up=z) -> world (x, up=y, depth=z)
      return new THREE.Vector3(x * HEART_SCALE, z * HEART_SCALE, y * HEART_SCALE);
    }
  }
}

const targets = [];
const starts = [];
const delays = new Float32Array(COUNT);
const phases = new Float32Array(COUNT);
const amps = new Float32Array(COUNT);
const drift = new Float32Array(COUNT);

const tempColor = new THREE.Color();

for (let i = 0; i < COUNT; i++) {
  const t = heartTarget();
  targets.push(t.x, t.y, t.z);

  const rad = 3.5 + Math.random() * 3.5;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  starts.push(
    rad * Math.sin(phi) * Math.cos(theta),
    rad * Math.sin(phi) * Math.sin(theta),
    rad * Math.cos(phi)
  );

  delays[i] = START_DELAY + Math.random() * MAX_STAGGER;
  phases[i] = Math.random() * Math.PI * 2;
  amps[i] = 0.4 + Math.random() * 1.1;
}

// per-particle colors + sizes
const colors = new Float32Array(COUNT * 3);
const sizes = new Float32Array(COUNT);

for (let i = 0; i < COUNT; i++) {
  const r = Math.random();
  let c;
  if (r < 0.10) {
    c = tempColor.setHSL(0.55, 0.85, 0.8);       // soft ice-white/blue tint
  } else if (r < 0.85) {
    c = tempColor.setHSL(0.93 + Math.random() * 0.045, 0.95, 0.62 + Math.random() * 0.12); // pink/magenta
  } else {
    c = tempColor.setHSL(0.87 + Math.random() * 0.05, 0.9, 0.75); // lighter warm pink
  }
  colors[i * 3] = c.r;
  colors[i * 3 + 1] = c.g;
  colors[i * 3 + 2] = c.b;
  sizes[i] = 2.2 + Math.random() * 4.6;
}

// ---------------------------------------------------------------
//  Geometry + Shader
// ---------------------------------------------------------------
const positions = new Float32Array(COUNT * 3);
for (let i = 0; i < COUNT; i++) {
  positions[i * 3] = starts[i * 3];
  positions[i * 3 + 1] = starts[i * 3 + 1];
  positions[i * 3 + 2] = starts[i * 3 + 2];
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

const material = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uBrightness: { value: 1.0 },
    uPixelRatio: { value: renderer.getPixelRatio() },
  },
  vertexShader: `
    attribute float aSize;
    attribute vec3 aColor;
    uniform float uTime;
    uniform float uPixelRatio;
    varying vec3 vColor;
    void main() {
      vColor = aColor;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * uPixelRatio * (300.0 / -mvPosition.z);
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: `
    uniform float uBrightness;
    varying vec3 vColor;
    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float d = length(c);
      float core = smoothstep(0.5, 0.02, d);
      float glow = core * core;
      vec3 col = vColor * uBrightness * (1.0 + 0.6 * glow);
      gl_FragColor = vec4(col, glow);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

const points = new THREE.Points(geometry, material);
heart.add(points);

// ---------------------------------------------------------------
//  Twinkling background stars
// ---------------------------------------------------------------
const starPos = new Float32Array(STAR_COUNT * 3);
const starCol = new Float32Array(STAR_COUNT * 3);
const starSize = new Float32Array(STAR_COUNT);

for (let i = 0; i < STAR_COUNT; i++) {
  const rad = 8 + Math.random() * 9;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  starPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
  starPos[i * 3 + 1] = rad * Math.sin(phi) * Math.sin(theta);
  starPos[i * 3 + 2] = rad * Math.cos(phi) * 0.6;
  tempColor.setHSL(0.92, 0.9, 0.72 + Math.random() * 0.25);
  starCol[i * 3] = tempColor.r;
  starCol[i * 3 + 1] = tempColor.g;
  starCol[i * 3 + 2] = tempColor.b;
  starSize[i] = 1.4 + Math.random() * 2.2;
}

const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
starGeo.setAttribute('aColor', new THREE.BufferAttribute(starCol, 3));
starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));

const starMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uBrightness: { value: 0.8 },
    uPixelRatio: { value: renderer.getPixelRatio() },
  },
  vertexShader: material.vertexShader,
  fragmentShader: material.fragmentShader,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

const stars = new THREE.Points(starGeo, starMat);
scene.add(stars);

// ---------------------------------------------------------------
//  Sparkle burst system (magical dust)
// ---------------------------------------------------------------
const SPARK_COUNT = 420;
const sparkPos = new Float32Array(SPARK_COUNT * 3);
const sparkCol = new Float32Array(SPARK_COUNT * 3);
const sparkSize = new Float32Array(SPARK_COUNT);
const sparkVel = [];
const sparkLife = new Float32Array(SPARK_COUNT);
const sparkMaxLife = new Float32Array(SPARK_COUNT);

for (let i = 0; i < SPARK_COUNT; i++) {
  sparkPos[i * 3] = 0;
  sparkPos[i * 3 + 1] = -9999; // hidden
  sparkPos[i * 3 + 2] = 0;
  tempColor.setHSL(0.93 + Math.random() * 0.05, 0.95, 0.75 + Math.random() * 0.2);
  sparkCol[i * 3] = tempColor.r;
  sparkCol[i * 3 + 1] = tempColor.g;
  sparkCol[i * 3 + 2] = tempColor.b;
  sparkSize[i] = 2 + Math.random() * 5;
  sparkVel.push(new THREE.Vector3());
  sparkLife[i] = 0;
  sparkMaxLife[i] = 1;
}

const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
sparkGeo.setAttribute('aColor', new THREE.BufferAttribute(sparkCol, 3));
sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sparkSize, 1));

const sparkMat = ShaderLikeMaterial();
scene.add(new THREE.Points(sparkGeo, sparkMat));

function ShaderLikeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBrightness: { value: 1.6 },
      uPixelRatio: { value: renderer.getPixelRatio() },
    },
    vertexShader: `
      attribute float aSize;
      attribute vec3 aColor;
      uniform float uPixelRatio;
      varying vec3 vColor;
      void main() {
        vColor = aColor;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (300.0 / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uBrightness;
      varying vec3 vColor;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        float glow = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vColor * uBrightness * (1.0 + glow), glow);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function sparkleBurst(position) {
  const p = position || new THREE.Vector3(0, 0.1, 1.2);
  for (let i = 0; i < SPARK_COUNT; i++) {
    sparkPos[i * 3] = p.x;
    sparkPos[i * 3 + 1] = p.y;
    sparkPos[i * 3 + 2] = p.z;
    const speed = 0.8 + Math.random() * 2.6;
    sparkVel[i].set(
      (Math.random() - 0.5) * 3.2,
      (Math.random() - 0.5) * 3.2 + 0.6,
      (Math.random() - 0.5) * 2.5
    ).normalize().multiplyScalar(speed);
    sparkLife[i] = 1;
    sparkMaxLife[i] = 0.9 + Math.random() * 1.1;
  }
}

// ---------------------------------------------------------------
//  Heartbeat kick management
// ---------------------------------------------------------------
const kicks = [];

function addKick(strength, at) {
  kicks.push({ t: at, strength });
}

addKick(0.14, START_DELAY + MAX_STAGGER + FORM_DURATION + 0.4); // first strong beat
addKick(0.10, START_DELAY + MAX_STAGGER + FORM_DURATION + 1.7);
addKick(0.08, START_DELAY + MAX_STAGGER + FORM_DURATION + 3.0);

// ---------------------------------------------------------------
//  Timing / phases
// ---------------------------------------------------------------
const startTime = performance.now();
const photo = document.getElementById('photo-wrap');
const title = document.getElementById('title');
const subtitle = document.getElementById('subtitle');
const loader = document.getElementById('loader');
const restartBtn = document.getElementById('restart');

let loaderHidden = false;
let pointerX = 0;
let pointerY = 0;

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

// ---------------------------------------------------------------
//  Per-frame particle update
// ---------------------------------------------------------------
function updateParticles(elapsed) {
  const arr = geometry.attributes.position.array;
  for (let i = 0; i < COUNT; i++) {
    const i3 = i * 3;
    const progress = Math.min(1, Math.max(0, (elapsed - delays[i]) / FORM_DURATION));
    const e = easeInOutCubic(progress);

    const sx = starts[i3], sy = starts[i3 + 1], sz = starts[i3 + 2];
    const tx = targets[i3], ty = targets[i3 + 1], tz = targets[i3 + 2];

    // swirl while converging
    const s = 1 - e;
    const sw = 1.1 * s;
    const w = phases[i] + elapsed * 1.6;
    const ox = Math.sin(w) * sw;
    const oy = Math.cos(w * 1.3) * sw;
    const oz = Math.sin(w * 0.7 + 1.3) * sw;

    // gentle float after arrival + rare drift-away
    let fx = 0, fy = 0, fz = 0;
    if (e > 0.999) {
      const p2 = phases[i];
      const t = elapsed;
      const amp = 0.06 + 0.05 * Math.sin(p2 * 7 + i);
      fx = Math.sin(t * 1.1 + p2) * amp * amps[i];
      fy = Math.cos(t * 0.9 + p2 * 1.7) * amp * amps[i];
      fz = Math.sin(t * 0.7 + p2 * 2.3) * amp * amps[i];
      if (drift[i] > 0.0005) {
        fx += (tx - sx) * 0.02 * drift[i];
        fy += (ty - sy) * 0.02 * drift[i];
        fz += (tz - sz) * 0.02 * drift[i];
        drift[i] *= 0.985;
      }
    }

    arr[i3] = sx + (tx - sx) * e + ox + fx;
    arr[i3 + 1] = sy + (ty - sy) * e + oy + fy;
    arr[i3 + 2] = sz + (tz - sz) * e + oz + fz;
  }
  geometry.attributes.position.needsUpdate = true;
}

// occasionally send a particle wandering away
setInterval(() => {
  const n = 3 + Math.floor(Math.random() * 4);
  for (let k = 0; k < n; k++) {
    drift[Math.floor(Math.random() * COUNT)] = 1;
  }
}, 1600);

// ---------------------------------------------------------------
//  Interaction — rotate + parallax + tap burst
// ---------------------------------------------------------------
function updateParallax(e) {
  pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
  pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
}

let downX = 0, downY = 0, downT = 0, dragging = false;

renderer.domElement.addEventListener('pointerdown', (e) => {
  downX = e.clientX;
  downY = e.clientY;
  downT = performance.now();
  dragging = true;
  updateParallax(e);
});

renderer.domElement.addEventListener('pointermove', (e) => {
  updateParallax(e);
});

window.addEventListener('pointerup', (e) => {
  const dx = e.clientX - downX;
  const dy = e.clientY - downY;
  const dt = performance.now() - downT;
  dragging = false;
  if (dt < 350 && Math.hypot(dx, dy) < 10) {
    addKick(0.14, performance.now() / 1000);
    sparkleBurst();
  }
});

// ---------------------------------------------------------------
//  DOM reveal sequence
// ---------------------------------------------------------------
const showPhoto = () => photo.classList.add('show');
const showTitle = () => {
  title.classList.add('show');
  sparkleBurst();
};
const showSubtitle = () => subtitle.classList.add('show');
const showRestart = () => restartBtn.classList.add('show');

// ---------------------------------------------------------------
//  Beat helpers
// ---------------------------------------------------------------
function computePulse(elapsed) {
  const beat = Math.pow(Math.max(0, Math.sin((elapsed * Math.PI * 2) / BEAT_PERIOD)), 6);
  let pulse = 1 + 0.035 * beat;

  for (let i = kicks.length - 1; i >= 0; i--) {
    const k = kicks[i];
    const dt = elapsed - k.t;
    if (dt < 0) continue;
    if (dt > 0.8) {
      kicks.splice(i, 1);
      continue;
    }
    pulse += k.strength * Math.sin((dt / 0.8) * Math.PI);
  }
  return { pulse, beat };
}

// ---------------------------------------------------------------
//  Main loop
// ---------------------------------------------------------------
let scheduled = { photo: false, title: false, subtitle: false, restart: false };

function animate() {
  requestAnimationFrame(animate);

  const now = performance.now();
  const elapsed = (now - startTime) / 1000;

  updateParticles(elapsed);

  const { pulse, beat } = computePulse(elapsed);
  heart.scale.setScalar(pulse);
  material.uniforms.uBrightness.value = 0.75 + 0.55 * beat;
  material.uniforms.uTime.value = elapsed;
  starMat.uniforms.uTime.value = elapsed;
  sparkMat.uniforms.uTime.value = elapsed;

  // twinkle stars
  const sp = starGeo.attributes.position.array;
  for (let i = 0; i < STAR_COUNT; i++) {
    const i3 = i * 3;
    sp[i3 + 1] += Math.sin(elapsed * 0.8 + i) * 0.0008;
  }
  starGeo.attributes.position.needsUpdate = true;

  // sparkles
  const spa = sparkGeo.attributes.position.array;
  for (let i = 0; i < SPARK_COUNT; i++) {
    if (sparkLife[i] <= 0) {
      spa[i * 3 + 1] = -9999;
      continue;
    }
    sparkLife[i] -= 0.016;
    const v = sparkVel[i];
    v.multiplyScalar(0.97);
    spa[i * 3] += v.x * 0.016;
    spa[i * 3 + 1] += v.y * 0.016;
    spa[i * 3 + 2] += v.z * 0.016;
  }
  sparkGeo.attributes.position.needsUpdate = true;
  sparkMat.uniforms.uBrightness.value = 1.4 + 0.6 * Math.sin(elapsed * 6);

  // parallax on heart (smooth)
  heart.rotation.y += ((pointerX * 0.25 - heart.rotation.y) * 0.02);
  heart.rotation.x += ((pointerY * 0.12 - heart.rotation.x) * 0.02);

  controls.update();

  // DOM sequence
  if (!scheduled.photo && elapsed >= T_PHOTO) { scheduled.photo = true; showPhoto(); }
  if (!scheduled.title && elapsed >= T_TITLE) { scheduled.title = true; showTitle(); }
  if (!scheduled.subtitle && elapsed >= T_SUBTITLE) { scheduled.subtitle = true; showSubtitle(); }
  if (!scheduled.restart && elapsed >= T_SUBTITLE + 1.2) { scheduled.restart = true; showRestart(); }

  if (!loaderHidden && elapsed > 1.2) {
    loaderHidden = true;
    loader.classList.add('hidden');
  }

  renderer.render(scene, camera);
}

// ---------------------------------------------------------------
//  Resize
// ---------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// touch: keep browser from scrolling while rotating
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

restartBtn.addEventListener('click', () => location.reload());

// hide restart until after reveal (kept in CSS too)
animate();
