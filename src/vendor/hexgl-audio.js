/**
 * Buffered-loop audio manager adapted from HexGL's bkcore/Audio.js.
 * Copyright (c) 2015 Thibaut Despoulain. MIT License.
 * Source revision: 6addc95a2fce3bf05f4d751823cc054c61a16d68.
 * Changes: ES module, lazy caller-owned context, idempotent playback, smooth
 * gain/rate updates, explicit cleanup; removed legacy XHR/HTMLAudio fallbacks.
 * Full notice: /licenses/HexGL-Audio-LICENSE.txt
 */
export class HexGLAudioBus {
  constructor(context, destination=context.destination) {
    this.context=context;
    this.sounds=new Map();
    this.destination=destination;
  }
  addSound(buffer,id,loop=true,filter=null) {
    if(this.sounds.has(id))this.removeSound(id);
    const gainNode=this.context.createGain();gainNode.gain.value=0;
    if(filter){gainNode.connect(filter);filter.connect(this.destination);}else gainNode.connect(this.destination);
    this.sounds.set(id,{src:buffer,gainNode,bufferNode:null,loop,filter});
  }
  play(id) {
    const item=this.sounds.get(id);
    if(!item||item.bufferNode)return false;
    const sound=this.context.createBufferSource();
    sound.connect(item.gainNode);sound.buffer=item.src;sound.loop=item.loop;
    item.bufferNode=sound;
    sound.onended=()=>{if(item.bufferNode===sound)item.bufferNode=null;sound.disconnect();};
    sound.start(this.context.currentTime);return true;
  }
  stop(id) {
    const item=this.sounds.get(id),source=item?.bufferNode;
    if(!source)return;
    item.bufferNode=null;source.onended=null;source.stop();source.disconnect();
  }
  volume(id,volume,seconds=.15) {
    const gain=this.sounds.get(id)?.gainNode.gain;if(!gain)return;
    const value=Math.min(1,Math.max(0,Number.isFinite(volume)?volume:0));
    gain.setTargetAtTime(value,this.context.currentTime,Math.max(.005,seconds));
  }
  playbackRate(id,rate,seconds=.16) {
    this.sounds.get(id)?.bufferNode?.playbackRate.setTargetAtTime(Math.max(.25,Math.min(6,rate)),this.context.currentTime,Math.max(.005,seconds));
  }
  removeSound(id) {
    const item=this.sounds.get(id);if(!item)return;
    this.stop(id);item.gainNode.disconnect();item.filter?.disconnect();this.sounds.delete(id);
  }
  dispose() {for(const id of [...this.sounds.keys()])this.removeSound(id);}
}
