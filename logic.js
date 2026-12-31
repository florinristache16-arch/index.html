// Reglas del remi y rivales del ordenador. Lo usan la página y el servidor.
// Cada llamada a createRemi() crea una partida independiente.
globalThis.createRemi=()=>{
const CN=['rojo','amarillo','azul','negro'];
let G;
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const k=Math.floor(Math.random()*(i+1));[a[i],a[k]]=[a[k],a[i]]}return a};
const label=t=>t.j?'comodín':t.n+' '+CN[t.c];
const face=n=>n>9?10:5;                                   // n va de 1 a 14; 14 es el 1 tras el 13
const handVal=t=>t.j?50:t.n===1?25:face(t.n);
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const bare=t=>t.j?{id:t.id,j:1}:{id:t.id,c:t.c,n:t.n};

// Ordena y valida una combinación; null si no vale.
function classify(ts){
  const r=ts.filter(t=>!t.j).map(bare), J=ts.filter(t=>t.j).map(bare), L=ts.length;
  if(L<3||J.length>1) return null;
  if(r.every(t=>t.n===r[0].n)&&new Set(r.map(t=>t.c)).size===r.length&&L<=4){
    if(J[0]) r.push({...J[0],as:{c:[0,1,2,3].find(c=>!r.some(t=>t.c===c)),n:r[0].n}});
    return {type:'g',tiles:r};
  }
  if(L>13||!r.every(t=>t.c===r[0].c)) return null;
  for(const hi of [1,0]){                                // probar el 1 alto y luego bajo
    const s=r.map(t=>({t,n:hi&&t.n===1?14:t.n})).sort((a,b)=>a.n-b.n);
    let joker=J[0], ok=true; const out=[];
    for(const x of s){
      const p=out.length?out[out.length-1].n+1:x.n;
      if(x.n===p) out.push(x);
      else if(x.n===p+1&&joker){out.push({t:{...joker,as:{c:x.t.c,n:p}},n:p},x);joker=null}
      else{ok=false;break}
    }
    if(!ok) continue;
    if(joker){
      const last=out[out.length-1].n, first=out[0].n;
      if(last<14) out.push({t:{...joker,as:{c:r[0].c,n:last+1}}});
      else out.unshift({t:{...joker,as:{c:r[0].c,n:first-1}}});
    }
    return {type:'r',tiles:out.map(x=>x.t)};
  }
  return null;
}
function meldPts(m){
  if(m.type==='g'){const n=m.tiles.find(t=>!t.j).n;return m.tiles.length*(n===1?25:face(n))}
  return sum(m.tiles,t=>{const i=m.tiles.indexOf(t);return t.j?face(t.as.n):t.n===1&&i>0?10:face(t.n)});
}
// Añade una ficha, o la cambia por el comodín que la sustituye.
function tryAdd(m,t){
  const j=m.tiles.find(x=>x.j);
  if(j&&!t.j){
    const same=m.type==='g'?t.n===j.as.n&&!m.tiles.some(x=>!x.j&&x.c===t.c):t.c===j.as.c&&t.n===(j.as.n===14?1:j.as.n);
    if(same){const k=classify(m.tiles.map(x=>x.j?t:x));if(k) return {m:k,joker:bare(j)}}
  }
  const k=classify([...m.tiles,t]); return k&&k.type===m.type?{m:k}:null;
}

// Todas las combinaciones básicas: escaleras de 3 a 5 y grupos, con y sin comodín.
const kind=(c,n)=>c*13+(n===14?1:n)-1, ALL=[];
{
  const put=(ks,pts)=>{ALL.push({ks,j:0,pts});ks.forEach((_,i)=>ALL.push({ks:ks.filter((_,x)=>x!==i),j:1,pts}))};
  for(let c=0;c<4;c++)for(let L=3;L<6;L++)for(let s=1;s+L<=15;s++){
    const ns=Array.from({length:L},(_,i)=>s+i);put(ns.map(n=>kind(c,n)),sum(ns,face))}
  for(let n=1;n<14;n++)for(const cs of [[0,1,2],[0,1,3],[0,2,3],[1,2,3],[0,1,2,3]]) put(cs.map(c=>kind(c,n)),cs.length*(n===1?25:face(n)));
}
// Mejor reparto de una mano. mode: 'n' = más fichas, 'pts' = más puntos.
function best(hand,mode='n',first){
  const by={}, js=[];
  for(const t of [...hand].sort((a,b)=>(b.id===first)-(a.id===first))) t.j?js.push(t):(by[kind(t.c,t.n)]??=[]).push(t);
  const K=Object.keys(by).map(Number), at=new Map(K.map((k,i)=>[k,i])), U=K.map(()=>[]);
  for(const m of ALL){
    if(m.j>js.length||!m.ks.every(k=>at.has(k))) continue;
    const e={is:m.ks.map(k=>at.get(k)),j:m.j,v:mode==='n'?(m.ks.length+m.j)*100+m.pts*.1:m.pts+(m.ks.length+m.j)*.01};
    e.is.forEach(i=>U[i].push(e));
  }
  const memo=new Map();
  const go=(rem,j)=>{
    const i=rem.findIndex(x=>x>0); if(i<0) return {v:0};
    const key=rem.join('')+j; if(memo.has(key)) return memo.get(key);
    const a=rem.slice(); a[i]--; let s=go(a,j), b={v:s.v,nx:s};
    for(const e of U[i]){
      if(e.j>j||!e.is.every(x=>rem[x]>0)) continue;
      const q=rem.slice(); e.is.forEach(x=>q[x]--);
      s=go(q,j-e.j); if(s.v+e.v>b.v) b={v:s.v+e.v,e,nx:s};
    }
    memo.set(key,b); return b;
  };
  const melds=[]; let x=go(K.map(k=>by[k].length),js.length);
  for(;x;x=x.nx) if(x.e){const ts=x.e.is.map(i=>by[K[i]].shift());if(x.e.j) ts.push(js.shift());melds.push(classify(ts))}
  const used=new Set(melds.flatMap(m=>m.tiles.map(t=>t.id)));
  return {melds,rest:hand.filter(t=>!used.has(t.id)),pts:sum(melds,meldPts)};
}
// Cierre pe tablă: qué ficha descartar para que todo lo demás combine.
function closing(hand){
  const b=best(hand); if(b.rest.length>1) return null;
  if(b.rest.length===1&&b.rest[0].id!==G.taken) return {d:b.rest[0],melds:b.melds};
  for(const d of hand){if(d.id===G.taken) continue;const x=best(hand.filter(t=>t!==d));if(!x.rest.length) return {d,melds:x.melds}}
  return null;
}

// players: [{name, bot}], con bot de 1 a 3 para los rivales del ordenador.
function newMatch(mode,players){G={mode,round:0,starter:Math.floor(Math.random()*players.length),P:players.map(p=>({...p,total:0}))};deal()}
function deal(){
  const d=[]; let id=0;
  for(let k=0;k<2;k++){for(let c=0;c<4;c++)for(let n=1;n<14;n++)d.push({id:id++,c,n});d.push({id:id++,j:1})}
  shuffle(d); G.round++; G.turn=G.starter; G.starter=(G.starter+1)%G.P.length;
  G.P.forEach((p,i)=>Object.assign(p,{hand:d.splice(0,i===G.turn?15:14),opened:false,pts:0,said:''}));
  Object.assign(G,{pile:d,disc:[],table:[],phase:'play',taken:null,staged:0,undo:[],over:null,fresh:null,mid:0,recent:[]});
}
const me=()=>G.P[G.turn];
const snap=()=>{const {undo,...s}=G;return JSON.stringify(s)};
const restore=s=>{const {undo}=G;G={...JSON.parse(s),undo}};
function draw(from){
  const t=from==='pile'?G.pile.pop():G.disc.pop(); me().hand.push(t); G.phase='play'; G.fresh=t.id;
  G.taken=from==='pile'?null:t.id; return t;
}
// Jugar una ficha idéntica a la cogida también cuenta como usarla.
function markUsed(ts){const k=me().hand.find(t=>t.id===G.taken);if(k&&ts.some(t=>k.j?t.j:t.c===k.c&&t.n===k.n)) G.taken=null}
function lay(ids){
  const p=me(), ts=p.hand.filter(t=>ids.includes(t.id)), m=classify(ts);
  if(!m) return 'Esas fichas no forman un grupo ni una escalera.';
  if(ts.length>=p.hand.length) return 'Guarda una ficha para el descarte final.';
  const v=meldPts(m); markUsed(ts); p.hand=p.hand.filter(t=>!ids.includes(t.id)); p.pts+=v; G.staged+=v;
  if(G.staged>=45) p.opened=true;
  G.table.push({...m,id:++G.mid}); G.recent.push(G.mid); return '';
}
function addTo(mid,id){
  const p=me(), i=G.table.findIndex(m=>m.id===mid), t=p.hand.find(t=>t.id===id);
  if(!p.opened) return 'Antes de añadir fichas tienes que bajar 45 puntos.';
  if(i<0||!t) return 'Elige antes la ficha que quieres añadir.';
  const r=tryAdd(G.table[i],t); if(!r) return `El ${label(t)} no encaja ahí.`;
  if(p.hand.length<2&&!r.joker) return 'Guarda una ficha para el descarte final.';
  markUsed([t]); p.pts+=meldPts(r.m)-meldPts(G.table[i]); p.hand=p.hand.filter(x=>x!==t); if(r.joker) p.hand.push(r.joker);
  G.table[i]={...r.m,id:mid}; if(!G.recent.includes(mid)) G.recent.push(mid); return '';
}
function whyNot(id){                                      // motivo por el que no se puede descartar
  const p=me(), k=p.hand.find(t=>t.id===G.taken);
  if(G.mode==='tabla') return id===G.taken?'No puedes descartar la ficha que acabas de coger.':'';
  if(G.staged&&!p.opened) return `Llevas ${G.staged} puntos de 45. Baja más o deshaz.`;
  if(k) return `Has cogido el ${label(k)}: úsalo en este turno o deshaz.`;
  return '';
}
function discard(id){
  const p=me(), t=p.hand.find(t=>t.id===id); p.hand=p.hand.filter(x=>x!==t); G.disc.push(t);
  if(!p.hand.length) return finish(G.turn);
  G.turn=(G.turn+1)%G.P.length; G.phase='draw'; G.taken=null; G.staged=0; G.undo=[]; G.fresh=null; G.recent=[];
  if(!G.pile.length) finish(-1);
}
function finish(w,melds){
  const rows=G.P.map((p,i)=>{
    let d;
    if(G.mode==='etalat') d=(p.opened?p.pts-sum(p.hand,handVal):-100)+(i===w?50:0);
    else if(w<0) d=0;
    else if(i===w) d=melds.some(m=>m.tiles.some(t=>t.j))?100:200;
    else d=-sum(best(p.hand,'pts').rest,handVal);
    p.total+=d; return d;
  });
  G.over={w,rows,melds:melds||[]}; G.undo=[];
}

// Única entrada para las jugadas de una persona. Devuelve '' o el motivo del rechazo.
function play(seat,a){
  if(a.a==='next'){if(G.over) deal();return ''}
  if(G.over) return 'La ronda ha terminado.';
  if(G.turn!==seat) return 'Espera a tu turno.';
  const p=me(), E=G.mode==='etalat', ids=Array.isArray(a.ids)?[...new Set(a.ids)]:[], s=snap();
  if(a.a==='take'){
    if(G.phase!=='draw') return 'Ya tienes ficha: ahora descarta una.';
    if(a.from==='disc'&&!G.disc.length) return 'No hay ningún descarte.';
    G.recent=[]; const pile=a.from!=='disc', t=draw(pile?'pile':'disc');
    p.said=pile?'Roba. ':`Coge el ${label(t)}. `; G.undo=pile?[]:[s]; return '';
  }
  if(a.a==='undo'){if(G.undo.length) restore(G.undo.pop());return ''}
  if(G.phase==='draw') return 'Primero roba una ficha.';
  if(a.a==='lay'&&E){const e=lay(ids);if(!e) G.undo.push(s);return e}
  if(a.a==='add'&&E){                                     // varias fichas, en cualquier orden
    if(!ids.length) return 'Elige antes la ficha que quieres añadir.';
    let left=ids, e='';
    while(left.length){const k=left.find(x=>!(e=addTo(a.mid,x)));if(k===undefined){restore(s);return e}left=left.filter(x=>x!==k)}
    G.undo.push(s); return '';
  }
  if(a.a==='drop'){
    const t=p.hand.find(t=>t.id===a.id); if(!t) return 'Elige la ficha que quieres descartar.';
    const w=whyNot(t.id); if(w) return w;
    const rec=G.recent; p.said=(p.said.match(/^(Roba|Coge el [^.]+)\. /)?.[0]||'')+(rec.length?'Juega en la mesa. ':'')+`Deja el ${label(t)}.`;
    discard(t.id); if(!G.over) G.recent=rec; return '';
  }
  if(a.a==='close'&&!E){
    const c=closing(p.hand);
    if(c){p.hand=p.hand.filter(t=>t.id!==c.d.id);G.disc.push(c.d);p.said='¡Cierra!';finish(seat,c.melds);return ''}
    const n=best(p.hand).rest.length-1;
    return n<0?'Todas combinan, pero al descartar una se rompe una combinación.':n===0?'Solo sobra la ficha que acabas de coger, y esa no se puede descartar.':`Todavía no: además del descarte, te ${n===1?'queda 1 ficha':`quedan ${n} fichas`} sin combinar.`;
  }
  return 'Esa jugada no existe.';
}
// Lo que puede ver un jugador, con él en el puesto 0. Nunca incluye fichas ajenas:
// el id de una ficha revela cuál es, así que tampoco se envían los ids.
function view(seat){
  const n=G.P.length, rot=i=>i<0?i:(i-seat+n)%n, at=i=>(i+seat)%n, my=G.turn===seat;
  return {mode:G.mode,round:G.round,phase:G.phase,turn:rot(G.turn),staged:G.staged,table:G.table,disc:G.disc,recent:G.recent,
    taken:my?G.taken:null,fresh:my?G.fresh:null,pile:Array(G.pile.length).fill(0),undo:Array(my?G.undo.length:0).fill(0),
    over:G.over&&{w:rot(G.over.w),rows:G.P.map((_,i)=>G.over.rows[at(i)]),melds:G.over.melds},
    P:G.P.map((_,i)=>{const p=G.P[at(i)];return {name:p.name,bot:p.bot||0,total:p.total,opened:p.opened,pts:p.pts,said:p.said,hand:i?Array(p.hand.length).fill(0):p.hand}})};
}

// Rivales
function keepValue(t,hand){
  if(t.j) return 999;
  let s=0;
  for(const o of hand){
    if(o.id===t.id||o.j) continue;
    if(o.n===t.n) s+=o.c===t.c?-1:2;
    else if(o.c===t.c){const d=Math.min(Math.abs(o.n-t.n),Math.abs((o.n===1?14:o.n)-(t.n===1?14:t.n)));s+=d===1?3:d===2?2:0}
  }
  return s-handVal(t)*(G.mode==='etalat'?.06:.02);
}
function botPlay(){
  const p=me(), mode=p.opened?'n':'pts'; let s=best(p.hand,mode,G.taken);
  if(!s.rest.length){
    const opts=p.hand.filter(t=>t.id!==G.taken).map(d=>best(p.hand.filter(t=>t!==d),mode,G.taken));
    s=opts.reduce((a,b)=>b.rest.length<a.rest.length||b.rest.length===a.rest.length&&b.pts>a.pts?b:a);
  }
  if(p.opened||s.pts>=45) s.melds.forEach(m=>lay(m.tiles.map(t=>t.id)));
  if(!p.opened) return;
  for(let again=true;again&&p.hand.length>1;){
    again=false;
    for(const t of [...p.hand].sort((a,b)=>(b.id===G.taken)-(a.id===G.taken))){
      if(t.j&&p.hand.length>3&&t.id!==G.taken) continue;
      const m=G.table.find(m=>tryAdd(m,t));
      if(m&&!addTo(m.id,t.id)){again=true;break}
    }
  }
}
function botTurn(){
  const i=G.turn; let how=''; G.recent=[];
  if(G.phase==='draw'){
    const d=G.disc[G.disc.length-1];
    if(d&&G.mode==='tabla'&&best([...me().hand,d]).rest.length<=best(me().hand).rest.length-(d.j?0:1)){draw('disc');how=`Coge el ${label(d)}. `}
    else if(d&&G.mode==='etalat'){
      const s=snap(); draw('disc'); botPlay();
      if(!me().opened||me().hand.some(t=>t.id===G.taken)) restore(s); else how=`Coge el ${label(d)}. `;
    }
    if(!how){draw('pile');how='Roba. '}
  }
  const p=G.P[i];
  if(G.mode==='tabla'){
    const c=closing(p.hand);
    if(c){p.hand=p.hand.filter(t=>t!==c.d);G.disc.push(c.d);p.said='¡Cierra!';return finish(i,c.melds)}
  }else botPlay();
  let r=best(p.hand).rest.filter(t=>t.id!==G.taken); if(!r.length) r=p.hand.filter(t=>t.id!==G.taken);
  const out=r.reduce((a,b)=>keepValue(b,p.hand)<keepValue(a,p.hand)?b:a), n=G.recent.length, rec=G.recent;
  p.said=how+(n?'Juega en la mesa. ':'')+`Deja el ${label(out)}.`;
  discard(out.id); if(!G.over) G.recent=rec;
}
return {classify,meldPts,tryAdd,best,closing,label,newMatch,deal,botTurn,play,view,get G(){return G},set G(x){G=x}};
};
