const NAME = 'roadster';
const PALETTE = themed({
  mode: 'dark',
  background: '#1a1b26',
  foreground: '#a9b1d6',
  accent: '#7aa2f7',
  muted: '#414868',
  red: '#f7768e',
  green: '#9ece6a',
  yellow: '#e0af68',
  blue: '#7aa2f7',
  magenta: '#ad8ee6',
  cyan: '#449dab',
  orange: '#eb927b',
});
const BEST_IS = 'lower'; // 'lower' for times and move counts: then only a won round can set it
const formatScore = (value) => value.toFixed(2) + ' s';
const KEY_REPEAT = false; // true: a held move key repeats, for cursors on boards and cards

// omarchy-games-vibes-launch opens the game as index.html#palette=<the current theme as JSON>, and
// `omarchy agent look page --theme` does the same for another theme. #seed=1 replays the same round.
function launchParam(name) {
  return new URLSearchParams(location.hash.slice(1)).get(name);
}

function themed(fallback) {
  let current = {};
  try {
    current = JSON.parse(launchParam('palette') ?? '{}');
  } catch {}
  const palette = { ...fallback };
  for (const key of Object.keys(fallback)) {
    const value = current[key];
    if (key === 'mode' ? value === 'light' || value === 'dark' : /^#[0-9a-f]{6}$/i.test(value ?? ''))
      palette[key] = value;
  }
  return palette;
}

for (const [key, value] of Object.entries(PALETTE))
  document.documentElement.style.setProperty(`--${key}`, value);

// Saved data. Storage can fail or hold junk; the game must still run.
const saved = {
  get(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(`omarchy-game:${NAME}:${key}`));
      return v ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(`omarchy-game:${NAME}:${key}`, JSON.stringify(value));
    } catch {}
  },
  remove(key) {
    try {
      localStorage.removeItem(`omarchy-game:${NAME}:${key}`);
    } catch {}
  },
};

// Seeded randomness, so #seed=1 plays the same round on every run.
const FIXED_SEED = launchParam('seed') !== null;
let _seed = Number(launchParam('seed') ?? Date.now()) >>> 0;
function random() {
  _seed = (_seed + 0x6d2b79f5) >>> 0;
  let t = Math.imul(_seed ^ (_seed >>> 15), _seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// Without WebGL nothing can draw, so say so in the window rather than show a title screen that never starts.
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  for (const screen of document.querySelectorAll('.screen, #hud, header, #vignette')) screen.remove();
  document.body.insertAdjacentHTML(
    'beforeend',
    '<div class="screen modal show"><section><h2>WebGL 2 unavailable</h2><p>This game needs WebGL, and the browser could not start it on this computer.</p><p class="dim"></p></section></div>',
  );
  document.querySelector('.screen .dim').textContent = error.message;
  throw error;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#191927');
const camera = new THREE.PerspectiveCamera(49, innerWidth / innerHeight, 0.045, 2600);
const sun = new THREE.DirectionalLight(0xffd5b1, 2.4);
sun.position.set(12, 5, -5);
scene.add(sun, new THREE.HemisphereLight(0xd7dfff, 0x584964, 1.8));
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (typeof resized === 'function') resized();
});

// Keys. isHeld() is what is down now. wasPressed() is what went down since it was last asked: once per
// frame for the screens, and once per simulation step inside update(), so a press is never lost or doubled.
const ACTIONS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  action: ['Space', 'Enter'],
  pause: ['Escape', 'KeyP'],
  leave: ['KeyQ'],
  mute: ['KeyM'],
  help: ['Slash'],
  restart: ['KeyR'],
  camera: ['KeyC'],
  boost: ['ShiftLeft', 'ShiftRight'],
};
const _held = new Set(),
  _pressed = new Set(),
  _stepPressed = new Set();
let _inStep = false;
const isHeld = (action) => ACTIONS[action].some((code) => _held.has(code));
const wasPressed = (action) =>
  ACTIONS[action].some((code) => (_inStep ? _stepPressed : _pressed).has(code));
addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLButtonElement && ['Space', 'Enter'].includes(event.code)) return;
  if (Object.values(ACTIONS).flat().includes(event.code)) event.preventDefault();
  const moving = ['left', 'right', 'up', 'down'].some((action) => ACTIONS[action].includes(event.code));
  if (!event.repeat || (KEY_REPEAT && moving)) {
    _pressed.add(event.code);
    _stepPressed.add(event.code);
  }
  _held.add(event.code);
  _unlockSound();
});
addEventListener('keyup', (event) => _held.delete(event.code));
addEventListener('blur', () => _held.clear());

document.addEventListener('click', (event) => event.target.closest('button')?.blur());
document.addEventListener('mousedown', (event) => {
  if (event.target.closest('button')) event.preventDefault();
});

// Sound, synthesized so the game stays one file. Browsers allow it only after a key press or click.
let _audio = null,
  _muted = saved.get('muted', false);
function _unlockSound() {
  try {
    _audio ??= new AudioContext();
    _audio.resume();
  } catch {}
}
function sound(freq = 440, seconds = 0.1, type = 'square', slideTo = freq, volume = 0.15) {
  if (_muted || _audio?.state !== 'running') return;
  const t = _audio.currentTime,
    osc = _audio.createOscillator(),
    gain = _audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + seconds);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain).connect(_audio.destination);
  osc.start(t);
  osc.stop(t + seconds);
}
// Noise for knocks, thuds, explosions and mechanical clicks: lower `tone` sounds duller.
function noise(seconds = 0.15, volume = 0.2, tone = 2000) {
  if (_muted || _audio?.state !== 'running') return;
  const t = _audio.currentTime,
    buffer = _audio.createBuffer(1, Math.ceil(_audio.sampleRate * seconds), _audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = _audio.createBufferSource(),
    filter = _audio.createBiquadFilter(),
    gain = _audio.createGain();
  source.buffer = buffer;
  filter.type = 'lowpass';
  filter.frequency.value = tone;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  source.connect(filter).connect(gain).connect(_audio.destination);
  source.start(t);
}

const $ = (id) => document.getElementById(id);
let state = 'title',
  score = 0,
  best = null,
  shake = 0;
let _helpFrom = 'title';

// =============================================================================
