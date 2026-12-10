let THREE = null;

const PAIRS = [
  { q: 'OCDEC IS\nCOMING.', a: 'STAY\nTUNED.' },
  { q: 'NEW\nWEBSITE?', a: 'ALMOST\nREADY.' },
  { q: 'NEED\nDIGITAL?', a: 'WE GOT\nYOU.' },
  { q: 'WORTH\nTHE WAIT?', a: 'STAY\nTUNED.' },
  { q: 'READY TO\nLAUNCH?', a: 'WATCH\nTHIS.' },
];

const THEME_META = {
  flame: '#ff6a2b',
  obsidian: '#120805',
  ivory: '#f5efe6',
};

const stage = document.getElementById('heroStage');
const pdGlow = document.getElementById('pdGlow');
const lineQ = document.getElementById('lineQ');
const lineA = document.getElementById('lineA');
const textQ = document.getElementById('textQ');
const textA = document.getElementById('textA');
const pendulumArc = document.getElementById('pendulumArc');
const cordLine = document.getElementById('cordLine');
const cordPin = document.getElementById('cordPin');
const glCanvas = document.getElementById('glCanvas');
const grabHandle = document.getElementById('grabHandle');
const tileShadow = document.getElementById('tileShadow');

const hitArea = document.getElementById('hitArea');
const openNotifyBtn = document.getElementById('openNotifyBtn');
const footerNotifyBtn = document.getElementById('footerNotifyBtn');
const notifyModal = document.getElementById('notifyModal');
const closeNotifyBtn = document.getElementById('closeNotifyBtn');
const notifyForm = document.getElementById('notifyForm');
const notifyEmail = document.getElementById('notifyEmail');
const notifyHoney = document.getElementById('notifyHoney');
const notifySubmitBtn = document.getElementById('notifySubmitBtn');
const notifyStatus = document.getElementById('notifyStatus');

const clockToggleBtn = document.getElementById('clockToggleBtn');
const liveDateEl = document.getElementById('liveDate');
const liveHmEl = document.getElementById('liveHm');
const liveSecEl = document.getElementById('liveSec');
const liveAmPmEl = document.getElementById('liveAmPm');
const liveTzEl = document.getElementById('liveTz');

const ghAvatarEl = document.getElementById('ghAvatar');
const ghNameEl = document.getElementById('ghName');
const contribTotalEl = document.getElementById('contribTotal');
const contribStreakEl = document.getElementById('contribStreak');
const contribPeakEl = document.getElementById('contribPeak');
const heatmapMonthsEl = document.getElementById('heatmapMonths');
const heatmapGridEl = document.getElementById('heatmapGrid');
const heatmapTooltipEl = document.getElementById('heatmapTooltip');
const hmFloatingTip = document.getElementById('hmFloatingTip');
const projectsGridEl = document.getElementById('projectsGrid');
const copyEmailBtn = document.getElementById('copyEmailBtn');

const soundToggleBtn = document.getElementById('soundToggleBtn');
const themeChips = document.querySelectorAll('[data-set-theme]');
const cursorRing = document.getElementById('cursorRing');
const cursorLabel = document.getElementById('cursorLabel');
const namasteIntro = document.getElementById('namasteIntro');

// State
let width = window.innerWidth;
let height = window.innerHeight;
let pivotX = width * 0.5;
let pivotY = -height * 0.55;
let cordLength = height * 1.31;
let tileSize = 140;

// Pendulum physics state
let targetAmp = 0.52;
const GRAVITY = 36.0;
const DAMPING = 0.34;
let theta = -targetAmp;
let prevTheta = theta;
let omega = 0;
let hasInitializedTheta = false;

// Wiper Q/A pairing state
let qIdx = 0;
let aIdx = 0;
textQ.textContent = PAIRS[qIdx].q;
textA.textContent = PAIRS[aIdx].a;

// Pointer drag / throw state
let isDragging = false;
let dragMoved = false;
let dragStartX = 0;
let dragStartY = 0;
let pointerSamples = [];
let hoverOffsetX = 0;
let hoverOffsetY = 0;

// Sound synthesis (Web Audio API — only active when user enables it)
let soundEnabled = false;
let audioCtx = null;
let lastTickAt = 0;

function playPendulumTick(intensity = 1) {
  if (!soundEnabled) return;
  const nowMs = performance.now();
  if (nowMs - lastTickAt < 180) return;
  lastTickAt = nowMs;

  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 + Math.min(260, intensity * 90), t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.045);

    const vol = Math.min(0.11, 0.035 + intensity * 0.025);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.055);
  } catch {
    // Ignore audio restrictions
  }
}

if (soundToggleBtn) {
  soundToggleBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundToggleBtn.setAttribute('aria-pressed', String(soundEnabled));
    if (soundEnabled) playPendulumTick(1.2);
  });
}

// Theme Switcher
function applyTheme(name) {
  const next = THEME_META[name] ? name : 'flame';
  document.body.setAttribute('data-theme', next);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', THEME_META[next]);

  themeChips.forEach((chip) => {
    const active = chip.dataset.setTheme === next;
    chip.classList.toggle('is-active', active);
    chip.setAttribute('aria-pressed', String(active));
  });

  try {
    localStorage.setItem('ocdec_theme', next);
  } catch {
    // Ignore storage issues
  }
}

try {
  const savedTheme = localStorage.getItem('ocdec_theme');
  if (savedTheme && THEME_META[savedTheme]) applyTheme(savedTheme);
} catch {
  // Default flame theme
}

themeChips.forEach((chip) => {
  chip.addEventListener('click', () => applyTheme(chip.dataset.setTheme));
});

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function computeLayout() {
  width = Math.max(320, stage.clientWidth || window.innerWidth);
  height = Math.max(460, stage.clientHeight || window.innerHeight);

  const isMobile = width <= 700;
  pivotX = width * 0.5;
  pivotY = isMobile ? -height * 0.56 : -height * 0.55;

  const restBobY = isMobile
    ? (height <= 700 ? height * 0.69 : height * 0.72)
    : height * 0.75;
  cordLength = restBobY - pivotY;

  tileSize = Math.round(Math.min(Math.max(width * 0.14, 96), 166));
  if (isMobile) {
    tileSize = Math.round(Math.min(width * 0.22, height * 0.145, 114));
  }

  // Keep the 3D tile comfortably inside the viewport at peak swing on every screen width
  const maxHoriz = Math.min(Math.max(96, width * 0.5 - tileSize * 0.75), cordLength * 0.58);
  targetAmp = Math.max(0.14, Math.min(0.56, Math.asin(Math.min(0.95, maxHoriz / cordLength))));

  if (!hasInitializedTheta) {
    theta = -targetAmp;
    prevTheta = theta;
    hasInitializedTheta = true;
  }

  // Update subtle SVG pendulum sweep guide arc
  if (pendulumArc) {
    const maxA = targetAmp * 0.98;
    const x1 = pivotX + Math.sin(-maxA) * cordLength;
    const y1 = pivotY + Math.cos(-maxA) * cordLength;
    const x2 = pivotX + Math.sin(maxA) * cordLength;
    const y2 = pivotY + Math.cos(maxA) * cordLength;
    pendulumArc.setAttribute(
      'd',
      `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${cordLength.toFixed(1)} ${cordLength.toFixed(1)} 0 0 0 ${x2.toFixed(1)} ${y2.toFixed(1)}`
    );
  }
}

// Draw the split-color rounded-square OCDEC glyph (left: #e8c7b8, right: #ff6a2b)
function drawSplitGlyph(ctx, cx, cy, size, strokeWidth) {
  const half = size / 2;
  const r = size * 0.24;
  const left = cx - half;
  const top = cy - half;
  const right = cx + half;
  const bottom = cy + half;

  ctx.save();
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(left + r, top);
  ctx.quadraticCurveTo(left, top, left, top + r);
  ctx.lineTo(left, bottom - r);
  ctx.quadraticCurveTo(left, bottom, left + r, bottom);
  ctx.lineTo(cx, bottom);
  ctx.strokeStyle = '#e8c7b8';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(right - r, top);
  ctx.quadraticCurveTo(right, top, right, top + r);
  ctx.lineTo(right, bottom - r);
  ctx.quadraticCurveTo(right, bottom, right - r, bottom);
  ctx.lineTo(cx, bottom);
  ctx.strokeStyle = '#ff6a2b';
  ctx.stroke();
  ctx.restore();
}

// Create high-DPI OCDEC emblem texture for the 3D tile face
function createLogoTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#230a03');
  grad.addColorStop(0.55, '#130501');
  grad.addColorStop(1, '#090200');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const pad = 118;
  const radius = 148;
  ctx.strokeStyle = 'rgba(255, 138, 76, 0.26)';
  ctx.lineWidth = 8;
  roundRectPath(ctx, pad, pad, size - pad * 2, size - pad * 2, radius);
  ctx.stroke();

  drawSplitGlyph(ctx, size * 0.5, size * 0.37, 210, 44);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 162px Archivo, system-ui, sans-serif';
  ctx.fillText('OCDEC', size * 0.5, size * 0.65);

  ctx.fillStyle = 'rgba(232, 199, 184, 0.62)';
  ctx.font = '700 42px Archivo, system-ui, sans-serif';
  ctx.fillText('COMING SOON', size * 0.5, size * 0.78);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// Setup Three.js scene for the glossy 3D pendulum tile
let renderer = null;
let scene = null;
let camera = null;
let tileGroup = null;
let tileSpinGroup = null;
let lugAnchor = null;
let lugWorldVec = null;
let useFallback2D = false;
let ctx2d = null;
let fallbackCanvas = null;

function enableFallback2D() {
  if (useFallback2D) return;
  useFallback2D = true;
  fallbackCanvas = document.createElement('canvas');
  fallbackCanvas.className = 'pd-gl';
  fallbackCanvas.setAttribute('aria-hidden', 'true');
  glCanvas.replaceWith(fallbackCanvas);
  ctx2d = fallbackCanvas.getContext('2d');
  handleResize();
}

function initScene() {
  try {
    if (!THREE) {
      enableFallback2D();
      return;
    }
    renderer = new THREE.WebGLRenderer({
      canvas: glCanvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;

    scene = new THREE.Scene();

    camera = new THREE.OrthographicCamera(
      -width / 2,
      width / 2,
      height / 2,
      -height / 2,
      -1000,
      1000
    );
    camera.position.set(0, 0, 500);

    const ambient = new THREE.AmbientLight('#fff4eb', 1.45);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#ffffff', 3.0);
    keyLight.position.set(-240, 400, 420);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#ff9a66', 2.1);
    rimLight.position.set(280, -240, 220);
    scene.add(rimLight);

    const topSheen = new THREE.PointLight('#fff8f1', 1.4, 1200);
    topSheen.position.set(0, 280, 340);
    scene.add(topSheen);

    tileGroup = new THREE.Group();
    scene.add(tileGroup);

    // Pivot tileSpinGroup around the top copper lug so 3D tilt never pulls the lug off the thread
    tileSpinGroup = new THREE.Group();
    tileSpinGroup.position.set(0, 0.50, 0);
    tileGroup.add(tileSpinGroup);

    const half = 0.44;
    const corner = 0.14;
    const shape = new THREE.Shape();
    shape.moveTo(-half + corner, -half);
    shape.lineTo(half - corner, -half);
    shape.quadraticCurveTo(half, -half, half, -half + corner);
    shape.lineTo(half, half - corner);
    shape.quadraticCurveTo(half, half, half - corner, half);
    shape.lineTo(-half + corner, half);
    shape.quadraticCurveTo(-half, half, -half, half - corner);
    shape.lineTo(-half, -half + corner);
    shape.quadraticCurveTo(-half, -half, -half + corner, -half);

    const bodyGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.048,
      bevelSize: 0.048,
      bevelSegments: 10,
      curveSegments: 18,
    });
    bodyGeo.center();

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#2a0c03'),
      roughness: 0.12,
      metalness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.98,
    });

    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.position.set(0, -0.50, 0);
    tileSpinGroup.add(bodyMesh);

    const lugGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.09, 24);
    const lugMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d87545'),
      roughness: 0.24,
      metalness: 0.8,
    });
    const lugMesh = new THREE.Mesh(lugGeo, lugMat);
    lugMesh.position.set(0, 0.01, 0);
    tileSpinGroup.add(lugMesh);

    lugAnchor = new THREE.Object3D();
    lugAnchor.position.set(0, 0.02, 0);
    tileSpinGroup.add(lugAnchor);
    lugWorldVec = new THREE.Vector3();

    const logoTexture = createLogoTexture();
    const faceShape = new THREE.Shape();
    const fHalf = 0.43;
    const fCorner = 0.12;
    faceShape.moveTo(-fHalf + fCorner, -fHalf);
    faceShape.lineTo(fHalf - fCorner, -fHalf);
    faceShape.quadraticCurveTo(fHalf, -fHalf, fHalf, -fHalf + fCorner);
    faceShape.lineTo(fHalf, fHalf - fCorner);
    faceShape.quadraticCurveTo(fHalf, fHalf, fHalf - fCorner, fHalf);
    faceShape.lineTo(-fHalf + fCorner, fHalf);
    faceShape.quadraticCurveTo(-fHalf, fHalf, -fHalf, fHalf - corner);
    faceShape.lineTo(-fHalf, -fHalf + fCorner);
    faceShape.quadraticCurveTo(-fHalf, -fHalf, -fHalf + fCorner, -fHalf);

    const faceGeo = new THREE.ShapeGeometry(faceShape, 16);
    const posAttr = faceGeo.attributes.position;
    const uvs = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      uvs[i * 2] = (posAttr.getX(i) + fHalf) / (fHalf * 2);
      uvs[i * 2 + 1] = (posAttr.getY(i) + fHalf) / (fHalf * 2);
    }
    faceGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

    const faceMat = new THREE.MeshPhysicalMaterial({
      map: logoTexture,
      roughness: 0.14,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });

    const frontFace = new THREE.Mesh(faceGeo, faceMat);
    frontFace.position.set(0, -0.50, 0.13);
    tileSpinGroup.add(frontFace);

    const backFace = new THREE.Mesh(faceGeo, faceMat);
    backFace.position.set(0, -0.50, -0.13);
    backFace.rotation.y = Math.PI;
    tileSpinGroup.add(backFace);
  } catch {
    enableFallback2D();
  }
}

function handleResize() {
  computeLayout();
  if (!useFallback2D && renderer && camera) {
    renderer.setSize(width, height, false);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
  } else if (useFallback2D && ctx2d && fallbackCanvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fallbackCanvas.width = width * dpr;
    fallbackCanvas.height = height * dpr;
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}

// Update clip-path polygons along the cord ray so left side = Answer, right side = Question
function updateWiper(bobX, bobY) {
  if (reducedMotion && !isDragging) {
    lineA.style.clipPath = 'inset(0 0 0 0)';
    lineQ.style.clipPath = 'inset(0 100% 0 0)';
    return;
  }

  const dx = bobX - pivotX;
  const dy = bobY - pivotY;
  const slope = dx / Math.max(1, dy);

  const xAtTop = pivotX + slope * (0 - pivotY);
  const xAtBot = pivotX + slope * (height - pivotY);

  const topPct = (xAtTop / width) * 100;
  const botPct = (xAtBot / width) * 100;

  lineA.style.clipPath = `polygon(0% 0%, ${topPct.toFixed(3)}% 0%, ${botPct.toFixed(3)}% 100%, 0% 100%)`;
  lineQ.style.clipPath = `polygon(${topPct.toFixed(3)}% 0%, 100% 0%, 100% 100%, ${botPct.toFixed(3)}% 100%)`;

  const swapEdge = targetAmp * 0.88;
  if (theta > swapEdge && qIdx === aIdx) {
    qIdx = (aIdx + 1) % PAIRS.length;
    textQ.textContent = PAIRS[qIdx].q;
  } else if (theta < -swapEdge && aIdx !== qIdx) {
    aIdx = qIdx;
    textA.textContent = PAIRS[aIdx].a;
  }
}

function updateDOMElements(bobX, bobY, exactAttachX, exactAttachY) {
  const lugOffset = tileSize * 0.50;
  const attachX = exactAttachX ?? (bobX - Math.sin(theta) * lugOffset);
  const attachY = exactAttachY ?? (bobY - Math.cos(theta) * lugOffset);

  cordLine.setAttribute('x1', pivotX.toFixed(2));
  cordLine.setAttribute('y1', pivotY.toFixed(2));
  cordLine.setAttribute('x2', attachX.toFixed(2));
  cordLine.setAttribute('y2', attachY.toFixed(2));

  cordPin.setAttribute('cx', attachX.toFixed(2));
  cordPin.setAttribute('cy', attachY.toFixed(2));

  const hitSize = tileSize * 1.15;
  grabHandle.style.width = `${hitSize}px`;
  grabHandle.style.height = `${hitSize}px`;
  grabHandle.style.transform = `translate3d(${(bobX - hitSize / 2).toFixed(1)}px, ${(bobY - hitSize / 2).toFixed(1)}px, 0) rotate(${(-theta).toFixed(4)}rad)`;
  grabHandle.setAttribute('aria-valuenow', Math.round((theta * 180) / Math.PI));

  const shadowSize = tileSize * 0.92;
  const shadowX = bobX - shadowSize / 2 + 12 + Math.sin(theta) * 14;
  const shadowY = bobY - shadowSize / 2 + 24;
  tileShadow.style.width = `${shadowSize}px`;
  tileShadow.style.height = `${shadowSize}px`;
  tileShadow.style.transform = `translate3d(${shadowX.toFixed(1)}px, ${shadowY.toFixed(1)}px, 0) rotate(${(-theta).toFixed(4)}rad)`;
}

function render2DFallback(bobX, bobY) {
  if (!ctx2d) return;
  ctx2d.clearRect(0, 0, width, height);
  ctx2d.save();
  ctx2d.translate(bobX, bobY);
  ctx2d.rotate(-theta);

  const r = tileSize * 0.16;
  const half = tileSize / 2;
  const grad = ctx2d.createLinearGradient(-half, -half, half, half);
  grad.addColorStop(0, '#230a03');
  grad.addColorStop(0.55, '#130501');
  grad.addColorStop(1, '#090200');
  ctx2d.fillStyle = grad;
  roundRectPath(ctx2d, -half, -half, tileSize, tileSize, r);
  ctx2d.fill();

  ctx2d.strokeStyle = 'rgba(255, 138, 76, 0.26)';
  ctx2d.lineWidth = 2;
  ctx2d.stroke();

  drawSplitGlyph(ctx2d, 0, -tileSize * 0.14, tileSize * 0.22, Math.max(3, tileSize * 0.045));

  ctx2d.fillStyle = '#ffffff';
  ctx2d.textAlign = 'center';
  ctx2d.textBaseline = 'middle';
  ctx2d.font = `900 ${Math.round(tileSize * 0.165)}px Archivo, system-ui, sans-serif`;
  ctx2d.fillText('OCDEC', 0, tileSize * 0.16);

  ctx2d.fillStyle = 'rgba(232, 199, 184, 0.62)';
  ctx2d.font = `700 ${Math.round(tileSize * 0.052)}px Archivo, system-ui, sans-serif`;
  ctx2d.fillText('COMING SOON', 0, tileSize * 0.30);
  ctx2d.restore();
}

// Custom Magnetic Cursor Ring (Desktop Pointer)
if (cursorRing && !reducedMotion) {
  window.addEventListener('pointermove', (e) => {
    cursorRing.classList.add('is-visible');
    cursorRing.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;

    const overGrab = e.target === grabHandle || isDragging;
    const overInteractive =
      !overGrab && Boolean(e.target.closest('a, button, input, .hm-cell'));

    cursorRing.classList.toggle('is-drag', overGrab);
    cursorRing.classList.toggle('is-hover', overInteractive);
    if (cursorLabel) {
      cursorLabel.textContent = overGrab ? (isDragging ? 'THROW' : 'DRAG') : '';
    }
  });

  document.addEventListener('mouseleave', () => {
    cursorRing.classList.remove('is-visible');
  });
}

// Interactive Card Radial Spotlight
document.querySelectorAll('.spotlight-card').forEach((card) => {
  card.addEventListener('pointermove', (e) => {
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--card-x', `${e.clientX - rect.left}px`);
    card.style.setProperty('--card-y', `${e.clientY - rect.top}px`);
  });
});

// Pointer Interactions (Grab, Drag, Throw, Click)
function pointerToAngle(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  const px = clientX - rect.left - pivotX;
  const py = Math.max(40, clientY - rect.top - pivotY);
  return Math.max(-1.18, Math.min(1.18, Math.atan2(px, py)));
}

grabHandle.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  isDragging = true;
  dragMoved = false;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  omega = 0;
  pointerSamples = [{ t: performance.now(), angle: pointerToAngle(e.clientX, e.clientY) }];
  grabHandle.classList.add('is-dragging');
  grabHandle.setPointerCapture(e.pointerId);
  playPendulumTick(0.6);
});

window.addEventListener('pointermove', (e) => {
  hoverOffsetX = (e.clientX / Math.max(1, width) - 0.5) * 0.24;
  hoverOffsetY = (e.clientY / Math.max(1, height) - 0.5) * 0.18;

  if (pdGlow && !reducedMotion) {
    const mx = ((e.clientX / Math.max(1, width)) * 100).toFixed(1);
    const my = ((e.clientY / Math.max(1, height)) * 100).toFixed(1);
    pdGlow.style.setProperty('--mx', `${mx}%`);
    pdGlow.style.setProperty('--my', `${my}%`);
  }

  if (!isDragging) return;
  const dist = Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY);
  if (dist > 6) dragMoved = true;

  const angle = pointerToAngle(e.clientX, e.clientY);
  theta = angle;
  const now = performance.now();
  pointerSamples.push({ t: now, angle });
  if (pointerSamples.length > 6) pointerSamples.shift();
});

function releaseDrag() {
  if (!isDragging) return;
  isDragging = false;
  grabHandle.classList.remove('is-dragging');

  if (!dragMoved) {
    openModal();
    return;
  }

  const now = performance.now();
  const valid = pointerSamples.filter((s) => now - s.t < 110);
  if (valid.length >= 2) {
    const first = valid[0];
    const last = valid[valid.length - 1];
    const dt = (last.t - first.t) / 1000;
    if (dt > 0.005) {
      omega = Math.max(-9, Math.min(9, (last.angle - first.angle) / dt));
      playPendulumTick(Math.abs(omega) * 0.4);
    }
  }
}

window.addEventListener('pointerup', releaseDrag);
window.addEventListener('pointercancel', releaseDrag);

grabHandle.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') {
    omega -= 2.4;
  } else if (e.key === 'ArrowRight') {
    omega += 2.4;
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    openModal();
  }
});

// Live Date & Time Corner Clock (click to toggle 24h / 12h)
let use12Hour = false;

function updateCornerClock() {
  const now = new Date();
  const weekday = now.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
  const month = now.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
  const day = String(now.getDate()).padStart(2, '0');
  const year = now.getFullYear();

  const rawHours = now.getHours();
  const hh = use12Hour
    ? String(rawHours % 12 || 12).padStart(2, '0')
    : String(rawHours).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const ampm = use12Hour ? (rawHours >= 12 ? 'PM' : 'AM') : '';

  const tzPart = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' })
    .formatToParts(now)
    .find((part) => part.type === 'timeZoneName');

  if (liveDateEl) liveDateEl.textContent = `${weekday} · ${day} ${month} ${year}`;
  if (liveHmEl) liveHmEl.textContent = `${hh}:${mm}`;
  if (liveSecEl) liveSecEl.textContent = `:${ss}`;
  if (liveAmPmEl) liveAmPmEl.textContent = ampm;
  if (liveTzEl && tzPart) liveTzEl.textContent = tzPart.value;
}

if (clockToggleBtn) {
  clockToggleBtn.addEventListener('click', () => {
    use12Hour = !use12Hour;
    updateCornerClock();
  });
}

updateCornerClock();
setInterval(updateCornerClock, 1000);

// GitHub Profile & Contributions Heatmap
function showFloatingTip(target, text) {
  if (!hmFloatingTip) return;
  const rect = target.getBoundingClientRect();
  hmFloatingTip.textContent = text;
  hmFloatingTip.style.left = `${rect.left + rect.width / 2}px`;
  hmFloatingTip.style.top = `${rect.top}px`;
  hmFloatingTip.hidden = false;
}

function hideFloatingTip() {
  if (hmFloatingTip) hmFloatingTip.hidden = true;
}

function renderContributions(data) {
  const list = Array.isArray(data?.contributions) ? data.contributions : [];
  if (!list.length) return;

  const total = data?.total?.lastYear ?? list.reduce((sum, item) => sum + (item.count || 0), 0);
  if (contribTotalEl) contribTotalEl.textContent = String(total);

  let streak = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].count > 0) streak++;
    else if (i < list.length - 1) break;
  }
  const activeDays = list.filter((d) => d.count > 0).length;
  if (contribStreakEl) {
    contribStreakEl.textContent = streak > 1 ? `${streak}d streak` : `${activeDays} active days`;
  }

  const peakCount = list.reduce((max, d) => Math.max(max, d.count || 0), 0);
  if (contribPeakEl) {
    contribPeakEl.textContent = `${peakCount} / day`;
  }

  const firstDate = new Date(`${list[0].date}T00:00:00`);
  const leadBlanks = firstDate.getDay();
  const weeksCount = Math.ceil((leadBlanks + list.length) / 7);

  heatmapGridEl.style.setProperty('--hm-weeks', String(weeksCount));
  heatmapMonthsEl.style.setProperty('--hm-weeks', String(weeksCount));
  heatmapGridEl.innerHTML = '';
  heatmapMonthsEl.innerHTML = '';

  const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short' });
  const fullDateFmt = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  let lastMonth = -1;
  let lastLabelCol = -4;
  for (let w = 0; w < weeksCount; w++) {
    const labelSpan = document.createElement('span');
    const idx = Math.max(0, w * 7 - leadBlanks);
    if (idx < list.length) {
      const d = new Date(`${list[idx].date}T00:00:00`);
      const m = d.getMonth();
      if (m !== lastMonth) {
        if (w - lastLabelCol >= 3) {
          labelSpan.textContent = monthFmt.format(d);
          lastLabelCol = w;
        }
        lastMonth = m;
      }
    }
    heatmapMonthsEl.appendChild(labelSpan);
  }

  for (let b = 0; b < leadBlanks; b++) {
    const empty = document.createElement('span');
    empty.className = 'hm-cell';
    empty.style.opacity = '0.25';
    empty.style.pointerEvents = 'none';
    heatmapGridEl.appendChild(empty);
  }

  const defaultTooltip = 'Last 12 months of public activity';
  heatmapGridEl.onmouseleave = () => {
    if (heatmapTooltipEl) heatmapTooltipEl.textContent = defaultTooltip;
    hideFloatingTip();
  };

  for (const day of list) {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'hm-cell';
    cell.dataset.level = String(day.level ?? 0);
    const parsed = new Date(`${day.date}T00:00:00`);
    const label = `${day.count} contribution${day.count === 1 ? '' : 's'} on ${fullDateFmt.format(parsed)}`;
    cell.setAttribute('aria-label', label);
    cell.addEventListener('mouseenter', () => {
      if (heatmapTooltipEl) heatmapTooltipEl.textContent = label;
      showFloatingTip(cell, label);
    });
    cell.addEventListener('focus', () => {
      if (heatmapTooltipEl) heatmapTooltipEl.textContent = label;
      showFloatingTip(cell, label);
    });
    cell.addEventListener('blur', () => {
      if (heatmapTooltipEl) heatmapTooltipEl.textContent = defaultTooltip;
      hideFloatingTip();
    });
    heatmapGridEl.appendChild(cell);
  }
}

window.addEventListener('scroll', hideFloatingTip, { passive: true });

const GITHUB_USERNAME = 'shivamvault';

const REPO_FALLBACK_DESC = {
  Snake_Ocdec: 'Interactive Ocdec web arcade build deployed on Vercel.',
  OCDEC_LIFE: 'TypeScript repository in the Ocdec ecosystem.',
  sih_ocdec: 'SIH Ocdec registration web portal deployed on Vercel.',
};

function renderProjects(repos) {
  if (!projectsGridEl || !Array.isArray(repos) || !repos.length) return;

  const filtered = repos
    .filter((r) => !r.fork && r.name !== 'priv')
    .sort((a, b) => {
      const aLive = a.homepage ? 1 : 0;
      const bLive = b.homepage ? 1 : 0;
      if (aLive !== bLive) return bLive - aLive;
      return new Date(b.updated_at || 0) - new Date(a.updated_at || 0);
    })
    .slice(0, 4);

  if (!filtered.length) return;
  projectsGridEl.innerHTML = '';

  const updatedFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });

  for (const repo of filtered) {
    const card = document.createElement('div');
    card.className = 'project-item';

    const head = document.createElement('div');
    head.className = 'project-head';

    const title = document.createElement('h4');
    title.textContent = repo.name;
    head.appendChild(title);

    if (repo.language) {
      const langBadge = document.createElement('span');
      langBadge.className = 'project-lang';
      const dot = document.createElement('i');
      dot.className = 'lang-dot';
      dot.dataset.lang = repo.language;
      langBadge.appendChild(dot);
      langBadge.appendChild(document.createTextNode(repo.language));
      head.appendChild(langBadge);
    }

    const desc = document.createElement('p');
    desc.className = 'project-desc';
    const fallbackNote = REPO_FALLBACK_DESC[repo.name];
    if (repo.description) {
      desc.textContent = repo.description;
    } else if (fallbackNote) {
      desc.textContent = fallbackNote;
    } else if (repo.updated_at) {
      desc.textContent = `Updated ${updatedFmt.format(new Date(repo.updated_at))}`;
    } else {
      desc.textContent = 'Public repository on github.com/shivamvault';
    }

    const links = document.createElement('div');
    links.className = 'project-links';

    if (repo.homepage) {
      const liveLink = document.createElement('a');
      liveLink.className = 'proj-btn live';
      liveLink.href = repo.homepage;
      liveLink.target = '_blank';
      liveLink.rel = 'noopener noreferrer';
      liveLink.textContent = 'Live ↗';
      links.appendChild(liveLink);
    }

    const codeLink = document.createElement('a');
    codeLink.className = 'proj-btn code';
    codeLink.href = repo.html_url;
    codeLink.target = '_blank';
    codeLink.rel = 'noopener noreferrer';
    codeLink.textContent = 'GitHub ↗';
    links.appendChild(codeLink);

    card.appendChild(head);
    card.appendChild(desc);
    card.appendChild(links);
    projectsGridEl.appendChild(card);
  }
}

const SHIVAMVAULT_BASELINE = {
  total: { lastYear: 939 },
  start: '2025-12-07',
  counts: [0,3,0,2,1,3,3,1,1,1,2,5,3,1,4,6,2,0,3,1,1,3,1,2,4,2,3,0,2,3,3,3,2,0,0,2,2,1,2,1,2,0,3,1,2,2,5,2,1,4,0,5,3,0,2,2,3,2,1,1,0,3,4,4,3,3,2,2,3,1,2,2,1,3,2,2,2,1,3,2,3,7,2,4,1,5,2,3,3,0,7,1,2,1,0,1,0,2,1,4,0,1,1,2,1,4,8,3,6,2,3,1,2,1,3,5,1,5,0,3,2,2,2,1,6,3,2,3,2,5,2,2,1,6,3,2,4,2,2,2,0,1,6,1,1,6,1,3,0,2,2,3,5,3,3,5,1,0,0,2,6,4,2,3,3,1,0,1,2,2,2,4,2,2,4,0,2,2,3,2,2,2,1,3,1,2,5,1,4,2,2,4,1,3,5,2,1,6,1,0,3,0,2,3,4,2,6,1,3,2,2,2,6,2,4,2,3,1,4,6,6,2,3,4,2,3,0,3,3,3,3,5,4,2,7,0,3,1,3,5,3,6,3,2,1,1,2,2,4,3,3,2,2,1,3,1,2,6,3,1,2,4,4,5,0,5,1,1,1,1,5,3,4,1,3,1,4,2,0,2,0,3,0,4,2,0,5,3,1,3,4,3,5,0,1,3,2,2,2,0,7,3,5,1,2,3,7,1,3,3,3,5,0,2,2,2,0,3,2,0,4,1,0,3,4,3,3,3,4,2,1,1,1,3,2,6,3,2,4,0,4,3,1,3,2,6,5,2,2,4,4,2,1,2,3,4,0,2,2,5,2,4,1,1,1,2,5,4,35],
  levels: '020112211113212310211211212012221001111110211131120320112111022222112111121111212412131220411101011201111242312111231302111132121311132121110131131201123223100132122101111211201121111211312112123113102012213121113121212331221202222321402123232111112221112113211223031111322121210102021032122230121110423112412223011102102102222221111213212022121331122111220113121111324',
};

function buildVerifiedBaseline() {
  const baseDate = new Date(`${SHIVAMVAULT_BASELINE.start}T00:00:00`);
  const contributions = SHIVAMVAULT_BASELINE.counts.map((count, idx) => {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() + idx);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return {
      date: `${yyyy}-${mm}-${dd}`,
      count,
      level: Number(SHIVAMVAULT_BASELINE.levels[idx] || 0),
    };
  });
  return { total: SHIVAMVAULT_BASELINE.total, contributions };
}

// Render verified shivamvault heatmap immediately so there is never an empty gap
renderContributions(buildVerifiedBaseline());

async function loadGitHubData() {
  try {
    const [userRes, contribRes, reposRes] = await Promise.all([
      fetch(`https://api.github.com/users/${GITHUB_USERNAME}`, { cache: 'no-store' }),
      fetch(`https://github-contributions-api.jogruber.de/v4/${GITHUB_USERNAME}?y=last`, { cache: 'no-store' }),
      fetch(`https://api.github.com/users/${GITHUB_USERNAME}/repos?sort=updated&per_page=10`, { cache: 'no-store' }),
    ]);

    if (userRes.ok) {
      const user = await userRes.json();
      if (user.name && ghNameEl) ghNameEl.textContent = user.name;
      if (user.avatar_url && ghAvatarEl) ghAvatarEl.src = user.avatar_url;
    }

    if (reposRes.ok) {
      const repos = await reposRes.json();
      renderProjects(repos);
    }

    if (contribRes.ok) {
      const contribData = await contribRes.json();
      if (Array.isArray(contribData?.contributions) && contribData.contributions.length) {
        renderContributions(contribData);
        return;
      }
    }

    // Secondary live contributions endpoint fallback
    const altRes = await fetch(`https://github-contributions-api.vercel.app/v1/${GITHUB_USERNAME}`, { cache: 'no-store' });
    if (altRes.ok) {
      const altData = await altRes.json();
      if (Array.isArray(altData?.contributions) && altData.contributions.length) {
        const flat = altData.contributions
          .slice(-371)
          .map((d) => ({
            date: d.date,
            count: d.count ?? 0,
            level: d.intensity ? Number(d.intensity) : 0,
          }));
        const totalYear = flat.reduce((s, d) => s + d.count, 0);
        renderContributions({ total: { lastYear: totalYear }, contributions: flat });
      }
    }
  } catch {
    // Verified baseline heatmap remains displayed cleanly if offline
  }
}

loadGitHubData();

// Copy email interaction
if (copyEmailBtn) {
  copyEmailBtn.addEventListener('click', async () => {
    const email = copyEmailBtn.dataset.email || 'buisnessxshivam@gmail.com';
    try {
      await navigator.clipboard.writeText(email);
      copyEmailBtn.textContent = 'Copied!';
      setTimeout(() => {
        copyEmailBtn.textContent = 'Copy address';
      }, 2000);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  });
}

// Scroll reveal observer for Section 2
const revealItems = document.querySelectorAll('.reveal');
function revealVisibleItems() {
  revealItems.forEach((el) => {
    if (el.classList.contains('is-visible')) return;
    if (el.getBoundingClientRect().top < window.innerHeight + 40) {
      el.classList.add('is-visible');
    }
  });
}

if ('IntersectionObserver' in window && !reducedMotion) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight + 40) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.02 }
  );
  revealItems.forEach((el) => observer.observe(el));
  revealVisibleItems();
  window.addEventListener('scroll', revealVisibleItems, { passive: true });
  window.addEventListener('hashchange', () => setTimeout(revealVisibleItems, 80));
} else {
  revealItems.forEach((el) => el.classList.add('is-visible'));
}

// Modal logic
function openModal() {
  notifyModal.hidden = false;
  notifyStatus.textContent = '';
  setTimeout(() => notifyEmail.focus(), 40);
}

function closeModal() {
  notifyModal.hidden = true;
}

openNotifyBtn.addEventListener('click', openModal);
if (footerNotifyBtn) footerNotifyBtn.addEventListener('click', openModal);
hitArea.addEventListener('click', openModal);
closeNotifyBtn.addEventListener('click', closeModal);

notifyModal.addEventListener('click', (e) => {
  if (e.target === notifyModal) closeModal();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !notifyModal.hidden) closeModal();
});

const NOTIFY_ENDPOINT = 'https://formsubmit.co/ajax/buisnessxshivam@gmail.com';

notifyForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (notifyHoney && notifyHoney.value) return;

  const email = notifyEmail.value.trim();
  if (!email) return;

  if (notifySubmitBtn) {
    notifySubmitBtn.disabled = true;
    notifySubmitBtn.textContent = 'Sending...';
  }
  notifyStatus.textContent = '';

  try {
    const res = await fetch(NOTIFY_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        email,
        _subject: 'New Ocdec Waitlist Signup',
        _template: 'table',
        _captcha: 'false',
        source: window.location.href,
        submitted_at: new Date().toISOString(),
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === 'false' || data.success === false) {
      throw new Error(data.message || 'Submission failed');
    }

    try {
      const saved = JSON.parse(localStorage.getItem('ocdec_waitlist') || '[]');
      if (!saved.includes(email)) {
        saved.push(email);
        localStorage.setItem('ocdec_waitlist', JSON.stringify(saved));
      }
    } catch {
      // Ignore storage failures in restricted contexts
    }

    notifyStatus.textContent = `You're on the list, ${email}. We'll notify you at launch.`;
    notifyForm.reset();
  } catch {
    notifyStatus.textContent =
      'Could not submit right now. Please email buisnessxshivam@gmail.com directly.';
  } finally {
    if (notifySubmitBtn) {
      notifySubmitBtn.disabled = false;
      notifySubmitBtn.textContent = 'Notify me';
    }
  }
});

// Animation Loop
let lastTime = performance.now();

function tick(now) {
  const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  if (!isDragging) {
    if (reducedMotion) {
      theta = 0;
      omega = 0;
    } else {
      prevTheta = theta;
      const naturalFreq = Math.sqrt(GRAVITY / Math.max(4, cordLength / 100));
      const alpha = -(naturalFreq * naturalFreq) * Math.sin(theta) - DAMPING * omega;
      omega += alpha * dt;

      const energy = 0.5 * omega * omega + (naturalFreq * naturalFreq) * (1 - Math.cos(theta));
      const targetEnergy = (naturalFreq * naturalFreq) * (1 - Math.cos(targetAmp));
      const energyDiff = targetEnergy - energy;
      if (Math.abs(omega) > 0.01 || Math.abs(theta) > 0.01) {
        const sign = omega >= 0 ? 1 : -1;
        omega += sign * Math.max(-2.4, Math.min(2.4, energyDiff * 0.55)) * dt;
      } else {
        omega = 0.85;
      }

      theta += omega * dt;
      theta = Math.max(-1.25, Math.min(1.25, theta));

      // Mechanical escapement tick whenever the cord crosses dead center
      if ((prevTheta < 0 && theta >= 0) || (prevTheta > 0 && theta <= 0)) {
        playPendulumTick(Math.abs(omega));
      }
    }
  }

  const bobX = pivotX + Math.sin(theta) * cordLength;
  const bobY = pivotY + Math.cos(theta) * cordLength;

  let exactAttachX = null;
  let exactAttachY = null;

  if (!useFallback2D && renderer && tileGroup && tileSpinGroup) {
    tileGroup.position.set(bobX - width / 2, height / 2 - bobY, 0);
    tileGroup.scale.set(tileSize, tileSize, tileSize);
    tileGroup.rotation.set(0, 0, theta);

    tileSpinGroup.rotation.y = Math.max(-0.46, Math.min(0.46, omega * 0.10 + hoverOffsetX));
    tileSpinGroup.rotation.x = Math.max(-0.28, Math.min(0.28, -Math.abs(omega) * 0.03 + hoverOffsetY));

    tileGroup.updateMatrixWorld(true);
    if (lugAnchor && lugWorldVec) {
      lugAnchor.getWorldPosition(lugWorldVec);
      exactAttachX = width / 2 + lugWorldVec.x;
      exactAttachY = height / 2 - lugWorldVec.y;
    }

    renderer.render(scene, camera);
  } else {
    render2DFallback(bobX, bobY);
  }

  updateWiper(exactAttachX ?? bobX, exactAttachY ?? bobY);
  updateDOMElements(bobX, bobY, exactAttachX, exactAttachY);

  requestAnimationFrame(tick);
}

// Soothing Hindi Namaste Opening Choreography
function dismissNamasteIntro() {
  if (!namasteIntro || namasteIntro.dataset.dismissed === 'true') return;
  namasteIntro.dataset.dismissed = 'true';
  document.body.classList.remove('is-intro-active');
  namasteIntro.classList.add('is-leaving');

  const removeOverlay = () => {
    namasteIntro.hidden = true;
  };
  namasteIntro.addEventListener('transitionend', removeOverlay, { once: true });
  setTimeout(removeOverlay, 1250);
}

if (namasteIntro) {
  const holdDuration = reducedMotion ? 220 : 1750;
  const introTimer = setTimeout(dismissNamasteIntro, holdDuration);

  namasteIntro.addEventListener('click', () => {
    clearTimeout(introTimer);
    dismissNamasteIntro();
  });

  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        clearTimeout(introTimer);
        dismissNamasteIntro();
      }
    },
    { once: true }
  );
}

// Init
computeLayout();
handleResize();
window.addEventListener('resize', handleResize);
if ('ResizeObserver' in window && stage) {
  const stageResizeObserver = new ResizeObserver(() => {
    handleResize();
  });
  stageResizeObserver.observe(stage);
}
requestAnimationFrame(tick);

// Load glossy Three.js 3D tile (falls back to 2D canvas tile if offline/blocked)
import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js')
  .then((mod) => {
    THREE = mod;
    initScene();
    handleResize();
  })
  .catch(() => {
    enableFallback2D();
  });
