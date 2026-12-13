// World space is in meters. Forward is -Z and the track surface is y = 0.
const { PI, abs, sin, cos, min, max, sqrt, exp, hypot, atan2 } = Math;
const { clamp, lerp, damp } = THREE.MathUtils;
const V = (...a) => new THREE.Vector3(...a);
function place(parent, mesh, x = 0, y = 0, z = 0) {
  parent.add(mesh);
  mesh.position.set(x, y, z);
  return mesh;
}
const group = (p, ...a) => place(p, new THREE.Group(), ...a);
const mesh = (p, geo, mat, ...a) => place(p, new THREE.Mesh(geo, mat), ...a);
const flat = (color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
const cube = new THREE.BoxGeometry();
function box(p, mat, w, h, d, ...a) {
  const o = mesh(p, cube, mat, ...a);
  o.scale.set(w, h, d);
  return o;
}
function face(p, mat, coords) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(coords.flat(), 3));
  const inds = [];
  for (let i = 2; i < coords.length; i++) inds.push(0, i - 1, i);
  geo.setIndex(inds);
  geo.computeVertexNormals();
  return mesh(p, geo, mat);
}
function pipe(p, mat, r, points) {
  const path = new THREE.CatmullRomCurve3(points.map((pt) => V(...pt)));
  return mesh(p, new THREE.TubeGeometry(path, points.length * 3, r, 6), mat);
}
function canvasMap(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  fn(c.getContext('2d'), w, h);
  return new THREE.CanvasTexture(c);
}
const skyMap = new THREE.TextureLoader().load('SKY_DATA', () => {
  invalidated = true;
});
skyMap.wrapS = THREE.RepeatWrapping;
const envGL = `
uniform sampler2D sky;
vec3 environment(vec3 d){
  vec2 uv=vec2(.524+atan(d.x,-d.z)*.15915494,(asin(clamp(d.y,-1.,1.))+.08)/.76);
  return texture2D(sky,uv).rgb;
}`;
const vert = `
varying vec3 wp, wn;
void main(){
  vec4 pos=modelMatrix*vec4(position,1.);
  wp=pos.xyz;
  wn=mat3(modelMatrix)*normal;
  gl_Position=projectionMatrix*viewMatrix*pos;
}`;
function shader(frag, uniforms = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { sky: { value: skyMap }, ...uniforms },
    vertexShader: vert,
    fragmentShader: 'varying vec3 wp, wn;\n' + envGL + frag,
  });
}
const dome = mesh(
  scene,
  new THREE.SphereGeometry(2100, 48, 24),
  shader(`
void main(){
 vec3 v=normalize(wp-cameraPosition);
 gl_FragColor=vec4(environment(v),1.);
}`),
);
dome.material.depthWrite = false;
dome.renderOrder = -10;
const grain = canvasMap(512, 512, (c, w, h) => {
  const im = c.createImageData(w, h);
  for (let i = 0; i < im.data.length; i += 4) {
    im.data[i] = random() * 255;
    im.data[i + 1] = random() * 255;
    im.data[i + 2] = random() * 255;
    im.data[i + 3] = 255;
  }
  c.putImageData(im, 0, 0);
});
grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
grain.anisotropy = 4;
const roadMaterial = shader(
  `
uniform sampler2D grain;
uniform vec3 carPos;
uniform float heading, showMode, brake, freeMode, fleetMode;
float stripe(float x,float w){
  float aa=min(.3,fwidth(x)*.7+.0001);
  return 1.-smoothstep(w-aa,w+aa,abs(x));
}
void main(){
 vec2 p=wp.xz;
 vec3 eye=normalize(cameraPosition-wp);
 vec3 g=texture2D(grain,p*.24).rgb-.5;
 vec3 fine=texture2D(grain,p*.61).rgb-.5;
 vec3 worn=texture2D(grain,p*.032).rgb-.5;
 float roughness=.24*g.x+.18*fine.y+.078*worn.z;
 float dist=length(wp-cameraPosition);
 vec3 refl=reflect(-eye,normalize(vec3(.034*g.r+.016*worn.x,1.,.035*g.g)));
 vec3 skycolor=environment(refl);
 float fres=pow(1.-eye.y,4.);
 vec3 asphalt=vec3(.17,.17,.2)+roughness*.59+worn.y*.042;
 float x=abs(p.x);
 float field=smoothstep(11.+freeMode*106.,11.22+freeMode*106.,x);
 float grass=texture2D(grain,p*vec2(.005,.023)).x;
 float patches=texture2D(grain,p*.0017).y;
 float access=step(3.,abs(mod(p.y+12.,65.)-32.5))*step(2.,abs(mod(x+13.,54.)-27.));
 vec3 soil=mix(vec3(.107,.102,.133),vec3(.238,.163,.155),patches)*(.72+.4*grass);
 soil+=vec3(.038,.03,.027)*sin(x*.98)*smoothstep(13.,35.,x);
 soil+=roughness*.54;
 float concrete=freeMode*smoothstep(10.,13.,x);
 vec2 pad=vec2(x-61.,abs(mod(p.y+36.,245.)-122.5));
 float ring=length(pad);
 float track=freeMode*(stripe(ring-32.,.11)+stripe(ring-45.,.11)+
    .45*stripe(x-115.,.3)+.5*stripe(x-40.,.08)*step(6.,mod(p.y,9.)));
 asphalt+=track*.37;
 asphalt-=freeMode*stripe(ring-38.,.62)*.045;
 asphalt+=concrete*(.04-.064*(stripe(mod(x,9.)-4.5,.012)+stripe(mod(p.y,9.)-4.5,.012)));
 float line=stripe(x-8.,.115)+stripe(x-8.45,.045);
 line+=stripe(x-4.3,.065)*step(8.,mod(p.y+3.,14.));
 line+=stripe(x-9.7,.72)*stripe(mod(p.y+.3,4.)-2.,.27);
 line+=stripe(p.y+2.95,.19)*step(x,7.9);
 line+=showMode*stripe(p.x+2.05,.095);
 float rubber=stripe(x-.86,.17)*(.08+worn.g*.06);
 asphalt-=rubber*.49+stripe(mod(p.y+2.2,7.)-3.5,.007)*.038;
 asphalt+=clamp(line,0.,1.)*(.34+roughness*.77);
 vec3 col=mix(asphalt,skycolor,.11+.39*fres);
 col=mix(col,asphalt,concrete*.63);
 col=mix(col,mix(vec3(.165,.156,.185),soil,access),field*.92);
 col+=vec3(.15,.12,.095)*(1.-smoothstep(.005,.11,eye.y))*(1.-field);
 col+=vec3(.062,.13,.24)*exp(-abs(x-8.65)*2.-abs(mod(p.y+4.5,9.)-4.5)*2.);
 col+=vec3(.075,.052,.046)*exp(-abs(x-10.)*.27-abs(mod(p.y+17.5,27.)-13.5)*.42);
 if(fleetMode>.5){
  float f=abs(mod(p.y+106.825,3.65)-1.825);
  col*=1.-.8*(1.-smoothstep(.89,1.57,f))*(1.-smoothstep(1.9,3.1,x))*step(-121.2,p.y)*step(p.y,-103.);
 }
 vec3 sun=vec3(.854,.049,-.519);
 float spec=max(0.,dot(sun,refl));
 col+=vec3(1.,.53,.21)*pow(spec,240.)*(.33+roughness)*fres*(1.-field*.93);
 vec2 q=p-carPos.xz;
 q=mat2(cos(heading),-sin(heading),sin(heading),cos(heading))*q;
 float shadow=1.-smoothstep(.8,1.35,length(q/vec2(1.22,2.51)));
 float occlusion=1.-smoothstep(.75,1.14,max(abs(q.x)/1.09,abs(q.y)/2.29));
 col*=1.-max(.69*shadow,.92*occlusion)*exp(-max(0.,carPos.y)*1.3);
 vec2 r=q-vec2(0,2.16);
 vec2 spread=vec2(dot(eye.xz,vec2(cos(heading),-sin(heading))),dot(eye.xz,vec2(sin(heading),cos(heading))));
 float t=dot(r,spread);
 float lateral=length(r-t*spread);
 float red=exp(-abs(r.y)*1.7)*exp(-abs(r.x)*1.7)*.52;
 red+=exp(-abs(t-1.)*1.45)*exp(-lateral*2.)*step(0.,t)*1.1;
 float beams=exp(-abs(q.y+6.)*.22-abs(abs(q.x)-.84)*.75)*smoothstep(2.,3.2,-q.y);
 col+=vec3(.18,.19,.23)*beams*exp(-max(0.,carPos.y));
 col+=vec3(1.,.042,.009)*red*(.78+roughness*2.4)*brake*exp(-max(0.,carPos.y));
 gl_FragColor=vec4(mix(col,vec3(.32,.265,.31),smoothstep(90.,850.,dist)*.7),1.);
}`,
  {
    grain: { value: grain },
    carPos: { value: V() },
    heading: { value: 0 },
    showMode: { value: 1 },
    brake: { value: 1 },
    freeMode: { value: 0 },
    fleetMode: { value: 0 },
  },
);
const ground = mesh(scene, new THREE.PlaneGeometry(3100, 3100), roadMaterial);
ground.rotation.x = -PI / 2;
const flare = canvasMap(128, 128, (c, w, h) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, a] of [
    [0, 1],
    [0.05, 0.9],
    [0.18, 0.38],
    [0.42, 0.11],
    [1, 0],
  ])
    g.addColorStop(t, 'rgba(255,255,255,' + a + ')');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
});
function glow(p, c, x, y, z, w, h, opacity = 0.7) {
  const s = place(
    p,
    new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: flare,
        color: c,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
    ),
    x,
    y,
    z,
  );
  s.scale.set(w, h, 1);
  return s;
}
// Bake static parts of the same finish into one draw call.
function batch(parent) {
  const sets = new Map();
  for (const m of [...parent.children]) {
    if (!m.isMesh || m.isInstancedMesh || m.children.length || m.userData.moving) continue;
    const group = sets.get(m.material) ?? [];
    group.push(m);
    sets.set(m.material, group);
  }
  for (const [mat, parts] of sets) {
    if (parts.length < 2) continue;
    const positions = [],
      normals = [],
      uv = [],
      indices = [];
    for (const m of parts) {
      m.updateMatrix();
      const g = m.geometry.clone().applyMatrix4(m.matrix);
      const n = positions.length / 3;
      for (const f of g.attributes.position.array) positions.push(f);
      for (const f of g.attributes.normal.array) normals.push(f);
      if (g.attributes.uv) for (const f of g.attributes.uv.array) uv.push(f);
      for (let i = 0; i < (g.index?.count ?? g.attributes.position.count); i++)
        indices.push(n + (g.index ? g.index.array[i] : i));
      parent.remove(m);
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    if (uv.length === (positions.length * 2) / 3)
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    mesh(parent, geo, mat);
  }
}

// A fixed-size pool of expanding vapor puffs. The particles keep their world
// positions after release, so the plumes follow translation and roll in 3D.
const capacity = 320;
const cloudGeo = new THREE.BufferGeometry();
const centers = new Float32Array(capacity * 3),
  density = new Float32Array(capacity);
const velocity = new Float32Array(capacity * 3),
  ages = new Float32Array(capacity).fill(10);
cloudGeo.setAttribute('position', new THREE.BufferAttribute(centers, 3).setUsage(THREE.DynamicDrawUsage));
cloudGeo.setAttribute('age', new THREE.BufferAttribute(density, 1).setUsage(THREE.DynamicDrawUsage));
const smoke = new THREE.Points(
  cloudGeo,
  new THREE.ShaderMaterial({
    uniforms: { screen: { value: 1 }, grain: { value: grain } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
 attribute float age;
 uniform float screen;
 varying float t;
 void main(){
   t=age;
   if(t>=1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
   vec4 mv=modelViewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*mv;
   gl_PointSize=min(360.,screen*(.21+age*2.8)/max(-mv.z,1.));
 }`,
    fragmentShader: `
 uniform sampler2D grain;
 varying float t;
 void main(){
   vec2 p=gl_PointCoord-.5;
   float noise=texture2D(grain,gl_PointCoord*.022+t*.013).r;
   float a=max(0.,1.-length(p)*2.)*(.53+noise*.69)*max(0.,1.-t);
   gl_FragColor=vec4(mix(vec3(.8,.86,.99),vec3(1.),noise),a*.49);
 }`,
  }),
);
smoke.frustumCulled = false;
scene.add(smoke);
let puffIndex = 0,
  puffTime = 0;
const outlet = V(),
  jetVector = V();
function vapor(dt, showroom) {
  smoke.visible = !showroom;
  if (showroom) {
    ages.fill(10);
    density.fill(1);
    return;
  }
  if (state !== 'playing') return;
  smoke.material.uniforms.screen.value = renderer.domElement.height;
  const flight = a.inAir && (a.flight < 0.68 || a.flight > (mode === 1 ? 1.8 : 1.75));
  const landing = a.landed && a.time < a.finishAt - 0.74;
  const burst = a.firing || flight || landing;
  puffTime = burst ? min(0.08, puffTime + dt) : 0;
  while (puffTime >= 0.013) {
    puffTime -= 0.013;
    for (let i = 0; i < 4; i++) {
      const sx = i % 2 ? 1 : -1,
        sz = i < 2 ? -1 : 1;
      if (a.firing) {
        outlet.set((i - 1.5) * 0.37, 0.376, 2.33);
        jetVector.set(sx * 1, 1, 20);
      } else {
        outlet.set(sx * 0.84, 0.17, sz * 1.44);
        jetVector.set(sx * 3, -13, sz * 2);
      }
      outlet.applyQuaternion(car.quaternion).add(car.position);
      jetVector.applyQuaternion(car.quaternion);
      const k = puffIndex++ % capacity;
      ages[k] = 0;
      outlet.toArray(centers, k * 3);
      velocity[k * 3] = jetVector.x + random() * 3 - 1.5;
      velocity[k * 3 + 1] = jetVector.y + random() * 3 - 1.5;
      velocity[k * 3 + 2] = jetVector.z + random() * 3 - 1.5;
    }
  }
  let live = 0;
  for (let i = 0; i < capacity; i++) {
    const t = (ages[i] += dt);
    density[i] = min(1, t / 0.8);
    if (t >= 0.8) continue;
    live++;
    for (let j = i * 3; j < i * 3 + 3; j++) centers[j] += velocity[j] * dt;
    if (centers[i * 3 + 1] < 0.12) {
      centers[i * 3 + 1] = 0.12;
      velocity[i * 3 + 1] = 1 + random();
      velocity[i * 3] *= 1.9;
      velocity[i * 3 + 2] *= 1.9;
    }
  }
  smoke.visible = live > 0;
  cloudGeo.attributes.position.needsUpdate = cloudGeo.attributes.age.needsUpdate = true;
}
