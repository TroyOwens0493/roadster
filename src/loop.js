// THE FRAME, PART TWO: screens, rounds and the loop. Keep it.
// =============================================================================
$('best').textContent = best === null ? '—' : formatScore(best);

function show(next) {
  invalidated = true;
  state = next;
  document.body.dataset.state = next;
  for (const id of ['title', 'paused', 'over', 'help', 'garage'])
    $(id).classList.toggle('show', id === next || (id === 'over' && next === 'won'));
}

function startRound() {
  reset();
  _stepPressed.clear(); // the key that started the round is not its first move

  show('playing');
  sound(330, 0.22, 'sine', 660, 0.055);
}

function endRound(won, { title, detail } = {}) {
  if (state !== 'playing') return;
  // A first round that scored nothing sets no best worth cheering.
  const isBest = BEST_IS === 'lower' ? won && (best === null || score < best) : score > (best ?? 0);
  if (isBest) {
    best = score;
    if (!FIXED_SEED) saved.set(recordKey(), best);
    $('best').textContent = formatScore(best);
  }
  $('over-title').textContent = title ?? (won ? 'YOU WIN' : 'GAME OVER');
  $('over-detail').textContent = detail ?? `Score ${formatScore(score)}`;
  $('over-best').textContent = isBest ? 'New best!' : '';
  show(won ? 'won' : 'over');
}

const fromVibes = history.length > 1 && (launchParam('palette') !== null || window.parent !== window);
for (const line of document.querySelectorAll('.leave')) line.hidden = !fromVibes;

// The loop: keys → fixed-step simulation → draw → render. Game rules never run in draw.
const STEP = 1 / 120,
  _clock = new THREE.Clock();
let _accumulator = 0;

function frame() {
  const dt = Math.min(_clock.getDelta(), 0.1); // a hidden window must not leap ahead

  if (wasPressed('mute')) {
    invalidated = true;
    _muted = !_muted;
    saved.set('muted', _muted);
  }
  if (state === 'garage' && !stunts() && (wasPressed('left') || wasPressed('right'))) {
    chooseTrim((selectedTrim + (wasPressed('right') ? 1 : 2)) % 3);
  } else if (state === 'garage') {
    if (wasPressed('pause') || wasPressed('action')) menu();
  } else if (state === 'help') {
    if (wasPressed('pause') || wasPressed('help') || wasPressed('action')) show(_helpFrom);
  } else if (wasPressed('help')) {
    _helpFrom = state;
    show('help');
  } else if (
    (state === 'title' || state === 'over' || state === 'won') &&
    wasPressed('pause') &&
    fromVibes
  ) {
    history.back(); // back to Game Vibes, which opened the game
  } else if (state === 'title' || state === 'over' || state === 'won') {
    if (state !== 'title' && wasPressed('pause')) menu();
    const kept = typeof screenInput === 'function' && [..._pressed].some((code) => screenInput(code));
    if (!kept && wasPressed('action')) startRound();
  } else if (state === 'paused') {
    if (wasPressed('pause')) show('playing');
    else if (wasPressed('restart')) startRound();
    else if (wasPressed('leave') && fromVibes) history.back(); // back to Game Vibes, mid-round
  } else if (wasPressed('pause')) {
    show('paused');
  } else {
    _accumulator += dt;
    for (let steps = 0; _accumulator >= STEP && steps < 12 && state === 'playing'; steps++) {
      _inStep = true;
      update(STEP);
      _inStep = false;
      _stepPressed.clear();

      _accumulator -= STEP;
    }
  }
  if (state !== 'playing') {
    _accumulator = 0;
    _stepPressed.clear();
  }
  _pressed.clear();

  // Menus and paused scenes are static. Only redraw them on changes.
  if (state !== 'playing' && !invalidated && shake === 0) return;
  invalidated = false;
  draw(dt, _accumulator / STEP);

  shake = Math.max(0, shake - dt);
  const shakeX = (Math.random() - 0.5) * shake,
    shakeY = (Math.random() - 0.5) * shake;
  camera.position.x += shakeX;
  camera.position.y += shakeY;
  renderer.render(scene, camera);
  camera.position.x -= shakeX;
  camera.position.y -= shakeY;
}

renderer.domElement.addEventListener('webglcontextrestored', () => {
  invalidated = true;
});
build();
if (typeof resized === 'function') resized();
reset();
renderer.setAnimationLoop(frame);
