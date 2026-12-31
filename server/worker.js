// Servidor de las mesas con amigos. Una mesa = un Durable Object.
import {DurableObject} from 'cloudflare:workers';
import '../logic.js';

const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789', DAY=864e5;
const BOT_MS=1200, AWAY_MS=45e3, STALE_MS=70e3;
const BOTS=['Bunica','Nea Ion','Tanti Mia'];

export default {
  async fetch(req,env){
    const u=new URL(req.url), m=u.pathname.match(/^\/ws\/([A-Z0-9]{5})$/);
    if(m){
      if(req.headers.get('Upgrade')!=='websocket') return new Response('Falta websocket',{status:426});
      if(req.headers.get('Origin')!==u.origin) return new Response('Origen no permitido',{status:403});
      return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
    }
    if(u.pathname==='/new'&&req.method==='POST'){
      if(req.headers.get('Origin')!==u.origin) return new Response('Origen no permitido',{status:403});
      for(let i=0;i<5;i++){
        const code=[...crypto.getRandomValues(new Uint8Array(5))].map(b=>ABC[b%ABC.length]).join('');
        if(await env.ROOM.get(env.ROOM.idFromName(code)).init(code)) return Response.json({code});
      }
      return new Response('Sin códigos libres',{status:503});
    }
    return env.ASSETS.fetch(req);
  }
};

export class Room extends DurableObject{
  constructor(ctx,env){
    super(ctx,env); this.R=createRemi();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'));
    ctx.blockConcurrencyWhile(async()=>{this.r=await ctx.storage.get('room');if(this.r) this.R.G=this.r.G});
  }
  async init(code){
    if(this.r) return false;
    this.r={code,players:[],seq:0,G:null}; await this.save(); await this.ctx.storage.setAlarm(Date.now()+DAY); return true;
  }
  async save(){this.r.last=Date.now();this.r.G=this.R.G||null;await this.ctx.storage.put('room',this.r)}

  async fetch(){
    const [client,ws]=Object.values(new WebSocketPair());
    if(!this.r){ws.accept();ws.send(JSON.stringify({fatal:'Esa mesa no existe o ya se ha cerrado.'}));ws.close(1000)}
    else{this.ctx.acceptWebSocket(ws);ws.serializeAttachment({at:Date.now()})}
    return new Response(null,{status:101,webSocket:client});
  }

  // Un móvil que se duerme puede no cerrar el socket: sin ping reciente cuenta como ausente.
  sockets(pid,except){
    return this.ctx.getWebSockets().filter(ws=>{
      const a=ws.deserializeAttachment(); if(ws===except||ws.readyState!==1||!a?.pid||pid&&a.pid!==pid) return false;
      return Date.now()-Math.max(a.at,+this.ctx.getWebSocketAutoResponseTimestamp(ws)||0)<STALE_MS;
    });
  }
  seat(pid){return this.R.G?this.R.G.P.findIndex(p=>p.pid===pid):-1}
  host(){return this.r.players[0]?.id}

  broadcast({ack,fresh,except}={}){
    const on=new Set(this.sockets(0,except).map(ws=>ws.deserializeAttachment().pid)), G=this.R.G;
    for(const ws of this.sockets(0,except)){
      const {pid}=ws.deserializeAttachment(), s=this.seat(pid);
      const room={code:this.r.code,host:pid===this.host(),started:!!G,seated:s>=0,
        players:this.r.players.map(p=>({name:p.name,me:p.id===pid,host:p.id===this.host(),off:!on.has(p.id),wait:!!G&&this.seat(p.id)<0}))};
      let game=null;
      if(s>=0){game=this.R.view(s);game.P.forEach((p,i)=>{const q=G.P[(i+s)%G.P.length];p.off=!!q.pid&&!on.has(q.pid)})}
      try{ws.send(JSON.stringify({room,game,fresh,ack:ws===ack}))}catch{}
    }
  }

  async webSocketMessage(ws,data){
    if(typeof data!=='string'||data.length>2000||!this.r) return;
    let a; try{a=JSON.parse(data)}catch{return}
    if(!a||typeof a!=='object') return;
    const err=m=>ws.send(JSON.stringify({err:m})), at=ws.deserializeAttachment(), r=this.r;
    let pid=at.pid, fresh=false;
    if(!pid){
      if(a.a!=='hello'||typeof a.token!=='string'||!/^[0-9a-f]{32}$/.test(a.token)) return;
      const name=[...String(a.name||'').replace(/[\p{C}\s]+/gu,' ').trim()].slice(0,14).join('')||'Jugador';
      let p=r.players.find(p=>p.token===a.token);
      if(!p){
        if(r.players.length>=4){ws.send(JSON.stringify({fatal:'La mesa está llena.'}));return ws.close(1000)}
        p={id:++r.seq,token:a.token}; r.players.push(p);
      }
      p.name=name; delete p.away; const g=this.R.G?.P.find(q=>q.pid===p.id); if(g) g.name=name;
      ws.serializeAttachment({pid:p.id,at:Date.now()});
    }else if(a.a==='leave'){
      r.players=r.players.filter(p=>p.id!==pid);
      const g=this.R.G?.P[this.seat(pid)]; if(g){g.pid=0;g.bot=this.freeBot()}
      ws.serializeAttachment({}); ws.close(1000);
      if(!r.players.length){this.r=this.R.G=null;await this.ctx.storage.deleteAlarm();return this.ctx.storage.deleteAll()}
    }else if(a.a==='start'){
      if(pid!==this.host()) return err('Solo reparte quien dirige la mesa.');
      const bots=Math.min(4-r.players.length,Math.max(0,a.bots|0));
      if(r.players.length+bots<2) return err('Hacen falta al menos dos jugadores.');
      this.R.newMatch(a.mode==='tabla'?'tabla':'etalat',[...r.players.map(p=>({name:p.name,pid:p.id})),...BOTS.slice(0,bots).map((name,i)=>({name,bot:i+1}))]);
      fresh=true;
    }else{
      const s=this.seat(pid); if(s<0) return err('No estás en esta partida.');
      const round=this.R.G.round, e=this.R.play(s,a); if(e) return err(e);
      fresh=this.R.G.round!==round;
    }
    await this.save(); this.broadcast({ack:ws,fresh}); await this.schedule();
  }
  freeBot(){return [1,2,3].find(b=>!this.R.G.P.some(p=>p.bot===b))||1}

  async webSocketClose(ws){await this.gone(ws)}
  async webSocketError(ws){await this.gone(ws)}
  async gone(ws){
    try{ws.close(1000)}catch{}
    if(!this.r||!ws.deserializeAttachment()?.pid) return;
    this.broadcast({except:ws}); await this.schedule(ws);
  }

  // Un solo despertador: turno del ordenador, relevo de un ausente o limpieza de la mesa.
  async schedule(except){
    const G=this.R.G, now=Date.now(); let t=now+DAY;
    if(G&&!G.over&&this.sockets(0,except).length){
      const cur=G.P[G.turn], p=this.r.players.find(p=>p.id===cur.pid);
      if(!p) t=now+BOT_MS;
      else if(this.sockets(p.id,except).length){delete p.away;t=now+STALE_MS}
      else{if(!p.away){p.away=now;await this.save()} t=Math.max(now+BOT_MS,p.away+AWAY_MS)}
    }
    await this.ctx.storage.setAlarm(t);
  }
  async alarm(){
    if(!this.r) return; const G=this.R.G;
    if(!this.sockets().length){                            // se borra tras un día entero sin nadie
      const end=(this.r.last||0)+DAY; if(Date.now()<end) return this.ctx.storage.setAlarm(end);
      this.ctx.getWebSockets().forEach(ws=>{try{ws.close(1000)}catch{}}); this.r=this.R.G=null; return this.ctx.storage.deleteAll();
    }
    if(G&&!G.over){
      const cur=G.P[G.turn], p=this.r.players.find(p=>p.id===cur.pid), here=p&&this.sockets(p.id).length;
      if(!p||!here&&p.away&&Date.now()-p.away>=AWAY_MS){this.R.botTurn();await this.save();this.broadcast()}
      else if(!here) this.broadcast();
    }
    await this.schedule();
  }
}
