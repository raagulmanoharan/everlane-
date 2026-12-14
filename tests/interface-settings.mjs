import assert from "node:assert/strict";
import { readUISettings, handleHorizontalNavigation, createFrameRateMeter } from "../src/game-ui.js";
import { createDrivingAudio } from "../src/drive-audio.js";
import { createWorldRadio } from "../src/world-radio.js";
import { INITIAL_STATIONS } from "../src/radio-directory.js";

const strip={scrollLeft:0,clientWidth:300};let prevented=0;
const wheel={deltaX:48,deltaY:0,deltaMode:0,ctrlKey:false,target:{closest:()=>strip},preventDefault(){prevented++;}};
handleHorizontalNavigation(wheel);assert.equal(strip.scrollLeft,48);assert.equal(prevented,1,'photo strip must scroll while browser navigation is prevented');
handleHorizontalNavigation({...wheel,deltaX:2,deltaMode:1});assert.equal(strip.scrollLeft,80);
handleHorizontalNavigation({...wheel,ctrlKey:true});assert.equal(strip.scrollLeft,80,'pinch gestures must not scroll the archive');

const stored = readUISettings({
  getItem: () =>
    JSON.stringify({
      sensitivity: 8,
      sound: -1,
      radio: 900,
      hints: "unknown",
      minimal: true,
    }),
});
assert.equal(stored.sensitivity, 1.5);
assert.equal(stored.sound, 0);
assert.equal(stored.radio, 100);
assert.equal("hints" in stored,false);
assert(stored.minimal);
assert.equal(stored.fps,false,'the optional counter is off for existing saves');
assert.equal(readUISettings({getItem:()=>'{"fps":true}'}).fps,true);
assert.equal(readUISettings({getItem:()=>'{"fps":"true"}'}).fps,false);
const meter=createFrameRateMeter();
for(let i=0;i<61;i++)meter.update(1000/60);
assert.equal(meter.update(0),60);
meter.reset();for(let i=0;i<40;i++)meter.update(25);
assert.equal(meter.update(NaN),40);
meter.reset();meter.update(400);for(let i=0;i<6;i++)meter.update(100);
assert.equal(meter.update(-1),7,'hitches count against the actual frame rate');
assert.equal(meter.peakMs,400);
assert.equal(meter.stalls,7);
meter.reset();
assert.equal(meter.peakMs,0);
assert.equal(meter.stalls,0);
for(let i=0;i<20;i++)meter.update(50);
assert.equal(meter.stalls,0,'only intervals above 50 ms count as stalls');
assert.equal(meter.peakMs,50);
meter.reset();assert.equal(meter.update(0),null,'paused/invalid time cannot retain a stale result');
assert.equal(
  readUISettings({
    getItem() {
      throw Error("Storage unavailable");
    },
  }).sensitivity,
  1,
);
assert.equal(readUISettings({ getItem: () => "{broken" }).sound, 70);

let initialized = 0;
const driving = createDrivingAudio({
  contextFactory: () => {
    initialized++;
    return null;
  },
});
driving.setVolume(0);
assert.equal(driving.state.volume, 0);
assert.equal(
  initialized,
  0,
  "changing settings must not create audio before a driving gesture",
);
driving.setVolume(2);
assert.equal(driving.state.volume, 1);
driving.dispose();

class Media extends EventTarget {
  volume = 0;
  src = "";
  play() {
    return Promise.resolve();
  }
  pause() {}
  load() {}
  removeAttribute() {
    this.src = "";
  }
  getAttribute() {
    return this.src;
  }
}
let now = 0;
const media = [],
  receiverLevels = [];
const radio = createWorldRadio({
  autoTick: false,
  storage: null,
  stations: INITIAL_STATIONS.slice(0, 2),
  clock: () => now,
  random: () => 0.3,
  mediaFactory: () => {
    const node = new Media();
    media.push(node);
    return node;
  },
  contextFactory: () => ({
    resume: async () => {},
    suspend: async () => {},
    close: async () => {},
  }),
  receiverFactory: () => ({
    setVolume: (value) => receiverLevels.push(value),
    scan() {},
    lock() {},
    stop() {},
    dispose() {},
    status: "ready",
  }),
  directory: async () => ({
    stations: INITIAL_STATIONS.slice(0, 2),
    source: "test",
  }),
});
radio.setVolume(0.5);
radio.power();
assert.equal(
  receiverLevels.at(-1),
  0.5,
  "volume chosen before playback must also control tuning static",
);
media[0].dispatchEvent(new Event("playing"));
now = 10;
radio.update();
assert.equal(media[0].volume, 0.12);
radio.setVolume(0);
assert.equal(media[0].volume, 0);
assert.equal(receiverLevels.at(-1), 0);
now = 11;
radio.update();
assert.equal(media[0].volume, 0, "the playback loop must not override mute");
radio.setVolume(1);
radio.update();
radio.tune(1);
radio.setVolume(0);
now += 0.05;
radio.update();
assert(
  media.every((node) => node.volume === 0),
  "mute must include the outgoing station crossfade",
);
radio.dispose();
console.log(
  "Interface settings passed: bounded persistence, lazy driving audio, station volume, receiver mute and station crossfades.",
);
