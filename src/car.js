// A lofted shell with separate glass, sill, wheel arches and diffuser.
const car = group(scene),
  chassis = group(car),
  wheels = [],
  nozzles = group(chassis),
  jets = [],
  lights = [],
  wing = group(chassis);
const black = flat(0x070810),
  tire = flat(0x101015),
  trim = flat(0x23232b),
  blade = flat(0x42424b),
  metal = flat(0x8c8a91);
const white = flat(0xfff4df),
  red = flat(0xff1826),
  hot = flat(0xffdfc0);
function finish(kind) {
  return shader(`
 void main(){
  vec3 n=normalize(wn);
  vec3 v=normalize(cameraPosition-wp);
  if(dot(n,v)<0.)n=-n;
  vec3 r=reflect(-v,n);
  float f=pow(1.-max(dot(n,v),0.),3.);
  float up=smoothstep(-.025,.035,r.y);
  vec3 env=mix(vec3(.118,.105,.138)+.05*r.y,environment(r),up);
  vec3 key=normalize(vec3(.922,.06,-.386));
  float s=max(dot(key,r),0.);
  float edge=smoothstep(.84,1.,abs(r.x*.42+r.z*.9));
  float light=pow(max(dot(r,normalize(vec3(-.3,.5,-.82))),0.),20.);
  float band=exp(-abs(r.y-.095)*42.);
  vec3 c;
  if(${kind}==0){
   float l=.61+.26*n.y+.08*n.z-.115*n.x;
   c=vec3(.86,.88,.995)*l;
   c+=vec3(.13,.063,.027)*exp(-abs(r.y+.29)*12.);
   c+=vec3(.064,.054,.08)*smoothstep(-.36,-.29,r.y);
   c+=vec3(1.,.62,.32)*max(dot(n,key),0.)*.56;
   c+=.17*light+vec3(.27,.28,.3)*smoothstep(.31,.42,r.y);
   c=mix(c,env,.19+f*.55)+band*.22+vec3(.04,.03,.025)*edge;
   c+=vec3(.24,.16,.13)*pow(s,24.);
   c-=vec3(.31,.31,.29)*(1.-smoothstep(.18,.84,wp.y));
  }else if(${kind}==1){
   c=vec3(.021,.022,.036)+env*vec3(.68,.475,.29)*(.6+f*.55);
   c+=vec3(.051,.037,.022)*up+band*.1+vec3(.4,.18,.066)*pow(s,6.);
  }else{
   c=vec3(.024,.026,.036)+env*(.19+.28*f)+.16*light+.068*band;
   if(${kind}==3)c=c*1.45+.135*max(n.y,0.)+.1*edge;
  }
  gl_FragColor=vec4(c+vec3(1.,.75,.53)*pow(s,780.),1.);
 }`);
}
const pearl = finish(0),
  glass = finish(1),
  carbon = finish(2),
  alloy = finish(3);
function cylinder(p, m, r, h, x, y, z, axis = 'x', segments = 48, r2 = r) {
  const obj = mesh(p, new THREE.CylinderGeometry(r, r2, h, segments), m, x, y, z);
  if (axis === 'x') obj.rotation.z = PI / 2;
  if (axis === 'z') obj.rotation.x = PI / 2;
  return obj;
}
function ring(p, m, r, t, x, y, z, axis = 'x') {
  const o = mesh(p, new THREE.TorusGeometry(r, t, 8, 56), m, x, y, z);
  if (axis === 'x') o.rotation.y = PI / 2;
  return o;
}
function wheel(side, z) {
  const pivot = group(chassis, side * 0.858, 0.369, z);
  const hub = group(pivot);
  wheels.push({ hub, pivot, front: z < 0 });
  const rubber = group(hub);
  cylinder(rubber, tire, 0.369, 0.253, 0, 0, 0);
  for (const s of [-1, 1]) ring(rubber, tire, 0.342, 0.029, s * 0.123, 0, 0);
  for (const r of [0.321, 0.342, 0.348]) ring(rubber, trim, r, 0.002, side * 0.15, 0, 0);
  cylinder(rubber, black, 0.308, 0.02, side * 0.144, 0, 0);
  ring(rubber, alloy, 0.297, 0.011, side * 0.158, 0, 0);
  ring(rubber, metal, 0.306, 0.0026, side * 0.159, 0, 0);
  cylinder(rubber, blade, 0.243, 0.01, side * 0.15, 0, 0);
  for (const r of [0.16, 0.205, 0.222]) ring(rubber, trim, r, 0.002, side * 0.157, 0, 0);
  for (let i = 0; i < 24; i++) {
    const a = (i * PI) / 12;
    cylinder(rubber, trim, 0.007, 0.005, 0.158 * side, 0.214 * cos(a), 0.214 * sin(a), 'x', 6);
  }
  box(pivot, red, 0.042, 0.173, 0.064, side * 0.153, 0, 0.197);
  for (let i = 0; i < 5; i++) {
    const a = i * PI * 0.4;
    const pt = (r, da, x) => [side * x, r * cos(a + da), r * sin(a + da)];
    face(rubber, carbon, [
      pt(0.036, -0.57, 0.185),
      pt(0.277, -0.2, 0.178),
      pt(0.299, 0.25, 0.167),
      pt(0.299, 0.64, 0.167),
      pt(0.129, 0.54, 0.175),
      pt(0.038, 0.48, 0.185),
    ]);
    face(rubber, alloy, [
      pt(0.042, -0.42, 0.186),
      pt(0.287, -0.21, 0.176),
      pt(0.294, -0.065, 0.182),
      pt(0.112, 0.21, 0.19),
    ]);
    face(rubber, blade, [
      pt(0.068, 0.075, 0.189),
      pt(0.296, -0.065, 0.182),
      pt(0.296, -0.016, 0.184),
      pt(0.101, 0.19, 0.19),
    ]);
    face(rubber, trim, [pt(0.12, 0.25, 0.186), pt(0.297, 0.16, 0.178), pt(0.295, 0.38, 0.172)]);
    cylinder(rubber, metal, 0.007, 0.012, 0.191 * side, 0.056 * cos(a), 0.056 * sin(a), 'x', 8);
  }
  cylinder(rubber, black, 0.051, 0.024, side * 0.19, 0, 0);
  ring(rubber, blade, 0.048, 0.003, side * 0.201, 0, 0);
  batch(rubber);
}
function loft(p, m, rows) {
  const geo = new THREE.BufferGeometry(),
    ind = [];
  const n = rows[0].length;
  geo.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j;
      ind.push(a, a + 1, a + n, a + n, a + 1, a + n + 1);
    }
  geo.setIndex(ind);
  geo.computeVertexNormals();
  return mesh(p, geo, m);
}
function sample(rows, z) {
  let j = 1;
  while (j < rows.length - 1 && z > rows[j][0]) j++;
  const a = rows[j - 1],
    b = rows[j],
    t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1);
  return a.map((v, i) => lerp(v, b[i], t));
}
function makeCar() {
  // z, shoulder width, shoulder height, hood/deck, glass width, roof height
  const sections = [
    [-2.28, 0.775, 0.476, 0.51, 0.6, 0.51],
    [-2.2, 0.865, 0.54, 0.54, 0.63, 0.54],
    [-1.93, 0.958, 0.663, 0.602, 0.66, 0.602],
    [-1.65, 0.998, 0.764, 0.653, 0.693, 0.653],
    [-1.42, 1.01, 0.794, 0.71, 0.71, 0.71],
    [-1.2, 1, 0.8, 0.754, 0.753, 0.754],
    [-1.09, 0.992, 0.793, 0.77, 0.778, 0.79],
    [-0.8, 0.972, 0.78, 0.807, 0.769, 0.903],
    [-0.35, 0.951, 0.78, 0.848, 0.74, 1.078],
    [0.05, 0.949, 0.804, 0.885, 0.721, 1.173],
    [0.32, 0.957, 0.827, 0.908, 0.713, 1.202],
    [0.55, 0.965, 0.844, 0.927, 0.701, 1.196],
    [0.9, 0.99, 0.87, 0.945, 0.676, 1.145],
    [1.24, 1.02, 0.89, 0.946, 0.64, 1.073],
    [1.5, 1.026, 0.89, 0.941, 0.605, 1.015],
    [1.84, 1.015, 0.869, 0.91, 0.586, 0.927],
    [2.12, 0.981, 0.843, 0.865, 0.62, 0.865],
    [2.245, 0.935, 0.82, 0.84, 0.62, 0.84],
  ];
  const zs = sections.map((r) => r[0]);
  for (const center of [-1.4125, 1.4125])
    for (let i = 0; i <= 36; i++) zs.push(center - 0.408 * cos((i * PI) / 36));
  zs.sort((a, b) => a - b);
  const arch = (z) => {
    const d = abs(abs(z) - 1.4125);
    return d > 0.4079 ? 0.181 : 0.37 + sqrt(max(0, 0.408 ** 2 - d ** 2));
  };
  for (const s of [-1, 1]) {
    const panels = [[], [], [], [], [], [], []];
    const cabin = [],
      sideGlass = [],
      belt = [],
      canopyEdge = [];
    for (const z of zs) {
      const [, w, h, d, b, t] = sample(sections, z),
        bottom = arch(z);
      const over = bottom > 0.2;
      const cross = [
        [s * (w - (over ? 0.001 : 0.091)), bottom, z],
        [s * (w - (over ? 0 : 0.036)), max(bottom, 0.255 + 0.025 * z), z],
        [s * w, max(bottom, h - 0.062), z],
        [s * w, h - 0.018, z],
        [s * (w - 0.014), h, z],
        [s * b, d, z],
        [s * (b - 0.075), t - 0.018, z],
        [0, t, z],
      ];
      for (let i = 0; i < 5; i++) panels[i].push([cross[i], cross[i + 1]]);
      if (z >= -1.09 && z <= 1.84) {
        const roof = [s * (b - 0.115), max(d, t - 0.034), z];
        sideGlass.push([cross[5], roof]);
        cabin.push([roof, [s * 0.385, t - 0.006, z], cross[7]]);
        canopyEdge.push(roof);
        belt.push(cross[5]);
      }
    }
    for (const [i, rows] of panels.entries())
      if (rows.length) loft(chassis, i === 0 ? carbon : pearl, rows);
    loft(chassis, glass, sideGlass);
    loft(chassis, glass, cabin);
    for (const front of [true, false]) {
      const marks = zs.filter((z) => (front ? z <= -1.09 : z >= 1.84));
      loft(
        chassis,
        pearl,
        marks.map((z) => {
          const [, w, h, d, b] = sample(sections, z);
          return [
            [s * b, d, z],
            [0, d + 0.007, z],
          ];
        }),
      );
    }
    pipe(chassis, carbon, 0.009, canopyEdge);
    pipe(chassis, black, 0.007, belt);
    const roofAt = (z) => canopyEdge.find((point) => point[2] === z);
    const beltAt = (z) => belt.find((point) => point[2] === z);
    pipe(
      chassis,
      pearl,
      0.01,
      canopyEdge.filter((pt) => pt[2] >= -0.8 && pt[2] <= 0.9),
    );
    pipe(chassis, carbon, 0.014, [roofAt(0.05), beltAt(-0.8)]);
    pipe(chassis, carbon, 0.013, [roofAt(0.55), beltAt(0.55)]);
    face(chassis, pearl, [roofAt(0.9), beltAt(0.55), beltAt(0.9), roofAt(1.24)]);
    // The short mirror stems and housings sit just below the window.
    pipe(chassis, carbon, 0.017, [
      [s * 0.878, 0.799, -0.67],
      [s * 0.987, 0.864, -0.684],
    ]);
    const mirror = mesh(chassis, new THREE.SphereGeometry(1, 18, 10), carbon, s * 1.024, 0.871, -0.674);
    mirror.scale.set(0.095, 0.037, 0.075);
    const cap = mesh(chassis, new THREE.SphereGeometry(1, 18, 8), pearl, s * 1.024, 0.883, -0.686);
    cap.scale.set(0.095, 0.026, 0.068);
    for (const z of [-1.4125, 1.4125]) {
      cylinder(chassis, black, 0.353, 0.15, s * 0.85, 0.354, z);
      wheel(s, z);
      const outline = Array.from({ length: 33 }, (_, i) => {
        const a = (i * PI) / 32,
          at = z + 0.407 * cos(a);
        return [s * sample(sections, at)[1], 0.37 + 0.407 * sin(a), at];
      });
      pipe(chassis, black, 0.009, outline);
      loft(
        chassis,
        black,
        outline.map(([x, y, z]) => [
          [x, y, z],
          [x - s * 0.19, y - 0.018, z],
        ]),
      );
    }
    face(chassis, carbon, [
      [s * 0.963, 0.22, -1.018],
      [s * 0.981, 0.13, -1.06],
      [s * 0.999, 0.13, 1.05],
      [s * 0.995, 0.33, 1.01],
      [s * 0.957, 0.23, 0.49],
    ]);
    pipe(chassis, blade, 0.009, [
      [s * 0.982, 0.135, -1.03],
      [s * 0.989, 0.135, 0.55],
      [s * 1.003, 0.18, 1],
    ]);
    for (const z of [-0.861, 0.725]) {
      const [, w, h, d, b] = sample(sections, z);
      pipe(chassis, trim, 0.003, [
        [s * b, d + 0.003, z],
        [s * (w - 0.014), h + 0.002, z],
        [s * (w + 0.002), h - 0.042, z],
        [s * (w - 0.019), 0.55, z - 0.037],
        [s * (w - 0.055), 0.251, z - 0.1],
      ]);
    }
    box(chassis, carbon, 0.018, 0.021, 0.136, s * 0.959, 0.779, 0.55);
    face(chassis, black, [
      [s * 0.985, 0.711, -1.02],
      [s * 0.985, 0.712, -0.81],
      [s * 0.984, 0.68, -0.926],
    ]);
    // Tail chamfers, rear diffuser and outer aero channels.
    face(chassis, pearl, [
      [s * 0.94, 0.833, 2.244],
      [s * 0.934, 0.57, 2.223],
      [s * 0.615, 0.5, 2.257],
      [s * 0.526, 0.83, 2.26],
    ]);
    face(chassis, carbon, [
      [s * 0.938, 0.511, 2.247],
      [s * 0.708, 0.474, 2.281],
      [s * 0.722, 0.17, 2.247],
      [s * 0.897, 0.184, 2.247],
    ]);
    face(chassis, black, [
      [s * 0.896, 0.493, 2.268],
      [s * 0.786, 0.528, 2.293],
      [s * 0.758, 0.257, 2.25],
      [s * 0.857, 0.31, 2.224],
    ]);
    pipe(chassis, black, 0.019, [
      [s * 0.936, 0.798, 2.251],
      [s * 0.69, 0.81, 2.272],
      [s * 0.37, 0.817, 2.279],
      [0, 0.817, 2.281],
    ]);
    pipe(chassis, red, 0.014, [
      [s * 0.936, 0.798, 2.26],
      [s * 0.69, 0.81, 2.287],
      [s * 0.37, 0.817, 2.294],
      [0, 0.817, 2.296],
    ]);
    pipe(chassis, hot, 0.004, [
      [s * 0.935, 0.799, 2.274],
      [s * 0.69, 0.812, 2.299],
      [s * 0.37, 0.818, 2.307],
      [0, 0.818, 2.309],
    ]);
    pipe(chassis, red, 0.007, [
      [s * 0.934, 0.798, 2.257],
      [s * 0.963, 0.81, 2.182],
      [s * 0.985, 0.82, 2.1],
    ]);
    for (let i = 0; i < 6; i++)
      lights.push(glow(chassis, 0xff1206, s * (i + 0.5) * 0.155, 0.814, 2.316, 0.64, 0.245, 0.49));
    glow(chassis, 0xfb1c0b, s * 0.84, 0.805, 2.316, 1.19, 0.53, 0.29);
    box(wing, carbon, 0.045, 0.155, 0.109, s * 0.57, 0.077, 0);
    const led = glow(chassis, 0xffe6c3, s * 0.63, 0.493, -2.294, 0.7, 0.155, 0.54);
  }
  // Wheel-well liners close the underside without clipping through the fenders.
  face(chassis, carbon, [
    [-0.89, 0.15, 1.97],
    [0.89, 0.15, 1.97],
    [0.89, 0.15, -1.98],
    [-0.89, 0.15, -1.98],
  ]);
  face(chassis, pearl, [
    [-0.782, 0.481, -2.278],
    [-0.85, 0.173, -2.21],
    [0.85, 0.173, -2.21],
    [0.782, 0.481, -2.278],
  ]);
  box(chassis, black, 1.39, 0.26, 0.1, 0, 0.33, -2.25);
  box(chassis, white, 1.39, 0.014, 0.016, 0, 0.477, -2.307);
  box(chassis, carbon, 1.74, 0.08, 0.2, 0, 0.144, -2.2);
  box(chassis, black, 1.69, 0.13, 3.85, 0, 0.169, 0);
  face(chassis, pearl, [
    [-0.934, 0.836, 2.242],
    [0.934, 0.836, 2.242],
    [0.781, 0.494, 2.259],
    [-0.781, 0.494, 2.259],
  ]);
  box(chassis, carbon, 1.538, 0.39, 0.13, 0, 0.359, 2.171);
  box(chassis, black, 1.43, 0.276, 0.045, 0, 0.355, 2.241);
  box(chassis, carbon, 1.73, 0.051, 0.35, 0, 0.156, 2.107);
  box(chassis, black, 0.415, 0.13, 0.023, 0, 0.63, 2.27);
  const badge = canvasMap(512, 128, (c) => {
    c.fillStyle = '#101015';
    c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#dddde1';
    c.font = 'bold 58px Arial';
    c.textAlign = 'center';
    c.fillText('R O A D S T E R', 256, 85);
  });
  mesh(
    chassis,
    new THREE.PlaneGeometry(0.397, 0.102),
    new THREE.MeshBasicMaterial({ map: badge }),
    0,
    0.629,
    2.284,
  );
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.216;
    face(chassis, alloy, [
      [x, 0.097, 2.252],
      [x, 0.145, 2.364],
      [x, 0.25, 2.254],
      [x, 0.182, 2.08],
    ]);
    box(chassis, carbon, 0.015, 0.056, 0.176, x, 0.145, 2.222);
  }
  box(chassis, carbon, 1.5, 0.047, 0.035, 0, 0.531, 2.275);
  box(chassis, alloy, 1.43, 0.018, 0.029, 0, 0.536, 2.291);
  for (const x of [-0.55, -0.189, 0.189, 0.55]) {
    cylinder(nozzles, alloy, 0.102, 0.058, x, 0.376, 2.274, 'z');
    cylinder(nozzles, black, 0.088, 0.062, x, 0.376, 2.28, 'z');
    ring(nozzles, metal, 0.094, 0.005, x, 0.376, 2.308, 'z');
    ring(nozzles, trim, 0.063, 0.006, x, 0.376, 2.313, 'z');
    const jet = group(car, x, 0.37, 2.31);
    jets.push(jet);
    for (let j = 0; j < 6; j++)
      glow(jet, 0xc1dfff, 0, 0, 0.07 + j * 0.34, 0.24 + j * 0.25, 0.24 + j * 0.25, 0.78 - j * 0.134);
  }
  wing.position.set(0, 0.855, 2.035);
  box(wing, carbon, 1.85, 0.038, 0.224, 0, 0.168, 0).rotation.x = 0.08;
  box(wing, pearl, 1.86, 0.016, 0.211, 0, 0.19, 0).rotation.x = 0.08;
  batch(chassis);
  batch(wing);
  batch(nozzles);
}
