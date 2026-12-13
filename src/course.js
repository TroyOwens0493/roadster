const airfield = group(scene),
  strip = group(scene),
  ramp = group(scene),
  fleet = group(scene),
  zone = group(scene);
const gold = flat(0xff8d42),
  lamp = flat(0xfff3da),
  steel = flat(0x363443),
  wall = flat(0x191a26),
  blue = flat(0x71caff);
function lightsAt(points, parent) {
  const a = new THREE.BufferGeometry();
  a.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  const m = new THREE.PointsMaterial({
    map: flare,
    color: 0xffbe81,
    transparent: true,
    depthWrite: false,
    size: 1.8,
    blending: THREE.AdditiveBlending,
  });
  parent.add(new THREE.Points(a, m));
}
function makeScene() {
  const city = [];
  for (let i = 0; i < 310; i++) {
    const z = random() * 600 - 300,
      x = (random() < 0.5 ? -1 : 1) * (75 + random() * 120);
    const h = 1.2 + random() ** 5 * 3.1;
    box(airfield, i % 3 ? wall : steel, 3 + random() * 16, h, 2 + random() * 7, x, h / 2, z);
    for (let j = 0; j < 7; j++) city.push([x - Math.sign(x) * 10, h * random(), z + random() * 7]);
  }
  for (const side of [-1, 1]) {
    for (let i = -5; i < 7; i++) {
      const z = i * 27 - 4,
        x = side * 13;
      if (side > 0 && z < 0 && z > -50) continue;
      box(airfield, trim, 0.093, 6.6, 0.093, x, 3.3, z);
      box(airfield, black, 0.22, 0.46, 1.37, x, 6.56, z);
      for (let k = -1; k < 2; k++) box(airfield, lamp, 0.25, 0.29, 0.385, x, 6.58, z + k * 0.43);
      glow(airfield, 0xffe8cf, x - side * 0.21, 6.59, z, 4.2, 3.7, 0.68);
      glow(airfield, 0xdddfff, x - side * 0.24, 6.59, z, 9, 0.24, 0.36);
    }
    for (let i = 0; i < 8; i++) {
      const x = side * (51 + random() * 12),
        z = -100 + i * 27;
      if (side > 0 && z < 10 && z > -99) continue;
      box(airfield, wall, 13, 3.45, 18, x, 1.7, z);
      box(airfield, black, 13.5, 0.24, 18.24, x, 3.52, z);
      box(airfield, trim, 13.05, 2, 16, x, 1.26, z);
      box(airfield, lamp, 13.08, 0.077, 17, x, 2.82, z);
      for (let j = 0; j < 9; j++) box(airfield, wall, 13.13, 2.8, 0.1, x, 1.4, z + j * 2 - 8);
    }
    for (let i = -14; i <= 14; i++) {
      const x = side * 8.65,
        z = i * 9;
      box(strip, black, 0.23, 0.09, 0.16, x, 0.045, z);
      box(strip, blue, 0.18, 0.063, 0.11, x, 0.115, z);
      glow(strip, 0x57abff, x, 0.16, z, 1.7, 0.78, 0.73);
      box(strip, wall, 0.42, 0.45, 8.96, side * 11, 0.22, z);
      box(strip, i % 4 ? steel : red, 0.45, 0.093, 8.95, side * 11, 0.45, z);
      box(strip, lamp, 0.47, 0.083, 0.16, side * 11, 0.34, z);
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = 72 + i * 9,
      z = -171 - i * 7,
      h = 9 + random() * 10;
    box(airfield, wall, 2, h, 2, x, h / 2, z);
    box(airfield, wall, 0.11, h + 4, 0.11, x, (h + 4) / 2, z);
    box(airfield, red, 0.22, 0.19, 0.22, x, h + 4, z);
    glow(airfield, 0xff3322, x, h + 4, z, 2.6, 2.6);
    for (let j = 1; j < h; j += 3) box(airfield, trim, 2.45, 0.32, 2.45, x, j, z);
  }
  lightsAt(city, airfield);
  batch(airfield);
  batch(strip);
}
const finishLine = group(scene),
  slalom = group(scene),
  markers = [];
function courseObjects() {
  const slate = flat(0x32333d),
    chalk = flat(0xece4d9);
  const surface = Array.from({ length: 101 }, (_, i) => approach + ((lip - approach) * i) / 100);
  const rail = (x, h) => surface.map((d) => [x, ...rampPoint(d, h).slice(0, 2)]);
  for (const side of [-1, 1]) {
    if (side === 1)
      loft(
        ramp,
        slate,
        surface.map((d) => [
          [-4.5, ...rampPoint(d, 0).slice(0, 2)],
          [4.5, ...rampPoint(d, 0).slice(0, 2)],
        ]),
      );
    if (side === 1)
      loft(
        ramp,
        wall,
        surface.map((d) => [
          [-4.5, ...rampPoint(d, -0.34).slice(0, 2)],
          [4.5, ...rampPoint(d, -0.34).slice(0, 2)],
        ]),
      );
    loft(
      ramp,
      blade,
      surface.map((d) => [
        [side * 4.5, ...rampPoint(d, 0).slice(0, 2)],
        [side * 4.5, ...rampPoint(d, -0.65).slice(0, 2)],
      ]),
    );
    pipe(ramp, red, 0.096, rail(side * 4.36, 0.08));
    pipe(ramp, lamp, 0.042, rail(side * 3.87, 0.035));
    pipe(ramp, red, 0.042, rail(side * 4.53, -0.48));
    for (let i = 1; i < surface.length; i += 8) {
      const [y, z, a] = rampPoint(surface[i], 0.025);
      box(ramp, metal, 0.11, 0.03, 1.7, side * 0.13, y, z).rotation.x = a;
    }
    for (const z of [-87, -90]) box(ramp, wall, 0.39, 20, 0.39, side * 4.3, 10, z);
    for (let j = 0; j < 9; j++) {
      box(ramp, steel, 0.12, 0.15, 4.03, side * 4.3, 1.1 + j * 2.23, -88.5).rotation.x =
        j % 2 ? 0.64 : -0.64;
    }
    for (let j = 0; j < 11; j++) {
      box(ramp, red, 0.19, 0.03, 2.8, side * 3.7, 0.016, -32 - j * 3.8);
      if (j < 9) box(zone, gold, 0.18, 0.025, 1.55, side * 3.5, 0.016, -(jumpStart + 1 + j * 2));
    }
    box(finishLine, wall, 0.46, 6, 0.46, side * 8.1, 3, -402.336);
    box(finishLine, red, 0.1, 5.9, 0.48, side * 7.82, 3, -402.336);
  }
  for (let i = 0; i < 32; i++)
    for (let j = 0; j < 3; j++)
      box(
        finishLine,
        (i + j) % 2 ? chalk : black,
        0.5,
        0.018,
        0.5,
        i * 0.5 - 7.75,
        0.01,
        -402.336 + j * 0.5,
      );
  box(finishLine, wall, 16.66, 1.6, 0.45, 0, 6, -402.336);
  const sign = canvasMap(1024, 128, (c) => {
    c.fillStyle = '#11121a';
    c.fillRect(0, 0, 1024, 128);
    c.font = 'italic bold 82px Arial';
    c.fillStyle = 'white';
    c.textAlign = 'center';
    c.fillText('F I N I S H', 512, 93);
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 4; j++)
        if ((i + j) % 2 === 0) {
          c.fillRect(i * 32, j * 32, 32, 32);
          c.fillRect(1024 - 32 - i * 32, j * 32, 32, 32);
        }
  });
  mesh(
    finishLine,
    new THREE.PlaneGeometry(13, 1.5),
    new THREE.MeshBasicMaterial({ map: sign }),
    0,
    6,
    -402.08,
  );
  for (let i = 0; i < 16; i++) {
    const x = i < 2 ? 0 : sin((i - 1) * 1.25) * 6.8,
      z = -65 - i * 64;
    markers.push({ x, z });
    for (const s of [-1, 1]) {
      box(slalom, blue, 0.17, 3.9, 0.18, x + s * 3.7, 1.95, z);
      box(slalom, white, 0.33, 0.14, 0.31, x + s * 3.7, 4, z);
    }
    box(slalom, blue, 7.42, 0.028, 0.17, x, 0.016, z);
  }
  for (const [i, color] of [0x4c719a, 0xba2036, 0xf3efe7, 0x868795, 0xfbc441].entries()) {
    const vehicle = group(fleet, 0, 0, -105 - i * 3.65),
      m = new THREE.MeshStandardMaterial({ color, metalness: 0.22, roughness: 0.38 });
    const semi = i === 2,
      truck = i === 3;
    const h = semi ? 3.85 : truck ? 1.85 : 1.46,
      l = semi ? 6.6 : truck ? 5.5 : 4.6;
    box(vehicle, m, l, 0.72, 2, 0, 0.65, 0);
    box(vehicle, black, l * 0.94, 0.17, 2.01, 0, 0.27, 0);
    const shape = semi
      ? [
          [-3.26, 0.95],
          [-3.09, 2.6],
          [-2.14, h],
          [-0.76, h],
          [0, 2.35],
          [0.15, 0.96],
        ]
      : [
          [-l * 0.5, 0.95],
          [-l * 0.31, 1.1],
          [-0.38, h],
          [0.69, h - 0.03],
          [l * 0.5, 0.96],
        ];
    loft(
      vehicle,
      semi ? m : alloy,
      shape.map(([x, y]) => [
        [x, y, -0.97],
        [x, y, 0.97],
      ]),
    );
    for (const s of [-1, 1]) {
      face(
        vehicle,
        m,
        shape.map(([x, y]) => [x, y, s * 0.964]),
      );
      if (semi) box(vehicle, carbon, 2.36, 0.83, 0.02, -1.92, 2.14, s * 0.98);
      else
        face(vehicle, carbon, [
          [-1.28, 1.08, s * 0.971],
          [-0.36, h - 0.046, s * 0.971],
          [0.65, h - 0.08, s * 0.971],
          [1.62, 1.08, s * 0.971],
        ]);
      for (const k of [-1, 1]) {
        cylinder(vehicle, black, 0.395, 0.235, k * l * 0.32, 0.39, s * 0.943, 'z', 20);
        cylinder(vehicle, blade, 0.259, 0.241, k * l * 0.32, 0.39, s * 0.943, 'z', 16);
      }
      box(vehicle, red, 0.08, 0.105, 0.51, l / 2, 0.9, s * 0.7);
    }
    batch(vehicle);
  }
  for (const z of [-jumpStart, -jumpEnd, -landingTarget]) {
    box(zone, z === -landingTarget ? blue : gold, 7, 0.022, 0.33, 0, 0.014, z);
    for (let k = -3; k <= 3; k++)
      for (const side of [-1, 1])
        box(
          zone,
          z === -landingTarget ? blue : gold,
          0.09,
          0.02,
          0.53,
          k + side * 0.158,
          0.014,
          z + 0.65,
        ).rotation.y = side * 0.68;
  }
  for (const g of [ramp, zone, finishLine, slalom]) batch(g);
}

// Buildings and braking markers outside the open handling pad. Two adjacent
// sections tile the straight and keep the draw cost independent of distance.
const outskirts = group(scene),
  runway = group(scene);
function freeSite() {
  const city = [];
  for (const side of [-1, 1]) {
    for (let i = -18; i <= 18; i++) {
      const x = side * (152 + random() * 45),
        z = i * 27,
        h = 2 + random() * 4;
      box(outskirts, wall, 14, h, 23, x, h / 2, z);
      box(outskirts, trim, 15, 0.24, 23.4, x, h, z);
      for (let j = 0; j < 6; j++) city.push([x - 8 * side, h * 0.75, z + j * 3 - 8]);
      if (i % 3 === 0) {
        box(outskirts, wall, 1, h * 3.6, 1, x, 1.8 * h, z);
        box(outskirts, red, 1, 0.38, 1, x, h * 3.6, z);
      }
    }
    for (let i = -34; i <= 34; i++) {
      const z = i * 12;
      box(runway, blue, 0.26, 0.057, 0.24, side * 8.6, 0.028, z);
      box(runway, metal, 0.22, 0.18, 0.23, side * 115, 0.09, z);
      if (i % 4 === 0) {
        box(runway, trim, 0.32, 0.096, 1.8, side * 14, 0.048, z);
        box(runway, gold, 0.115, 0.016, 1.74, side * 14, 0.103, z);
      }
    }
  }
  lightsAt(city, outskirts);
  batch(outskirts);
  batch(runway);
}
