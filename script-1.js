/**
 * ============================================================
 * HAPPY HOLI 2026 — IMAX CINEMATIC EXPERIENCE
 * script.js — WebGL Engine + Particle System + UI Logic
 * ============================================================
 */

'use strict';

// ─────────────────────────────────────────────
// GLOBAL STATE
// ─────────────────────────────────────────────
const STATE = {
  userName: '',
  muted: false,
  stormActive: false,
  visheshVisible: false,
  audioStarted: false,
  time: 0,
  particleCount: 0,
  MAX_PARTICLES: 8000,
};

// ─────────────────────────────────────────────
// THREE.JS SCENE SETUP
// ─────────────────────────────────────────────
const canvas = document.getElementById('glCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.4;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0a0005, 0.018);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 0, 60);

// ─────────────────────────────────────────────
// HOLI COLOR PALETTE
// ─────────────────────────────────────────────
const COLORS = [
  new THREE.Color(0xFF00FF), // magenta
  new THREE.Color(0xFF6B00), // saffron
  new THREE.Color(0xFFD700), // gold
  new THREE.Color(0x7B00FF), // purple
  new THREE.Color(0x00FFFF), // cyan
  new THREE.Color(0xFF1493), // pink
  new THREE.Color(0xADFF2F), // lime
  new THREE.Color(0xFF4500), // orange-red
  new THREE.Color(0x00FF88), // spring green
  new THREE.Color(0xFF69B4), // hot pink
];

function randomColor() {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

// ─────────────────────────────────────────────
// BACKGROUND GRADIENT (Sky Sphere)
// ─────────────────────────────────────────────
(function createSky() {
  const geo = new THREE.SphereGeometry(250, 32, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(0x0a0005) },
      uColorB: { value: new THREE.Color(0x1a0030) },
      uColorC: { value: new THREE.Color(0x3d0050) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main(){vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColorA,uColorB,uColorC;
      varying vec3 vPos;
      void main(){
        float t=normalize(vPos).y*.5+.5;
        float pulse=sin(uTime*.5)*.5+.5;
        vec3 col=mix(uColorA,uColorB,t);
        col=mix(col,uColorC*(0.6+pulse*.4),t*t*.8);
        gl_FragColor=vec4(col,1.);
      }
    `,
  });
  scene.add(new THREE.Mesh(geo, mat));
  scene._skyMat = mat;
})();

// ─────────────────────────────────────────────
// AMBIENT PARTICLE SYSTEM (Floating Gulal)
// ─────────────────────────────────────────────
class AmbientParticles {
  constructor(count = 3000) {
    this.count = count;
    this.geo = new THREE.BufferGeometry();
    this.positions = new Float32Array(count * 3);
    this.colors = new Float32Array(count * 3);
    this.sizes = new Float32Array(count);
    this.velocities = new Float32Array(count * 3);
    this.phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      this._initParticle(i, true);
    }

    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));

    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        attribute float size;
        attribute vec3 color;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uTime;
        void main(){
          vColor=color;
          vec4 mv=modelViewMatrix*vec4(position,1.);
          vAlpha=clamp(1.0+mv.z/80.0,0.0,1.0);
          gl_PointSize=size*(300.0/-mv.z);
          gl_Position=projectionMatrix*mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main(){
          vec2 uv=gl_PointCoord-0.5;
          float d=length(uv);
          if(d>0.5)discard;
          float alpha=smoothstep(0.5,0.1,d)*vAlpha;
          gl_FragColor=vec4(vColor,alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });

    this.points = new THREE.Points(this.geo, this.mat);
    scene.add(this.points);
  }

  _initParticle(i, randomY = false) {
    const p = i * 3;
    const spread = 120;
    this.positions[p]     = (Math.random() - 0.5) * spread;
    this.positions[p + 1] = randomY ? (Math.random() - 0.5) * spread : 70 + Math.random() * 20;
    this.positions[p + 2] = (Math.random() - 0.5) * spread;
    const c = randomColor();
    this.colors[p] = c.r; this.colors[p + 1] = c.g; this.colors[p + 2] = c.b;
    this.sizes[i] = 1 + Math.random() * 3;
    this.velocities[p]     = (Math.random() - 0.5) * 0.04;
    this.velocities[p + 1] = -(0.05 + Math.random() * 0.15);
    this.velocities[p + 2] = (Math.random() - 0.5) * 0.04;
    this.phases[i] = Math.random() * Math.PI * 2;
  }

  update(dt) {
    const speed = STATE.stormActive ? 3 : 1;
    for (let i = 0; i < this.count; i++) {
      const p = i * 3;
      this.positions[p]     += this.velocities[p] * speed;
      this.positions[p + 1] += this.velocities[p + 1] * speed + Math.sin(this.phases[i] + STATE.time) * 0.02;
      this.positions[p + 2] += this.velocities[p + 2] * speed;
      if (this.positions[p + 1] < -60) this._initParticle(i);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.mat.uniforms.uTime.value = STATE.time;
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
    scene.remove(this.points);
  }
}

// ─────────────────────────────────────────────
// EXPLOSION SYSTEM
// ─────────────────────────────────────────────
class Explosion {
  constructor(x, y, z, color, count = 200, radius = 1) {
    this.geo = new THREE.BufferGeometry();
    this.count = count;
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sz = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const sp = 0.3 + Math.random() * radius;
      const p = i * 3;
      pos[p] = x; pos[p + 1] = y; pos[p + 2] = z;
      vel[p]     = Math.sin(phi) * Math.cos(theta) * sp;
      vel[p + 1] = Math.sin(phi) * Math.sin(theta) * sp;
      vel[p + 2] = Math.cos(phi) * sp;
      const c = color || randomColor();
      col[p] = c.r; col[p + 1] = c.g; col[p + 2] = c.b;
      sz[i] = 1 + Math.random() * 3;
    }

    this.posArr = pos;
    this.velArr = vel;
    this.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.geo.setAttribute('size', new THREE.BufferAttribute(sz, 1));

    this.mat = new THREE.ShaderMaterial({
      uniforms: { uAlpha: { value: 1.0 } },
      vertexShader: `
        attribute float size;
        attribute vec3 color;
        varying vec3 vColor;
        uniform float uAlpha;
        varying float vA;
        void main(){
          vColor=color;vA=uAlpha;
          vec4 mv=modelViewMatrix*vec4(position,1.);
          gl_PointSize=size*(250.0/-mv.z);
          gl_Position=projectionMatrix*mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vA;
        void main(){
          vec2 uv=gl_PointCoord-0.5;
          float d=length(uv);
          if(d>0.5)discard;
          float a=smoothstep(0.5,0.1,d)*vA;
          gl_FragColor=vec4(vColor,a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });

    this.mesh = new THREE.Points(this.geo, this.mat);
    scene.add(this.mesh);
    this.life = 1.0;
    this.alive = true;
  }

  update() {
    this.life -= 0.015;
    if (this.life <= 0) { this.destroy(); return; }
    this.mat.uniforms.uAlpha.value = this.life;
    for (let i = 0; i < this.count; i++) {
      const p = i * 3;
      this.posArr[p]     += this.velArr[p];
      this.posArr[p + 1] += this.velArr[p + 1] - 0.02; // gravity
      this.posArr[p + 2] += this.velArr[p + 2];
      this.velArr[p] *= 0.97;
      this.velArr[p + 1] *= 0.97;
      this.velArr[p + 2] *= 0.97;
    }
    this.geo.attributes.position.needsUpdate = true;
  }

  destroy() {
    this.alive = false;
    scene.remove(this.mesh);
    this.geo.dispose();
    this.mat.dispose();
  }
}

// ─────────────────────────────────────────────
// CANNON EMITTER
// ─────────────────────────────────────────────
class CannonEmitter {
  constructor(x, y, z, dirX, dirY, dirZ, color) {
    this.origin = { x, y, z };
    this.dir = { x: dirX, y: dirY, z: dirZ };
    this.color = color;
    this.count = 300;
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.count * 3);
    this.vel = new Float32Array(this.count * 3);
    const col = new Float32Array(this.count * 3);
    const sz = new Float32Array(this.count);

    for (let i = 0; i < this.count; i++) {
      this._reset(i);
      const c = color || randomColor();
      const p = i * 3;
      col[p] = c.r; col[p + 1] = c.g; col[p + 2] = c.b;
      sz[i] = 1.5 + Math.random() * 2.5;
    }

    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.geo.setAttribute('size', new THREE.BufferAttribute(sz, 1));

    this.mat = new THREE.ShaderMaterial({
      uniforms: { uAlpha: { value: 0 } },
      vertexShader: `
        attribute float size;attribute vec3 color;
        varying vec3 vColor;uniform float uAlpha;varying float vA;
        void main(){
          vColor=color;vA=uAlpha;
          vec4 mv=modelViewMatrix*vec4(position,1.);
          gl_PointSize=size*(250.0/-mv.z);
          gl_Position=projectionMatrix*mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;varying float vA;
        void main(){
          vec2 uv=gl_PointCoord-0.5;
          float d=length(uv);
          if(d>0.5)discard;
          gl_FragColor=vec4(vColor,smoothstep(0.5,0.05,d)*vA);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });

    this.mesh = new THREE.Points(this.geo, this.mat);
    scene.add(this.mesh);
    this.active = false;
    this.alpha = 0;
  }

  _reset(i) {
    const p = i * 3;
    this.pos[p] = this.origin.x;
    this.pos[p + 1] = this.origin.y;
    this.pos[p + 2] = this.origin.z;
    const sp = 0.5 + Math.random() * 1.2;
    const spread = 0.4;
    this.vel[p]     = this.dir.x * sp + (Math.random() - 0.5) * spread;
    this.vel[p + 1] = this.dir.y * sp + (Math.random() - 0.5) * spread;
    this.vel[p + 2] = this.dir.z * sp + (Math.random() - 0.5) * spread;
  }

  fire(duration = 3000) {
    this.active = true;
    this.alpha = 0;
    this.mat.uniforms.uAlpha.value = 1;
    setTimeout(() => { this.active = false; }, duration);
  }

  update() {
    if (!this.active && this.alpha <= 0) return;
    this.alpha = this.active ? Math.min(1, this.alpha + 0.05) : Math.max(0, this.alpha - 0.05);
    this.mat.uniforms.uAlpha.value = this.alpha;
    for (let i = 0; i < this.count; i++) {
      const p = i * 3;
      this.pos[p]     += this.vel[p];
      this.pos[p + 1] += this.vel[p + 1] - 0.01;
      this.pos[p + 2] += this.vel[p + 2];
      const dist = Math.sqrt(
        (this.pos[p]-this.origin.x)**2 +
        (this.pos[p+1]-this.origin.y)**2 +
        (this.pos[p+2]-this.origin.z)**2
      );
      if (dist > 60) this._reset(i);
    }
    this.geo.attributes.position.needsUpdate = true;
  }

  dispose() {
    scene.remove(this.mesh);
    this.geo.dispose();
    this.mat.dispose();
  }
}

// ─────────────────────────────────────────────
// SHOCKWAVE RING
// ─────────────────────────────────────────────
class Shockwave {
  constructor(x, y, z, color) {
    const geo = new THREE.RingGeometry(0.1, 0.3, 64);
    const mat = new THREE.MeshBasicMaterial({
      color: color || 0xFFFFFF,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.x = Math.PI / 2;
    scene.add(this.mesh);
    this.mat = mat;
    this.alive = true;
  }

  update() {
    const s = this.mesh.scale.x;
    if (s > 40) { this.destroy(); return; }
    const ns = s + 1.2;
    this.mesh.scale.set(ns, ns, 1);
    this.mat.opacity = Math.max(0, 1 - ns / 40);
  }

  destroy() {
    this.alive = false;
    scene.remove(this.mesh);
    this.mat.dispose();
  }
}

// ─────────────────────────────────────────────
// BLOOM LIGHT FLASH
// ─────────────────────────────────────────────
function flashScreen(color = '#FFFFFF', intensity = 0.3) {
  const el = document.getElementById('screenFlash');
  el.style.background = color;
  el.style.opacity = intensity;
  setTimeout(() => { el.style.opacity = 0; }, 150);
}

// ─────────────────────────────────────────────
// POINT LIGHT SYSTEM (Color Shift)
// ─────────────────────────────────────────────
const lights = [];
const lightColors = [0xFF00FF, 0xFF6B00, 0x7B00FF, 0x00FFFF];
lightColors.forEach((c, i) => {
  const light = new THREE.PointLight(c, 2, 150);
  const angle = (i / lightColors.length) * Math.PI * 2;
  light.position.set(Math.cos(angle) * 40, 20, Math.sin(angle) * 40);
  scene.add(light);
  lights.push({ light, angle, base: i });
});

const ambientLight = new THREE.AmbientLight(0x1a0030, 0.8);
scene.add(ambientLight);

// ─────────────────────────────────────────────
// CAMERA DRIFT
// ─────────────────────────────────────────────
const cameraState = {
  targetX: 0, targetY: 0,
  currentX: 0, currentY: 0,
  zoom: 60,
  targetZoom: 60,
};

window.addEventListener('mousemove', (e) => {
  cameraState.targetX = ((e.clientX / window.innerWidth) - 0.5) * 8;
  cameraState.targetY = ((e.clientY / window.innerHeight) - 0.5) * -4;
});

// ─────────────────────────────────────────────
// INITIALIZE SYSTEMS
// ─────────────────────────────────────────────
const ambientParticles = new AmbientParticles(3500);
const explosions = [];
const shockwaves = [];

// Cannons: left, right, bottom-left, bottom-right
const cannons = [
  new CannonEmitter(-80, 0, 0,  1, 0.3, 0, new THREE.Color(0xFF00FF)),
  new CannonEmitter( 80, 0, 0, -1, 0.3, 0, new THREE.Color(0x00FFFF)),
  new CannonEmitter(-60, -40, 0, 0.7, 1, 0, new THREE.Color(0xFFD700)),
  new CannonEmitter( 60, -40, 0, -0.7, 1, 0, new THREE.Color(0xFF6B00)),
];

// ─────────────────────────────────────────────
// AUTO FIRECRACKER EXPLOSIONS
// ─────────────────────────────────────────────
function spawnExplosion(x, y, z, count, radius) {
  if (explosions.length > 25) return; // cap
  const color = randomColor();
  explosions.push(new Explosion(x, y, z, color, count || 150, radius || 1.5));
  shockwaves.push(new Shockwave(x, y, z, color));
  flashScreen(`#${color.getHexString()}`, 0.08);
}

// Random auto explosions
function scheduleExplosion() {
  const x = (Math.random() - 0.5) * 60;
  const y = (Math.random() - 0.5) * 40;
  const z = (Math.random() - 0.5) * 20;
  spawnExplosion(x, y, z, 120, 1.2);
  const next = STATE.stormActive ? 300 : 1500 + Math.random() * 2000;
  setTimeout(scheduleExplosion, next);
}
setTimeout(scheduleExplosion, 2000);

// ─────────────────────────────────────────────
// COLOR STORM MODE (triggers at 10s)
// ─────────────────────────────────────────────
function triggerColorStorm() {
  if (STATE.stormActive) return;
  STATE.stormActive = true;

  const badge = document.getElementById('stormBadge');
  badge.style.opacity = '1';

  // Fire all cannons
  cannons.forEach(c => c.fire(3500));

  // Multiple bursts
  for (let i = 0; i < 8; i++) {
    setTimeout(() => {
      const x = (Math.random() - 0.5) * 80;
      const y = (Math.random() - 0.5) * 40;
      spawnExplosion(x, y, 0, 250, 2.5);
    }, i * 350);
  }

  // Central mega explosion
  setTimeout(() => spawnExplosion(0, 0, 0, 400, 3), 700);

  flashScreen('#FF00FF', 0.3);

  // Zoom camera slightly
  cameraState.targetZoom = 50;

  // End storm after 3.5s
  setTimeout(() => {
    STATE.stormActive = false;
    badge.style.opacity = '0';
    cameraState.targetZoom = 60;
  }, 3500);
}

setTimeout(triggerColorStorm, 10000);

// Repeat storm every 30s
setInterval(triggerColorStorm, 30000);

// ─────────────────────────────────────────────
// AUDIO SYSTEM
// ─────────────────────────────────────────────
let audio = null;
let gainNode = null;
let audioCtx = null;

function initAudio() {
  if (STATE.audioStarted) return;
  STATE.audioStarted = true;

  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    gainNode = audioCtx.createGain();
    gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.7, audioCtx.currentTime + 3);
    gainNode.connect(audioCtx.destination);

    audio = new Audio('song.mp3');
    audio.loop = true;

    const source = audioCtx.createMediaElementSource(audio);
    source.connect(gainNode);

    audio.play().catch(() => {
      // Autoplay blocked — handled via user gesture
    });
  } catch (e) {
    // Audio not supported
  }
}

// Try to play on first interaction
document.addEventListener('click', initAudio, { once: true });
document.addEventListener('keydown', initAudio, { once: true });
// Also try immediately (some browsers allow it)
setTimeout(initAudio, 100);

// Mute toggle
document.getElementById('muteBtn').addEventListener('click', () => {
  STATE.muted = !STATE.muted;
  if (gainNode) gainNode.gain.setTargetAtTime(STATE.muted ? 0 : 0.7, audioCtx.currentTime, 0.3);
  document.getElementById('muteBtn').textContent = STATE.muted ? '🔇' : '🔊';
});

// ─────────────────────────────────────────────
// TITLE LETTER REVEAL
// ─────────────────────────────────────────────
function revealTitle() {
  const text = 'HAPPY HOLI 2026';
  const container = document.getElementById('mainTitle');
  container.innerHTML = '';
  [...text].forEach((char, i) => {
    const span = document.createElement('span');
    span.className = 'char';
    span.textContent = char === ' ' ? '\u00A0' : char;
    span.style.animationDelay = `${i * 0.08}s`;
    container.appendChild(span);
  });
}
revealTitle();

// Show input card after 2s
setTimeout(() => {
  const card = document.getElementById('inputCard');
  card.style.opacity = '1';
  card.style.transform = 'translateY(0)';
}, 2000);

// ─────────────────────────────────────────────
// CELEBRATE BUTTON LOGIC
// ─────────────────────────────────────────────
function onCelebrate(event) {
  const name = document.getElementById('nameInput').value.trim();
  if (!name) {
    document.getElementById('nameInput').focus();
    document.getElementById('nameInput').style.borderColor = 'rgba(255,0,0,0.7)';
    setTimeout(() => document.getElementById('nameInput').style.borderColor = 'rgba(255,215,0,0.3)', 1500);
    return;
  }

  // Ripple effect
  const btn = document.getElementById('celebrateBtn');
  const rect = btn.getBoundingClientRect();
  const ripple = document.createElement('div');
  ripple.className = 'ripple';
  const size = Math.max(rect.width, rect.height);
  ripple.style.width = ripple.style.height = size + 'px';
  ripple.style.left = (event.clientX - rect.left - size / 2) + 'px';
  ripple.style.top = (event.clientY - rect.top - size / 2) + 'px';
  btn.appendChild(ripple);
  setTimeout(() => ripple.remove(), 800);

  STATE.userName = name;
  showVishesh(name);
}

// Enter key support
document.getElementById('nameInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') onCelebrate({ clientX: window.innerWidth / 2, clientY: window.innerHeight / 2 });
});

// ─────────────────────────────────────────────
// VISHESH REVEAL
// ─────────────────────────────────────────────
function showVishesh(name) {
  // Big burst on reveal
  spawnExplosion(0, 10, 0, 350, 3);
  spawnExplosion(-20, 5, 0, 200, 2);
  spawnExplosion(20, 5, 0, 200, 2);
  flashScreen('#FFD700', 0.2);
  cannons.forEach(c => c.fire(2000));
  cameraState.targetZoom = 52;

  document.getElementById('entryScreen').style.display = 'none';
  const vs = document.getElementById('visheshScreen');
  vs.style.display = 'flex';
  vs.style.opacity = '0';
  vs.style.transition = 'opacity 1s ease';

  document.getElementById('visheshName').textContent = `Happy Holi, ${name}! 🎨`;

  setTimeout(() => { vs.style.opacity = '1'; }, 50);
  STATE.visheshVisible = true;

  // Spawn floating sparks in UI
  spawnUISparks();
}

function goBack() {
  document.getElementById('visheshScreen').style.display = 'none';
  document.getElementById('entryScreen').style.display = 'flex';
  document.getElementById('nameInput').value = '';
  cameraState.targetZoom = 60;
  STATE.visheshVisible = false;
}

// ─────────────────────────────────────────────
// UI SPARKS (CSS floating dots)
// ─────────────────────────────────────────────
const sparkPool = [];
function spawnUISparks() {
  sparkPool.forEach(s => s.remove());
  sparkPool.length = 0;
  const colorHex = ['#FF00FF', '#FFD700', '#FF6B00', '#00FFFF', '#FF1493'];
  for (let i = 0; i < 18; i++) {
    const s = document.createElement('div');
    s.className = 'spark';
    s.style.left = (Math.random() * 100) + 'vw';
    s.style.top = (20 + Math.random() * 60) + 'vh';
    s.style.background = colorHex[Math.floor(Math.random() * colorHex.length)];
    s.style.boxShadow = `0 0 6px ${colorHex[Math.floor(Math.random() * colorHex.length)]}`;
    s.style.animationDelay = (Math.random() * 3) + 's';
    s.style.animationDuration = (2 + Math.random() * 2) + 's';
    document.body.appendChild(s);
    sparkPool.push(s);
  }
}

// ─────────────────────────────────────────────
// SHARE SYSTEM
// ─────────────────────────────────────────────
const SHARE_MSG = `🎨 Sending you a special Holi Vishesh!\nCelebrate colors, happiness and togetherness.\n✨ Happy Holi 2026! ✨`;
const CAPTION = `Celebrating colors, love and togetherness this Holi 💛\nSending special Vishesh to my friends & family 🌈\n#HappyHoli2026 #FestivalOfColors #CelebrateTogether #Holi2026`;

function shareMsg(type) {
  const text = SHARE_MSG + `\n\nSharing with ${type === 'friends' ? 'friends 🤝' : 'family 🏡'}!`;
  if (navigator.share) {
    navigator.share({ title: 'Happy Holi 2026', text }).catch(() => fallbackShare(text));
  } else {
    fallbackShare(text);
  }
}

function fallbackShare(text) {
  navigator.clipboard.writeText(text).then(() => {
    showToast('Copied to clipboard! 📋');
  }).catch(() => {
    alert(text);
  });
}

function downloadCaption() {
  const blob = new Blob([CAPTION], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'HoliCaption2026.txt';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Caption downloaded! 🎉');
}

function showToast(msg) {
  const t = document.createElement('div');
  t.textContent = msg;
  Object.assign(t.style, {
    position: 'fixed', bottom: '80px', left: '50%',
    transform: 'translateX(-50%)', padding: '12px 24px',
    background: 'rgba(0,0,0,0.8)', color: '#FFD700',
    borderRadius: '12px', fontSize: '0.9rem',
    backdropFilter: 'blur(10px)', zIndex: '999',
    border: '1px solid rgba(255,215,0,0.3)',
    fontFamily: "'Cormorant Garamond', serif",
    transition: 'opacity 0.3s',
  });
  document.body.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 2500);
}

// ─────────────────────────────────────────────
// MODAL
// ─────────────────────────────────────────────
function openModal() {
  const m = document.getElementById('modal');
  m.style.display = 'flex';
}
function closeModal() {
  document.getElementById('modal').style.display = 'none';
}

// ─────────────────────────────────────────────
// RESIZE
// ─────────────────────────────────────────────
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ─────────────────────────────────────────────
// SCENE FADE IN
// ─────────────────────────────────────────────
canvas.style.opacity = '0';
canvas.style.transition = 'opacity 2s ease';
setTimeout(() => { canvas.style.opacity = '1'; }, 100);

// ─────────────────────────────────────────────
// MAIN RENDER LOOP
// ─────────────────────────────────────────────
let lastTime = performance.now();

function animate() {
  requestAnimationFrame(animate);

  const now = performance.now();
  const dt = Math.min((now - lastTime) / 16.67, 3); // clamp delta
  lastTime = now;
  STATE.time += 0.016 * dt;

  // Update sky
  if (scene._skyMat) scene._skyMat.uniforms.uTime.value = STATE.time;

  // Camera drift
  cameraState.currentX += (cameraState.targetX - cameraState.currentX) * 0.03;
  cameraState.currentY += (cameraState.targetY - cameraState.currentY) * 0.03;
  cameraState.zoom += (cameraState.targetZoom - cameraState.zoom) * 0.05;

  camera.position.x = cameraState.currentX + Math.sin(STATE.time * 0.15) * 3;
  camera.position.y = cameraState.currentY + Math.cos(STATE.time * 0.12) * 1.5;
  camera.position.z = cameraState.zoom + Math.sin(STATE.time * 0.08) * 2;
  camera.lookAt(0, 0, 0);

  // Rotating lights
  lights.forEach(({ light, base }, i) => {
    const angle = STATE.time * 0.3 + (base / lights.length) * Math.PI * 2;
    light.position.x = Math.cos(angle) * 45;
    light.position.z = Math.sin(angle) * 45;
    light.intensity = (STATE.stormActive ? 4 : 2) + Math.sin(STATE.time * 2 + i) * 0.5;
  });

  // Particles
  ambientParticles.update(dt);

  // Explosions
  for (let i = explosions.length - 1; i >= 0; i--) {
    explosions[i].update();
    if (!explosions[i].alive) explosions.splice(i, 1);
  }

  // Shockwaves
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    shockwaves[i].update();
    if (!shockwaves[i].alive) shockwaves.splice(i, 1);
  }

  // Cannons
  cannons.forEach(c => c.update());

  renderer.render(scene, camera);
}

animate();

// ─────────────────────────────────────────────
// EXPOSE globals for HTML onclick
// ─────────────────────────────────────────────
window.onCelebrate = onCelebrate;
window.shareMsg = shareMsg;
window.downloadCaption = downloadCaption;
window.goBack = goBack;
window.openModal = openModal;
window.closeModal = closeModal;
