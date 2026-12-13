// SI units. Tesla announced <1.6, <0.9 and <0.59 s, and reported a
// 0.81 s launch in McGregor. The game assigns the event run to Thrust.
// The other two times and the speed cap are chosen inside those bounds.
// https://electrek.co/2026/10/15/tesla-unveils-cyberfied-new-roadster-kickflip/
// https://electrek.co/2026/10/15/an-updated-technical-look-at-teslas-kick-flipping-0-60-in-1s-next-gen-roadster/
// https://techcrunch.com/2026/10/15/tesla-reveals-spacex-powered-roadster-that-flies-and-falls-with-style/
// Grip, drag, power above 60, gas use and stunt timings are estimates.
const MPH = 1 / 0.44704,
  sixty = 60 / MPH,
  vmax = 232 / MPH;
const trims = [
  { name: 'Performance', time: 1.58, seats: 2, liters: 0, jets: 0 },
  { name: 'Thrust', time: 0.81, seats: 2, liters: 200, jets: 4 },
  { name: 'Rocket', time: 0.58, seats: 1, liters: 600, jets: 10 },
];
function driveForce(v, trim, boost) {
  const target = trims[boost ? trim : 0].time;
  const thrust = sixty / target - sixty / trims[0].time;
  const electric = min(sixty / trims[0].time, 1050000 / (1680 * max(v, 0.01)));
  return electric + thrust * exp(-max(0, v - sixty) / 9) - 0.00039 * max(0, v * v - sixty * sixty);
}
function simulate(a, dt, input) {
  const { gas, brake, move, hand, boost } = input;
  const speed = abs(a.v);
  a.steer = damp(a.steer, move, move === 0 ? 10 : 6.6, dt);
  a.firing = boost && !brake && !hand && gas && a.trim > 0 && a.tank > 0 && a.v >= 0 && a.v < 0.985 * vmax;
  const old = a.v;
  const drag = 0.34 + 0.00042 * speed * speed;
  if (a.firing) a.tank = max(0, a.tank - 40 * dt);
  if (hand) a.v = Math.sign(old) * max(0, speed - 13 * dt);
  else if (brake) a.v = max(-10, a.v - (old > 0 ? 19.8 : 5.4) * dt);
  else if (gas) a.v = min(a.limit, a.v + dt * driveForce(old, a.trim, a.firing));
  else a.v = Math.sign(old) * max(0, speed - drag * dt);
  a.ax = (a.v - old) / dt;
  // Power consumed at the wheels plus rolling resistance and auxiliaries.
  // Rated cruising consumption is a synthetic 300 Wh/mi and the pack is
  // sized for 310 rated miles. Regeneration is limited to 240 kW.
  const driveKW = 1.68 * speed * a.ax;
  const auxKW = a.attached ? 80 : 2.2;
  const watts = 1000 * (auxKW + max(-240, driveKW < 0 ? driveKW * 0.68 : min(1050, driveKW) / 0.92));
  a.charge = clamp(
    a.charge - (watts * dt) / 3600000 - (abs(a.v) * dt * (0.112 + 0.00009 * speed * speed)) / 1000,
    0,
    93,
  );
  const lateralLimit = 20.6;
  const yawRate =
    min(speed * 0.205, lateralLimit / max(1, speed)) * a.steer * Math.sign(a.v) * (hand ? 1.58 : 1);
  a.yaw += yawRate * dt;
  a.slip = damp(a.slip, hand ? a.steer * 0.65 : a.steer * min(0.041, speed / 800), hand ? 4 : 8, dt);
  const delta = (old + a.v) * 0.5 * dt;
  a.x += sin(a.yaw - a.slip) * delta;
  a.s += cos(a.yaw - a.slip) * delta;
  a.meters += abs(delta);
  a.angle -= delta / 0.369;
  a.lateral = (yawRate * a.v) / 9.81;
  if (a.startTime !== null && a.split === null && a.v >= sixty && old < sixty) {
    a.split = a.time - a.startTime + (dt * (sixty - old)) / (a.v - old);
  }
}
function newRun(mode, trim) {
  return {
    x: 0,
    s: 0,
    y: 0,
    v: 0,
    angle: 0,
    yaw: 0,
    slip: 0,
    ax: 0,
    steer: 0,
    lateral: 0,
    meters: 0,
    charge: 93,
    limit: [vmax, 12, 23, vmax][mode],
    time: 0,
    startTime: null,
    split: null,
    peak: 0,
    trim,
    tank: trims[trim].liters,
    firing: false,
    roll: 0,
    pitch: 0,
    flight: 0,
    inAir: false,
    landed: false,
    attached: false,
    gate: 0,
    cleared: 0,
    finishAt: 0,
  };
}

// Distance along the ramp transitions from the straight to a half circle,
// followed by a flat inverted section.
const radius = 13,
  approach = 73,
  arcLength = PI * radius,
  lip = approach + arcLength + 10;
function rampPoint(distance, offset = 0) {
  const angle = clamp((distance - approach) / radius, 0, PI),
    runout = max(0, distance - approach - arcLength);
  return [
    radius - (radius - offset) * cos(angle),
    -approach - (radius - offset) * sin(angle) + runout,
    angle,
  ];
}

const jumpStart = 77,
  jumpEnd = 95,
  landingTarget = 139;
