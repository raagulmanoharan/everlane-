import Peer from 'peerjs';
import {PROTOCOL_VERSION} from './remote-input.js';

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
  let connection=null, channel=null, closed=false, pendingTimer, everConnected=false;
  const timers=new Set();
  const later=(fn,ms)=>{const t=setTimeout(()=>{timers.delete(t);fn();},ms);timers.add(t);return t;};
  const cancel=timer=>{clearTimeout(timer);timers.delete(timer);};
  function loseConnection() {
    if (closed) return;
    const old=connection; connection=null; channel=null; cancel(pendingTimer);
    input.disconnect(); old?.close(); onState({state:'disconnected',message:'Phone disconnected. Scan the code again to reconnect.'});
  }
  function status() {
    input.setBlocked(blocked());
    controlSend(connection,input.status(performance.now()));
  }
  peer.on('open',()=>{
    cancel(startTimer);
    const link=new URL(`${import.meta.env.BASE_URL}controller.html`,url);link.search='';link.hash=new URLSearchParams({host,token}).toString();
    onState({state:'waiting',url:link.href,message:'Scan with your phone camera. Use the same Wi-Fi for the best response.'});
  });
  peer.on('connection',candidate=>{
    if (closed || connection || candidate.metadata?.v!==PROTOCOL_VERSION || candidate.metadata?.token!==token) {
      candidate.on('error',()=>{}); candidate.close(); return;
    }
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
        cancel(pendingTimer);everConnected=true;input.connect();status();
        onState({state:'connected',message:'Phone paired. Close this panel, then tap Start driving on your phone.'});
      });
      incoming.addEventListener('message',event=>{
        if (closed || connection!==candidate || typeof event.data!=='string' || event.data.length>1024) return;
        try {
          const frame=JSON.parse(event.data);
          input.setBlocked(blocked()); input.receive(frame,performance.now());
          if (frame.type==='input' && Number.isFinite(frame.sentAt) && Number.isSafeInteger(frame.seq) && frame.seq%15===0)
            controlSend(candidate,{type:'pong',sentAt:frame.sentAt});
        } catch { /* Ignore malformed input. It must not keep the watchdog alive. */ }
      });
      incoming.addEventListener('close',()=>{if(connection===candidate)loseConnection();});
      incoming.addEventListener('error',()=>{if(connection===candidate)loseConnection();});
    };
  });
  peer.on('error',error=>{
    if (closed || channel?.readyState==='open') return;
    onState({state:'error',message:error.type==='browser-incompatible'
      ? 'This browser does not support phone control. Try a current Chrome, Safari or Firefox.'
      : 'Could not open pairing. Check your connection, then try again.'});
  });
  peer.on('disconnected',()=>{if(!closed && !connection)onState({state:'error',message:'Pairing service disconnected. Try a new pairing code.'});});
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

export function createPhoneSession({details, onState, onStatus, onLatency=()=>{}, options=peerOptions()}) {
  const peer=new Peer(undefined,options);
  let connection, channel, closed=false, opened=false;
  function fail(message) { if(!closed){dispose();onState({state:'error',message});} }
  const timeout=setTimeout(()=>fail('Could not reach the game. Keep the desktop open, use the same Wi-Fi and scan a fresh code.'),15000);
  peer.on('open',()=>{
    if(closed)return;
    connection=peer.connect(details.host,{reliable:true,serialization:'json',metadata:{v:PROTOCOL_VERSION,token:details.token}});
    connection.on('open',()=>{
      channel=connection.peerConnection.createDataChannel(INPUT_CHANNEL,{ordered:false,maxRetransmits:0});
      channel.addEventListener('open',()=>{opened=true;clearTimeout(timeout);onState({state:'connected',message:'Connected to your game'});});
      channel.addEventListener('close',()=>fail('Connection lost. The car is braking. Reconnect to continue.'));
      channel.addEventListener('error',()=>fail('Connection interrupted. Reconnect to continue.'));
    });
    connection.on('data',data=>{
      if(data?.type==='status' && data.v===PROTOCOL_VERSION && Number.isSafeInteger(data.epoch)
        && Number.isFinite(data.lease) && typeof data.blocked==='boolean') onStatus(data);
      if(data?.type==='pong' && Number.isFinite(data.sentAt)) {
        const rtt=performance.now()-data.sentAt;if(rtt>=0&&rtt<10000)onLatency(rtt);
      }
    });
    connection.on('close',()=>fail(opened?'Desktop disconnected. Scan a new code to reconnect.':'Pairing refused or expired. Scan a fresh code on the desktop.'));
    connection.on('error',()=>fail('Could not connect to this game. Scan a fresh code on the desktop.'));
  });
  peer.on('error',()=>fail('Could not reach the game. Check Wi-Fi and scan a fresh code.'));
  // Signalling can disappear after the direct connection is established.
  peer.on('disconnected',()=>{if(!opened)fail('Pairing service unavailable. Please retry.');});
  function dispose() {
    if(closed)return;closed=true;clearTimeout(timeout);channel?.close();connection?.close();peer.destroy();
  }
  return {send:frame=>sendLatest(channel,frame),dispose,get connected(){return !closed&&channel?.readyState==='open';}};
}
