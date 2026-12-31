// node test/logic.test.mjs
import assert from 'node:assert/strict';
import '../logic.js';
const L=createRemi(); L.g=()=>L.G;
let id=0; const h=s=>s.split(' ').map(x=>x==='J'?{id:id++,j:1}:{id:id++,c:'rgbk'.indexOf(x[0]),n:+x.slice(1)});
const pts=s=>{const m=L.classify(h(s));return m&&L.meldPts(m)};
for(const [s,v] of [['r7 b7 k7',15],['r7 r7 b7',null],['r4 r5 r6',15],['r12 r13 r1',30],['r1 r2 r3',15],['r13 r1 r2',null],['r1 g1 b1',75],
  ['r4 J r6',15],['r4 J J',null],['r12 J r1',30],['r12 r13 J',30],['r13 r1 J',30],['r1 r2 J',15],['r4 r5',null],['r4 b5 r6',null],['J r9 b9',15],['r7 g7 b7 k7 J',null]]) assert.equal(pts(s),v,s);
const add=(m,t)=>L.tryAdd(L.classify(h(m)),h(t)[0]);
assert.ok(add('r4 J r6','r5').joker); assert.ok(!add('r4 r5 J','r7').joker); assert.ok(add('r7 b7 J','k7').joker);
assert.equal(add('r4 r5 r6','r8'),null); assert.ok(add('r11 r12 r13','r1')); assert.equal(add('r1 r2 r3','r13'),null);
assert.equal(L.best(h('r1 r2 r3 r3 r4 r5 b3 k3 J g9')).rest.length,1);
let slow=0,stats={};
for(const mode of ['etalat','tabla'])for(let k=0;k<150;k++){
  L.newMatch(mode,Array.from({length:2+k%3},(_,i)=>({name:'J'+i,bot:i}))); let n=0;
  while(!L.g().over){
    const t=performance.now(); L.botTurn(); slow=Math.max(slow,performance.now()-t);
    const G=L.g(), all=[...G.pile,...G.disc,...G.P.flatMap(p=>p.hand),...G.table.flatMap(m=>m.tiles)];
    assert.equal(all.length,106); assert.equal(new Set(all.map(t=>t.id)).size,106);
    G.table.forEach(m=>assert.ok(L.classify(m.tiles)));
    G.P.forEach((p,i)=>{                                  // la vista no revela fichas ajenas
      const v=JSON.stringify(L.view(i).P.slice(1).map(p=>p.hand)); assert.ok(!/id/.test(v)); assert.deepEqual(L.view(i).P[0].hand,p.hand);
      if(i!==G.turn) assert.equal(L.view(i).fresh,null);
    });
    if(!G.over) G.P.forEach(p=>assert.equal(mode==='tabla'?p.hand.length:p.opened||p.hand.length,mode==='tabla'?14:p.opened||14));
    assert.ok(++n<200);
  }
  const o=L.g().over; if(mode==='tabla'&&o.w>=0) assert.equal(o.melds.reduce((s,m)=>s+m.tiles.length,0),14);
  const s=stats[mode]??={cerradas:0,agotadas:0,turnos:0}; o.w<0?s.agotadas++:s.cerradas++; s.turnos+=n;
}
console.log('OK',stats,'turno más lento',slow.toFixed(0)+'ms');
