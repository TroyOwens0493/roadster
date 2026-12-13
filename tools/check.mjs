// Deterministic runs exercise the same fixed-step simulator as the browser.
// Run with node tools/check.mjs, no browser or installed packages required.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = (file) => readFileSync(new URL('../src/' + file + '.js', import.meta.url), 'utf8');
const context = {
  assert,
  console,
  formatScore: (x) => x.toFixed(2),
  matchMedia: () => ({ matches: false }),
  V: () => ({}),
  sound() {},
  noise() {},
  held: new Set(),
  pressed: new Set(),
  isHeld(key) {
    return context.held.has(key);
  },
  wasPressed(key) {
    return context.pressed.has(key);
  },
  endRound(ok, data) {
    context.result = { ok, ...data };
  },
  result: null,
  score: 0,
  shake: 0,
};
const defs = `
const {PI,cos,sin,exp,abs,max,min}=Math;
const clamp=(n,lo,hi)=>min(hi,max(lo,n));
const damp=(a,b,k,dt)=>b+(a-b)*exp(-k*dt);
`;

const test = `
const dt=1/120;
function prepare(id,trim){
 mode=id;a=newRun(mode,trim);result=null;count=0;staging=0;
 held.clear();pressed.clear();held.add('up');
}
function step(){ update(dt);pressed.clear(); }
function until(done){
 for(let n=0;n<120*40;n++){if(done())return;step()}
 assert.fail('run timed out: '+mode);
}
for(const [i,expected] of [1.58,.81,.58].entries()){
 prepare(0,i);until(()=>result);
 assert.ok(result.ok,result.title);assert.ok(Math.abs(a.split-expected)<.0001);
 console.log(trims[i].name,'0-60',a.split.toFixed(2),'quarter mile',score.toFixed(2));
 prepare(3,i);held.add('boost');until(()=>a.v>=vmax||result);
 assert.equal(Math.round(a.v*MPH),232);
 assert.ok(a.charge<93&&a.charge>0);
 held.delete('up');held.add('down');until(()=>a.v<=0);assert.ok(!result);
}
prepare(0,1);staging=3;step();assert.equal(result.title,'False start');
prepare(1,2);until(()=>result);assert.equal(result.title,'Suction lost');
prepare(1,2);held.add('action');until(()=>a.pitch===PI);
assert.ok(abs(a.y-26)<.01);
held.delete('up');held.add('down');until(()=>a.v===0||result);
assert.ok(!result);const stopped=a.s;held.delete('down');
for(let i=0;i<75;i++)step();
assert.equal(a.s,stopped);
held.add('up');until(()=>result);assert.ok(result.ok,result.title);
prepare(2,2);until(()=>result);assert.equal(result.title,'Too low');
for(let distance=jumpStart;distance<=jumpEnd;distance+=.5){
 prepare(2,2);until(()=>a.s>=distance);
 pressed.add('action');until(()=>result);assert.ok(result.ok,'jump at '+distance+' m: '+result.title);
}
prepare(3,2);until(()=>a.v>20);held.add('right');
for(let i=0;i<120;i++)step();
assert.ok(a.x>0&&a.lateral>2&&a.lateral<2.11);
console.log('All checks passed');
`;
runInNewContext([defs, source('physics'), 'const markers=[];', source('game'), test].join('\n'), context);
