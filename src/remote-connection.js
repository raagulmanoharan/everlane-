import Peer from 'peerjs';
import {PROTOCOL_VERSION, INPUT_TIMEOUT, validInput} from './remote-input.js';

export const INPUT_CHANNEL = 'everwild-driving-v1';
const SEND_LIMIT = 2048;
export function peerOptions(env=import.meta.env) {
  const options={debug:0, config:{iceServers:[{urls:'stun:stun.l.google.com:19302'}]}};
  if (env.VITE_PEER_HOST) Object.assign(options, {
    host:env.VITE_PEER_HOST, port:Number(env.VITE_PEER_PORT || 443),
    path:env.VITE_PEER_PATH || '/', secure:env.VITE_PEER_SECURE !== 'false',
  });
  if (env.VITE_REMOTE_ICE_SERVERS) options.config.iceServers=JSON.parse(env.VITE_REMOTE_ICE_SERVERS);
  return options;
}
export function sendLatest(channel, data) {
  if (channel?.readyState!=='open' || channel.bufferedAmount>SEND_LIMIT) return false;
  try { channel.send(JSON.stringify(data)); return true; } catch { return false; }
}
function controlSend(connection, data) {
  if (!connection?.open || connection.dataChannel.bufferedAmount>SEND_LIMIT) return;
  try { connection.send(data); } catch { /* The watchdog handles lost messages. */ }
}
export function pairingDetails(hash) {
  const params=new URLSearchParams(hash.replace(/^#/,''));
  const host=params.get('host'), token=params.get('token');
  if (!/^ew-[a-f0-9-]{36}$/.test(host || '') || !/^[a-f0-9-]{36}$/.test(token || '')) return null;
  return {host,token};
}

export function createHostSession({input, onState, blocked=()=>false, options=peerOptions(), url=location.href}) {
  const host=`ew-${crypto.randomUUID()}`, token=crypto.randomUUID();
  const peer=new Peer(host, options);
  let connection=null, channel=null, closed=false, pendingTimer, everConnected=false, owner=null;
  let lastReceived=-Infinity, lastReliable=-Infinity, signalTimer=null, signalAttempts=0;
  const timers=new Set();
  const later=(fn,ms)=>{const t=setTimeout(()=>{timers.delete(t);fn();},ms);timers.add(t);return t;};
  const cancel=timer=>{clearTimeout(timer);timers.delete(timer);};
  function loseConnection() {
    if (closed) return;
    const old=connection; connection=null; channel=null; cancel(pendingTimer);
    input.disconnect(); old?.close(); onState({state:'disconnected',message:'Waiting for your phone to reconnect…'});
  }
  function status() {
    input.setBlocked(blocked());
    const now=performance.now(), state=input.status(now);
    // Latest-only status avoids reliable-channel head-of-line blocking during
    // a network hiccup. Keep a slower fallback for older controller pages.
    sendLatest(channel,state);
    if(connection?.metadata?.fastStatus!==true||now-lastReliable>1000){controlSend(connection,state);lastReliable=now;}
  }
  function reconnectSignalling(){
    if(closed||signalTimer||!peer.disconnected)return;
    signalTimer=later(()=>{signalTimer=null;if(closed)return;try{if(peer.disconnected)peer.reconnect();}catch{}reconnectSignalling();},Math.min(8000,1000*2**Math.min(signalAttempts++,3)));
  }
  peer.on('open',()=>{
    cancel(startTimer);cancel(signalTimer);signalTimer=null;signalAttempts=0;
    if(everConnected)return;
    const link=new URL(`${import.meta.env.BASE_URL}controller.html`,url);link.search='';link.hash=new URLSearchParams({host,token}).toString();
    onState({state:'waiting',url:link.href,message:'Scan with your phone camera.'});
  });
  peer.on('connection',candidate=>{
    const client=candidate.metadata?.clientId || candidate.peer;
    const ownStaleConnection=connection && owner===client && performance.now()-lastReceived>INPUT_TIMEOUT;
    if (closed || (connection&&!ownStaleConnection)
      || candidate.metadata?.v!==PROTOCOL_VERSION || candidate.metadata?.token!==token) {
      candidate.on('error',()=>{}); candidate.close(); return;
    }
    if(ownStaleConnection)loseConnection();
    connection=candidate;
    pendingTimer=later(()=>{if (connection===candidate && channel?.readyState!=='open') loseConnection();},12000);
    candidate.on('error',()=>{if(connection===candidate)loseConnection();});
    candidate.on('close',()=>{if(connection===candidate)loseConnection();});
    // PeerJS owns one channel per connection. Keep its handler for the
    // reliable control channel, and route only our extra channel ourselves.
    const primaryChannel=candidate.peerConnection.ondatachannel;
    candidate.peerConnection.ondatachannel=event=>{
      const incoming=event.channel;
      if(incoming.label===candidate.label){primaryChannel.call(candidate.peerConnection,event);return;}
      if (incoming.label!==INPUT_CHANNEL || channel || connection!==candidate
        || incoming.ordered || incoming.maxRetransmits!==0) { incoming.close(); return; }
      channel=incoming;
      incoming.addEventListener('open',()=>{
        if(connection!==candidate)return;
        cancel(pendingTimer);everConnected=true;owner=client;lastReceived=performance.now();input.connect();
        onState({state:'connected',message:'Phone connected.'});status();
      });
      incoming.addEventListener('message',event=>{
        if (closed || connection!==candidate || typeof event.data!=='string' || event.data.length>1024) return;
        try {
          const frame=JSON.parse(event.data);
          if(validInput(frame))lastReceived=performance.now();
          input.setBlocked(blocked()); input.receive(frame,performance.now());
          if (frame.type==='input' && Number.isFinite(frame.sentAt) && Number.isSafeInteger(frame.seq) && frame.seq%15===0){
            const pong={type:'pong',sentAt:frame.sentAt};
            if(!sendLatest(channel,pong))controlSend(candidate,pong);
          }
        } catch { /* Ignore malformed input. It must not keep the watchdog alive. */ }
      });
      incoming.addEventListener('close',()=>{if(connection===candidate)loseConnection();});
      incoming.addEventListener('error',()=>{if(connection===candidate)loseConnection();});
    };
  });
  peer.on('error',error=>{
    if(closed)return;
    reconnectSignalling();
    if(channel?.readyState==='open')return;
    onState({state:'error',message:error.type==='browser-incompatible'
      ? 'This browser does not support phone control. Try a current Chrome, Safari or Firefox.'
      : 'Could not open pairing. Check your connection, then try again.'});
  });
  peer.on('disconnected',()=>{reconnectSignalling();if(!closed&&!connection)onState({state:'reconnecting',message:'Restoring the connection…'});});
  const startTimer=later(()=>{if(!peer.open)onState({state:'error',message:'Pairing timed out. Check your connection, then try again.'});},15000);
  const expiration=later(()=>{if(!everConnected){onState({state:'expired',message:'This pairing code expired. Create a new one.'});dispose();}},10*60*1000);
  const heartbeat=setInterval(status,100);
  function dispose() {
    if (closed) return; closed=true;
    clearInterval(heartbeat);cancel(expiration);for(const timer of timers)clearTimeout(timer);timers.clear();
    input.disconnect();channel?.close();connection?.close();peer.destroy();
  }
  return {dispose, get state(){return input.state;}};
}

export function createPhoneSession({details, onState, onStatus, onLatency=()=>{}, options=peerOptions(), clientId=crypto.randomUUID()}) {
  let peer, connection, channel, closed=false, attempt=0, generation=0;
  let retryTimer, connectTimer, lastStatus=0, iceLostAt=0, everOpened=false;
  const alive=()=>channel?.readyState==='open';
  function cleanAttempt(){
    clearTimeout(connectTimer);channel?.close();connection?.close();peer?.destroy();
    channel=null;connection=null;peer=null;
  }
  function retry(){
    if(closed||retryTimer)return;
    generation++;cleanAttempt();
    onState({state:'reconnecting',message:everOpened?'Reconnecting…':'Connecting…'});
    retryTimer=setTimeout(()=>{retryTimer=null;connect();},Math.min(8000,750*2**Math.min(attempt++,4)));
  }
  function message(data){
    if(data?.type==='status'&&data.v===PROTOCOL_VERSION&&Number.isSafeInteger(data.epoch)
      &&Number.isFinite(data.lease)&&typeof data.blocked==='boolean'){
      lastStatus=performance.now();onStatus(data);
    }
    if(data?.type==='pong'&&Number.isFinite(data.sentAt)){
      const rtt=performance.now()-data.sentAt;if(rtt>=0&&rtt<10000)onLatency(rtt);
    }
  }
  function connect(){
    if(closed)return;
    const current=++generation;
    try{peer=new Peer(undefined,options);}catch{retry();return;}
    connectTimer=setTimeout(()=>{if(current===generation)retry();},15000);
    peer.on('open',()=>{
      if(closed||current!==generation)return;
      connection=peer.connect(details.host,{reliable:true,serialization:'json',metadata:{v:PROTOCOL_VERSION,token:details.token,clientId,fastStatus:true}});
      connection.on('open',()=>{
        if(current!==generation)return;
        channel=connection.peerConnection.createDataChannel(INPUT_CHANNEL,{ordered:false,maxRetransmits:0});
        channel.addEventListener('open',()=>{
          if(current!==generation)return;
          everOpened=true;attempt=0;iceLostAt=0;lastStatus=performance.now();clearTimeout(connectTimer);
          onState({state:'connected',message:'Connected'});
        });
        channel.addEventListener('message',event=>{
          if(current!==generation||typeof event.data!=='string'||event.data.length>2048)return;
          try{message(JSON.parse(event.data));}catch{}
        });
        for(const name of ['close','error'])channel.addEventListener(name,()=>{if(current===generation)retry();});
      });
      connection.on('data',data=>{if(current===generation)message(data);});
      for(const name of ['close','error'])connection.on(name,()=>{if(current===generation)retry();});
    });
    // A broker outage is not a driving-channel outage. Established WebRTC
    // sessions keep working without the signalling service.
    peer.on('error',()=>{if(current===generation&&!alive())retry();});
    peer.on('disconnected',()=>{if(current===generation&&!alive())retry();});
  }
  const watchdog=setInterval(()=>{
    if(closed||!alive())return;
    const now=performance.now(), ice=connection?.peerConnection?.iceConnectionState;
    if(ice==='failed'||ice==='closed'){retry();return;}
    if(ice==='disconnected'){if(!iceLostAt)iceLostAt=now;}else iceLostAt=0;
    // Let ICE recover short Wi-Fi interruptions before replacing the channel.
    if((iceLostAt&&now-iceLostAt>6000)||now-lastStatus>10000)retry();
  },500);
  connect();
  return {
    send:frame=>sendLatest(channel,frame),
    reconnect(){if(!closed){generation++;clearTimeout(retryTimer);retryTimer=null;cleanAttempt();attempt=0;connect();}},
    dispose(){if(closed)return;closed=true;generation++;clearTimeout(retryTimer);clearInterval(watchdog);cleanAttempt();},
    get connected(){return !closed&&alive();},
  };
}
