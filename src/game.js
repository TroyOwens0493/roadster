const touchScreen = matchMedia('(pointer:coarse)');
const modes = ['Launch', 'Inversion', 'Kickflip', 'Free Drive'];
let mode = 0,
  selectedTrim = 1,
  a,
  view = 0,
  count = 0,
  staging = 0,
  flash = '',
  flashEnd = 0;
let engine,
  wind,
  camYaw = 0;
const stunts = () => mode === 1 || mode === 2;
const recordKey = () => 'best-' + mode + '-' + a.trim;
function setText(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text;
}
function choose(i) {
  invalidated = true;
  mode = (i + 4) % 4;
  for (const b of document.querySelectorAll('[data-mode]')) {
    b.classList.toggle('active', +b.dataset.mode === mode);
    b.setAttribute('aria-pressed', String(+b.dataset.mode === mode));
  }
  $('start').firstChild.nodeValue = mode === 3 ? 'Drive ' : 'Start demo ';
  setText('trimName', trims[stunts() ? 2 : selectedTrim].name);
}
function chooseTrim(i) {
  if (!stunts()) selectedTrim = i;
  invalidated = true;
  for (const [n, b] of [...$('trims').children].entries()) {
    b.classList.toggle('selected', n === i);
    b.disabled = stunts() && n !== 2;
  }
  const t = trims[i];
  setText(
    'specs',
    (stunts() ? 'This stunt requires Rocket. ' : '') +
      t.seats +
      ' seat' +
      (t.seats === 1 ? '' : 's') +
      ' · ' +
      (t.jets ? t.jets + ' thrusters · ' + t.liters + ' L gas' : 'Fan downforce') +
      ' · 232 mph simulated limit. Tesla targets 300+ miles of range. Acceleration and handling are estimates based on the reveal.',
  );
  choose(mode);
}
function menu() {
  show('title');
  choose(mode);
  reset();
}
function action(id, fn) {
  $(id).onclick = () => {
    _unlockSound();
    fn();
  };
}
function screenInput(key) {
  if (key === 'KeyR' && state !== 'title') {
    startRound();
    return true;
  }
  if (state !== 'title') return false;
  if (['ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD'].includes(key))
    choose(mode + (['ArrowRight', 'KeyD'].includes(key) ? 1 : -1));
  else if (/^Digit[1-4]$/.test(key)) choose(+key.at(-1) - 1);
  else if (key === 'KeyV') $('trimBtn').click();
  else return false;
  sound(600, 0.06, 'sine', 820, 0.045);
  return true;
}
function build() {
  // Reset transient inputs when overlays or OS focus interrupt a touch.
  document.addEventListener('pointercancel', () => _held.clear());
  makeCar();
  makeScene();
  courseObjects();
  freeSite();
  choose(0);
  for (const b of document.querySelectorAll('[data-mode]'))
    b.onclick = () => {
      _unlockSound();
      choose(+b.dataset.mode);
      sound(475, 0.09, 'sine', 770, 0.04);
    };
  for (const [i, t] of trims.entries()) {
    const b = document.createElement('button');
    b.innerHTML = t.name + '<span>0–60　' + t.time.toFixed(2) + ' s</span>';
    b.onclick = () => chooseTrim(i);
    $('trims').append(b);
  }
  action('start', startRound);
  action('again', startRound);
  action('retry', startRound);
  action('resume', () => show('playing'));
  action('next', () => {
    choose(mode + 1);
    startRound();
  });
  action('pauseBtn', () => show('paused'));
  action('controls', () => {
    _helpFrom = state;
    show('help');
  });
  action('closeHelp', () => show(_helpFrom));
  action('trimBtn', () => {
    chooseTrim(stunts() ? 2 : selectedTrim);
    show('garage');
  });
  action('back', menu);
  for (const b of document.querySelectorAll('.menu')) b.onclick = menu;
  action('audio', () => {
    invalidated = true;
    _muted = !_muted;
    saved.set('muted', _muted);
  });
  action('fullscreen', async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      $('fullscreen').hidden = true;
    }
  });
  if (!document.fullscreenEnabled) $('fullscreen').hidden = true;
  for (const [key, text] of [
    ['ArrowLeft', '←'],
    ['ArrowRight', '→'],
    ['KeyC', 'Cam'],
    ['ShiftLeft', 'Boost'],
    ['Space', 'Act'],
    ['ArrowDown', 'Brake'],
    ['ArrowUp', 'Go'],
  ]) {
    const b = document.createElement('button');
    b.textContent = text;
    b.id = 't' + key;
    b.onpointerdown = (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      _unlockSound();
      _held.add(key);
      _stepPressed.add(key);
      b.classList.add('down');
    };
    b.onlostpointercapture = () => {
      _held.delete(key);
      b.classList.remove('down');
    };
    $('touch').append(b);
  }
  addEventListener('blur', () => {
    if (state === 'playing') show('paused');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') show('paused');
  });
}
function reset() {
  ages.fill(10);
  density.fill(1);
  a = newRun(mode, stunts() ? 2 : selectedTrim);
  view = 0;
  camYaw = 0;
  flashEnd = 0;
  shake = 0;
  score = 0;
  count = 0;
  staging = 2.5 + random() * 0.68;
  best = FIXED_SEED ? null : saved.get(recordKey(), null);
  if (!Number.isFinite(best)) best = null;
  setText('best', best === null ? '—' : formatScore(best));
  setText('runLabel', modes[mode] + '   /   ' + trims[a.trim].name);
  $('energy').hidden = mode !== 3;
  setText('metric', mode === 3 ? 'Peak speed' : 'Run time');
  setText('tSpace', ['Brake', 'Fans', 'Flip', a.trim === 2 ? 'Flip' : 'Brake'][mode]);
  $('tShiftLeft').hidden = mode !== 3 || a.trim === 0;
  $('next').hidden = mode === 3;
  $('clock').lastElementChild.hidden = mode === 3;
}
function notifyRun(s, duration = 0.9) {
  flash = s;
  flashEnd = a.time + duration;
}
function fail(title, detail) {
  shake = 0.12;
  noise(0.3, 0.24, 270);
  sound(166, 0.4, 'triangle', 63, 0.21);
  endRound(false, { title, detail });
}
function success(title, detail) {
  sound(520, 0.42, 'sine', 1040);
  sound(784, 0.65, 'sine', 1568, 0.09);
  endRound(true, { title, detail });
}
function takeoff() {
  a.flight = 0;
  a.inAir = true;
  a.firing = false;
  a.landed = false;
  a.tank -= 230;
  noise(0.8, 0.38, 1800);
  sound(180, 0.45, 'sine', 620, 0.08);
  shake = 0.085;
}
function touchdown() {
  a.y = 0;
  a.roll = 0;
  a.pitch = 0;
  a.inAir = false;
  a.landed = true;
  a.finishAt = a.time + 1.05;
  shake = 0.115;
  noise(0.24, 0.43, 370);
  sound(90, 0.21, 'triangle', 43);
}
function update(dt) {
  if (wasPressed('restart')) {
    reset();
    return;
  }
  if (wasPressed('camera')) view = (view + 1) % 3;
  const gas = isHeld('up'),
    brake = isHeld('down'),
    act = isHeld('action'),
    tap = wasPressed('action');
  const move = Number(isHeld('right')) - Number(isHeld('left'));
  if (mode === 0 && count < staging) {
    const prev = count;
    count += dt;
    for (const at of [0.37, 1.04, 1.71, staging])
      if (prev < at && count >= at)
        sound(at === staging ? 990 : 436, 0.18, 'sine', at === staging ? 1360 : 436, 0.09);
    if ((gas || wasPressed('up')) && count < staging)
      return fail('False start', 'Wait for green before you accelerate.');
    return;
  }
  if (a.startTime === null && gas) a.startTime = a.time;
  if (
    mode !== 0 &&
    a.startTime === null &&
    !brake &&
    a.v === 0 &&
    !(mode === 3 && tap && a.trim === 2) &&
    !a.inAir
  )
    return;
  if (mode === 0 || a.startTime !== null) score = a.time + dt;
  if (a.landed && stunts()) {
    a.v = max(0, a.v - 15 * dt);
    a.s += cos(a.yaw) * a.v * dt;
    a.angle -= (a.v * dt) / 0.369;
    a.time += dt;
    score = a.finishAt - 1.05;
    if (a.time >= a.finishAt) {
      if (mode === 1)
        success('Touchdown', formatScore(score) + ' · Inverted at 26 m. Half-roll and landing complete.');
      else
        success(
          'Fleet cleared',
          formatScore(score) +
            ' · Five vehicles cleared. Landed ' +
            abs(a.landing - landingTarget).toFixed(1) +
            ' m from the target.',
        );
    }
    return;
  }
  if (!a.inAir) {
    const locked = mode === 1 && a.s >= approach;
    simulate(a, dt, {
      gas,
      brake: brake && (!locked || a.v > 0),
      move: locked ? 0 : move,
      hand: act && (mode === 0 || (mode === 3 && a.trim !== 2)),
      boost: mode === 0 || (mode === 3 && isHeld('boost')),
    });
    if (locked) a.v = max(0, a.v);
  } else {
    a.s += cos(a.yaw) * a.v * dt;
    a.x += sin(a.yaw) * a.v * dt;
    a.flight += dt;
    a.firing = false;
    a.meters += abs(a.v) * dt;
  }
  a.time += dt;
  a.peak = max(a.peak, a.v);
  if (mode !== 3 && (abs(a.x) > 7 || a.s < -6))
    return fail('Off course', 'Stay between the runway lights and drive forward.');
  if (mode === 0) {
    if (a.s >= 402.336) {
      score -= max(0, a.s - 402.336) / max(a.v, 1);
      const split = a.split === null ? 'Below 60 mph' : '0–60 in ' + a.split.toFixed(2) + ' s';
      return success(
        'Quarter mile',
        formatScore(score) +
          ' including ' +
          formatScore(a.startTime) +
          ' reaction. ' +
          split +
          ' · ' +
          Math.round(a.v * MPH) +
          ' mph at the line.',
      );
    }
  } else if (mode === 1) {
    if (a.s >= approach && !a.inAir) {
      if (abs(a.x) > 3.42) return fail('Missed ramp', 'Center the Roadster before the ramp.');
      if (!act)
        return fail('Suction lost', 'Hold Space before the curve and keep holding until the ramp ends.');
      if (!a.attached) {
        sound(188, 0.6, 'sine', 514);
        a.attached = true;
        a.yaw = 0;
        a.slip = 0;
      }
      if (a.s >= lip) {
        takeoff();
        a.yaw = PI;
        a.s = approach - 10;
      } else [a.y, , a.pitch] = rampPoint(a.s);
    }
    if (a.inAir) {
      const u = clamp(a.flight / 2.75, 0, 1);
      a.pitch = PI;
      a.roll = PI * ease(clamp(u * 1.55, 0, 1));
      // A gravity-led drop followed by braking thrust for a soft landing.
      const cut = 0.68;
      a.y = u < cut ? 26 * (1 - (u * u) / cut) : (26 * (1 - u) * (1 - u)) / (1 - cut);
      if (u >= 1) {
        touchdown();
        a.yaw = PI;
      }
    }
  } else {
    if (tap && !a.inAir && a.trim === 2) {
      if (a.tank < 230) notifyRun('Gas depleted · R to refill');
      else if (mode === 2 && (a.s < 61 || a.v < 17)) notifyRun('Reach 51 mph in the yellow zone');
      else takeoff();
    }
    if (a.inAir) {
      const u = clamp(a.flight / 2.24, 0, 1);
      a.y = 4 * 6.15 * u * (1 - u);
      a.roll = 2 * PI * ease(clamp((u - 0.04) / 0.92, 0, 1));
      a.pitch = 0.095 * sin(2 * PI * u);
      if (u >= 1) {
        touchdown();
        a.landing = a.s;
        if (mode === 2 && (a.s < 124 || a.s > 149))
          return fail(
            'Outside the zone',
            'Jump in the yellow zone at 51 mph. Aim for the blue landing line.',
          );
      }
    }
    if (mode === 2 && a.s >= 102.9 && a.s <= 122) {
      if (abs(a.x) > 2.7) return fail('Off line', 'Keep the car over the center of the fleet.');
      const required = abs(a.s - 112.3) < 3.8 ? 4.27 : 2.32;
      if (a.y < required)
        return fail('Too low', 'Reach 51 mph, then tap Space in the yellow zone to clear the fleet.');
    }
    if (mode === 3) {
      if (a.charge <= 0) return fail('Battery depleted', 'Restart to recharge the Roadster.');
      if (abs(a.x) > 115 || a.s < -155 || a.s > 4500)
        return fail(
          'Test area limit',
          'Peak speed ' +
            Math.round(a.peak * MPH) +
            ' mph · ' +
            a.meters.toFixed(0) +
            ' m driven. Restart to return to the runway.',
        );
      if (a.gate < markers.length && a.s >= -markers[a.gate].z) {
        const hit = abs(a.x - markers[a.gate].x) < 3.68;
        if (hit) {
          a.cleared++;
          sound(650 + a.cleared * 23, 0.12, 'sine', 1100, 0.08);
        }
        a.gate++;
        notifyRun(
          a.gate === markers.length
            ? a.cleared + ' / 16 gates cleared'
            : hit
              ? 'Gate ' + a.cleared + ' / 16'
              : 'Gate missed',
          0.65,
        );
      }
    }
  }
}
function ease(t) {
  return t * t * (3 - 2 * t);
}
function telemetry() {
  const touch = touchScreen.matches;
  const accel = touch ? 'GO' : 'W / ↑',
    space = touch ? (mode === 1 ? 'FANS' : 'FLIP') : 'SPACE';
  let goal = '',
    hint = '',
    prompt = '',
    hot = false;
  if (mode === 0) {
    goal = 'Quarter mile';
    hint = 'Wait for green, then hold ' + accel;
    if (count < staging) {
      const n = Number(count > 0.37) + Number(count > 1.04) + Number(count > 1.71);
      prompt = '● '.repeat(n) + '○ '.repeat(3 - n);
    } else {
      if (a.time < 0.9 || a.startTime === null) {
        prompt = 'GO   ·   ' + accel;
        hot = true;
      }
      hint =
        a.split === null
          ? 'Hold ' + accel + '   ·   Auto launch'
          : '0–60 mph   ' + formatScore(a.split) + '    /    Reaction   ' + formatScore(a.startTime);
      if (a.startTime !== null) goal = Math.ceil(max(0, 402.336 - a.s)) + ' m to finish';
    }
  } else if (mode === 1) {
    goal = a.landed
      ? 'Touchdown'
      : a.inAir
        ? 'Landing sequence'
        : a.attached
          ? 'Hold suction'
          : 'Inverted ramp';
    hint = a.landed
      ? 'Roll complete'
      : a.inAir
        ? 'Thrusters correcting attitude'
        : accel + '  Accelerate   ·   Hold ' + space + ' for suction';
    if (a.s > 34 && !a.inAir && !a.landed) {
      hot = isHeld('action');
      prompt = hot ? 'FANS ACTIVE' : 'HOLD ' + space;
    }
  } else if (mode === 2) {
    goal = a.landed ? 'Touchdown' : a.inAir ? 'Kickflip' : 'Clear the fleet';
    hint = a.inAir
      ? 'Thrusters active   ·   ' + a.y.toFixed(1) + ' m high'
      : accel + '  Accelerate   ·   Tap ' + space + ' in the yellow zone';
    if (!a.inAir && !a.landed) {
      if (a.s >= jumpStart && a.s <= jumpEnd) {
        hot = a.v >= 22.9;
        prompt = hot ? space + '   ·   FLIP' : 'Accelerate to 51 mph';
      } else if (a.s > 29 && a.s < jumpStart) prompt = 'Jump in ' + Math.ceil(jumpStart - a.s) + ' m';
    }
  } else {
    goal = a.gate < 16 ? 'Free drive   /   ' + a.cleared + ' gates' : 'Free drive';
    hint =
      a.s > 4000
        ? 'End of runway   ·   ' + max(0, Math.floor(4500 - a.s)) + ' m'
        : a.s < 5
          ? accel + '  Accelerate   ·   A / D  Steer'
          : 'Distance   ' +
            (a.meters / 1000).toFixed(2) +
            ' km   ·   ' +
            abs(a.lateral).toFixed(2) +
            ' g lateral';
    if (a.inAir) prompt = 'Kickflip';
    setText(
      'energy',
      ((a.charge / 93) * 100).toFixed(1) + '%  ·  ' + Math.round(a.charge / 0.3) + ' mi rated',
    );
  }
  if (a.time < flashEnd) prompt = flash;
  setText('goal', goal);
  setText('hint', hint);
  setText('prompt', prompt);
  $('prompt').classList.toggle('hot', hot);
  $('prompt').classList.toggle('lights', mode === 0 && count < staging);
  setText('speedValue', String(Math.round(abs(a.v) * MPH)));
  setText('units', a.v < 0 ? 'R · MPH' : 'MPH');
  setText('score', mode === 3 ? Math.round(a.peak * MPH) + ' mph' : score.toFixed(2) + ' s');
  const frac = a.trim ? a.tank / trims[a.trim].liters : abs(a.v) / vmax;
  $('power').style.transform = 'scaleX(' + frac + ')';
  const boostKey = touch ? 'Boost' : 'Shift';
  setText(
    'powerText',
    a.trim ? (mode === 3 ? boostKey + ' · ' : '') + 'Gas ' + Math.ceil(frac * 100) + '%' : 'Electric drive',
  );
}
function motor() {
  if (!_audio) return;
  if (!engine) {
    const osc = _audio.createOscillator(),
      gain = _audio.createGain();
    gain.gain.value = 0;
    osc.type = 'triangle';
    osc.connect(gain).connect(_audio.destination);
    osc.start();
    engine = { osc, gain };
    const buf = _audio.createBuffer(1, _audio.sampleRate * 2, _audio.sampleRate),
      arr = buf.getChannelData(0);
    for (let i = 0; i < arr.length; i++) arr[i] = Math.random() * 2 - 1;
    const node = _audio.createBufferSource(),
      filter = _audio.createBiquadFilter();
    node.buffer = buf;
    node.loop = true;
    filter.type = 'lowpass';
    const vol = _audio.createGain();
    vol.gain.value = 0;
    node.connect(filter).connect(vol).connect(_audio.destination);
    node.start();
    wind = { vol, filter };
  }
  const t = _audio.currentTime,
    live = !_muted && state === 'playing',
    v = abs(a.v);
  engine.osc.frequency.setTargetAtTime(50 + v * 6.8 + (a.attached ? 90 : 0), t, 0.045);
  engine.gain.gain.setTargetAtTime(live ? min(1, v / 5) * (0.029 + (a.ax > 2 ? 0.025 : 0)) : 0, t, 0.055);
  wind.filter.frequency.setTargetAtTime(430 + v * 7 + (a.firing || a.inAir ? 1400 : 0), t, 0.08);
  wind.vol.gain.setTargetAtTime(
    live ? v * 0.0026 + (a.firing ? 0.38 : 0) + (a.inAir ? 0.19 : 0) : 0,
    t,
    0.08,
  );
}
const look = V(),
  follow = V(),
  sideCam = V(),
  sideLook = V();
let slow = 0,
  fast = 0,
  scale = 1,
  invalidated = true;
function resized() {
  invalidated = true;
  renderer.setPixelRatio(min(1.7, devicePixelRatio, sqrt(3300000 / (innerWidth * innerHeight))) * scale);
}
function adapt(dt) {
  if (dt > 0.032) {
    slow++;
    fast = 0;
  } else if (dt < 0.021) {
    fast++;
    slow = max(0, slow - 1);
  }
  if (slow > 32 && scale > 0.57) {
    scale = max(0.56, scale - 0.13);
    slow = 0;
    resized();
  }
  if (fast > 480 && scale < 1) {
    scale = min(1, scale + 0.08);
    fast = 0;
    resized();
  }
}
function draw(dt) {
  const showroom = state === 'title' || state === 'garage' || (state === 'help' && _helpFrom === 'title');
  const u = roadMaterial.uniforms;
  const speed = abs(a.v),
    stunt = mode === 1 && !showroom;
  const onRamp = stunt && a.attached && !a.inAir && !a.landed;
  const z = onRamp ? rampPoint(a.s)[1] : -a.s;
  const angle = stunt && a.inAir ? 0 : a.yaw;
  car.position.set(a.x, a.y, z);
  car.rotation.set(a.pitch, -angle, a.roll, 'YXZ');
  chassis.rotation.z = damp(chassis.rotation.z, -a.lateral * 0.025, 10, dt);
  chassis.rotation.x = damp(chassis.rotation.x, clamp(a.ax * 0.0016, -0.026, 0.03), 9, dt);
  if (showroom) {
    car.position.set(0, 0, 0);
    car.rotation.set(0, 0, 0);
    chassis.rotation.set(0, 0, 0);
  }
  for (const w of wheels) {
    w.hub.rotation.x = showroom ? 0 : a.angle;
    if (w.front) w.pivot.rotation.y = showroom ? 0 : -a.steer * min(0.46, 7 / (speed + 1));
  }
  nozzles.visible = (showroom ? (stunts() ? 2 : selectedTrim) : a.trim) > 0;
  wing.visible = !showroom && speed > 17;
  wing.scale.y = clamp((speed - 17) / 13, 0.02, 1);
  for (const light of lights) light.material.opacity = isHeld('down') ? 0.94 : 0.51;
  for (const jet of jets) {
    jet.visible = !showroom && a.firing;
    jet.scale.z = 0.76 + random() * 0.4;
  }
  u.carPos.value.copy(car.position);
  u.heading.value = angle;
  u.showMode.value = showroom ? 1 : 0;
  u.freeMode.value = mode === 3 && !showroom ? 1 : 0;
  u.fleetMode.value = mode === 2 && !showroom ? 1 : 0;
  u.brake.value = isHeld('down') ? 1.9 : 1;
  ramp.visible = stunt;
  fleet.visible = zone.visible = mode === 2 && !showroom;
  finishLine.visible = mode === 0 && !showroom;
  slalom.visible = mode === 3 && !showroom;
  airfield.visible = showroom || mode !== 3;
  sectorPlacement();
  strip.visible = showroom || mode !== 3;
  strip.position.z = Math.round(car.position.z / 9) * 9;
  ground.position.z = car.position.z;
  if (showroom) {
    camera.fov = (2 * Math.atan(max(0.242, 0.383 / camera.aspect)) * 180) / PI;
    camera.position.set(-6.86, 1.24, 7.02);
    camera.lookAt(0, 0.74, 0.24);
  } else {
    const low = view === 1,
      bird = view === 2;
    camYaw = damp(camYaw, a.yaw, 8, dt);
    const dist = (bird ? 10 : low ? 4.7 : 6.1) + min(speed / 56, 1.6) + max(0, 1.1 - camera.aspect) * 4.5;
    const height = bird ? 6.3 : low ? 1.47 : 2.37;
    const dx = sin(camYaw),
      dz = -cos(camYaw);
    follow.set(a.x - dx * dist, a.y * (a.inAir ? 0.66 : 1) + height, z - dz * dist);
    look.set(a.x + dx * 3.2, a.y * 0.91 + (bird ? 0.2 : 0.71), z + dz * 3.2);
    camera.fov = (low ? 58 : 50) + min(15, speed * 0.29) + max(0, 1 - camera.aspect) * 25;
    if (stunt) {
      const weight = a.inAir || a.landed ? 1 : ease(clamp((a.s - 37) / 34, 0, 1));
      const inside = a.inAir ? 1 : a.landed ? 0 : ease(clamp((a.pitch - 0.6) / 1.85, 0, 1));
      const descent = a.inAir ? ease(clamp(a.flight / 2, 0, 1)) : 0;
      const offset = lerp(3.6, -5.3, inside) + descent * 8.9;
      sideCam.set(a.x - (bird ? 24 : low ? 10 : 14), a.y + offset, z + 5.4);
      sideLook.set(a.x, a.y + 0.65 - inside * (1 - descent) * 1.3, z);
      follow.lerp(sideCam, weight);
      look.lerp(sideLook, weight);
    } else if (a.inAir) {
      const strength = ease(sin(PI * clamp(a.flight / 2.24, 0, 1)));
      sideCam.set(a.x - dx * 5 + dz * 13, a.y + 2.3, z - dz * 5 - dx * 13);
      follow.lerp(sideCam, strength);
      look.lerp(sideLook.set(a.x, a.y * 0.62, z), strength);
    }
    camera.position.copy(follow);
    camera.lookAt(look);
    if (state === 'playing') telemetry();
  }
  camera.updateProjectionMatrix();
  dome.position.copy(camera.position);
  const ref = _muted ? '#mute' : '#sound';
  const icon = $('audio').firstElementChild.firstElementChild;
  if (icon.getAttribute('href') !== ref) icon.setAttribute('href', ref);
  vapor(dt, showroom);
  motor();
  adapt(dt);
}
function sectorPlacement() {
  outskirts.visible = runway.visible = slalom.visible;
  outskirts.position.z = Math.round(car.position.z / 324) * 324;
  runway.position.z = Math.round(car.position.z / 48) * 48;
}
