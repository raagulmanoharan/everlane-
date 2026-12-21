// Continuous CPU regression, The Narrows or --headland. Use the story host, Jolt
// pedals and steering, real GLBs, cabin and mirror frusta. No WebGPU renderer,
// streamed vegetation, image decoding or audio device is needed for this test.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setImmediate as yieldLoop} from 'node:timers/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {driveStartPose} from '../src/drive-starts.js';
import {createPhysics} from '../src/physics.js';
import {roadSedanConfig, HANDLING} from '../src/vehicle-handling.js';
import {createVehiclePose} from '../src/vehicle-pose.js';
import {fitVehicleMirrors, positionVehicleModel} from '../src/vehicle-fit.js';
import {createDriver} from '../src/driver.js';
import {boardingControls,createBoardingCamera} from '../src/narrative/boarding-shot.js';
import {createDrivingCameras, COCKPIT_VIEW} from '../src/cameras.js';
import {createCabinMirrors} from '../src/mirrors.js';
import {createNarrative} from '../src/narrative/index.js';
import {createPlaces, safeDoorPath} from '../src/narrative/places.js';
import {photographerPreview} from '../src/narrative/modes.js';
import {roadStation} from '../src/narrative/turnouts.js';
import {readNarrativeState} from '../src/narrative/director.js';

const county = readAtlas(), headland = process.argv.includes('--headland');
const world = Object.assign(Object.create(World.prototype), {
  county, size: 64, seed: county.manifest.seedNumber, route: createCountyRoute(county), mobile: headland
});
const scene = new T.Scene(), camera = new T.PerspectiveCamera(COCKPIT_VIEW.fov, 16/9, .095, 48000);
camera.coordinateSystem = T.WebGPUCoordinateSystem;
const flags = {narrative: true, intro: false, ending: false, memory: true, passenger: true, variants: true, radio: true};
const places = createPlaces({world, camera, flags});
const bay = places.site(headland ? 'headland-691' : 'narrows'), road = county.roads.get(bay.road);
const direction = bay.direction;
const stopS = roadStation(county, bay.road, bay.index).s;
const meta = JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json'));
const tune = roadSedanConfig(meta.vehicleConfig);
const wheelbase = Math.abs(tune.wheels[0].z - tune.wheels[2].z);
const dt = 1/60;
const {clamp, smoothstep, lerp} = T.MathUtils;

// The surveyed left lane eases out at the lay-by. This is just the test
// driver's aiming line. Only the initial spawn will write to the chassis.
function offset(s) {
  const lane = Math.min(1.8, road.width/4);
  if (drivePast) return lane;
  if (headland) return lerp(road.width * .5 + .46, lane, smoothstep(Math.abs(s - stopS), 0, 40));
  return road.width * .5 + .46 - 2.16 * smoothstep(Math.abs(s - stopS), 0, 40);
}
function station(i) {
  const s = county.points[(road.start + i) * 8 + 3];
  return roadStation(county, bay.road, i, direction, offset(s));
}
const drivePast = process.argv.includes('--pass');
const preview = !headland && (drivePast || process.argv.includes('--preview')) ? photographerPreview(county,places) : null;
const spawn = headland ? driveStartPose(county, {id:'elsewhere', road:bay.road, index:776}, direction) : preview?.pose;
const first = spawn ? {...spawn, s:station(spawn.index).s} : station(bay.index - 98);
const physics = await createPhysics(world, first.x, first.z, tune, {deferRecovery:true});
physics.body.setRotation({x:0, y:Math.sin(first.yaw/2), z:0, w:Math.cos(first.yaw/2)}, true);
const hold = new Set(['handbrake']);
for (let i = 0; i < 120; i++) physics.step(dt, hold);
physics.collisionStreaming.emergencyBuilds = 0;
physics.audioState();
const pose = createVehiclePose(physics);

// Let the same dynamic passenger adapter and GLTFLoader run as in the game.
// Replace only the URL of the one local file and browser-only host services.
globalThis.self = globalThis;
globalThis.window = new EventTarget();
globalThis.document = {hidden:false};
globalThis.ProgressEvent ??= class extends Event {
  constructor(type, values) { super(type); Object.assign(this, values); }
};
globalThis.createImageBitmap = async () => ({width:1, height:1, close() {}});
async function glb(name) {
  const b = readFileSync('public/assets/' + name + '.glb');
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
}
const {scene:cabin} = await glb('uploaded-car');
const car = new T.Group();
scene.add(cabin, car);
fitVehicleMirrors(meta);
const driver = await createDriver({cabin, camera, steering:meta.steering, asset:await glb('anonymous-driver/model')});
const cameras = createDrivingCameras(camera, world, {driverEye:driver.eye});
const mirrors = createCabinMirrors({
  surfaces:meta.surfaces, cabin, scene, camera,
  renderer:{coordinateSystem:camera.coordinateSystem, autoClear:true, autoClearColor:true,
    autoClearDepth:true, autoClearStencil:true, getRenderTarget(){}, setRenderTarget(){}, render(){}},
  surface(def, geometry, material, depth) {
    const mesh = new T.Mesh(geometry, material), mount = new T.Group();
    const point = a => new T.Vector3().fromArray(a);
    mount.position.fromArray(def.center).addScaledVector(point(def.normal), depth);
    mount.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(point(def.u), point(def.v), point(def.normal)));
    mount.add(mesh);
    cabin.add(mount);
    return {mesh};
  }
});
const path = headland ? '/assets/phone/people/photographer.glb' : '/assets/narrative/people/photographer.glb';
const blob = URL.createObjectURL(new Blob([readFileSync('public' + path)], {type:'model/gltf-binary'}));
let requested = 0;
T.DefaultLoadingManager.setURLModifier(url => {
  if (url === path) { requested++; return blob; }
  assert.ok(url.startsWith('blob:'), 'unexpected asset ' + url);
  return url;
});

let time = 0, atReply = Infinity, atExit = Infinity, hiddenSince = null, speaking = null;
const lines = [], sounds = [], phases = [];
const sound = {
  say(line) {
    assert.equal(speaking, null, 'overlapping voice cues');
    speaking = line.id;
    lines.push({id:line.id, at:time, speed:-physics.speed()});
    if (line.id === 'B11') atReply = time;
  },
  fx(id) { sounds.push({id, at:time}); },
  cancel(){ speaking = null; }, update(){}, setSignal(){}, mix(){}, dispose(){}
};
const weather = {weather:'rain', rainIntensity:.65, wetness:.8, daylight:.58, mist:.55};
const store = new Map();
const storage = {getItem:k => store.get(k), setItem:(k,v) => store.set(k,v)};
const story = await createNarrative({flags, places, physics, cockpit:{cabin, mirrors}, camera,
  world, scene, car, sound, storage, qa:true, previewSite:preview?.site});
// Only the legacy Narrows test advances eligibility. Headland Approach
// starts on the normal opening road with a fresh drive and the phone GLB.
if (!preview && !headland) story.qa.advance(360);

let stopped = false, leaving = false, atBrake = null, atStop = null, atCreep = null, maxError = 0;
const keys = new Set();
const shots=new Set();
let cuts=0,returns=0;
const setMode=mode=>cameras.setMode(mode,{immediate:true});
const pickup=createBoardingCamera({camera,begin(){cuts++;return cameras.mode;},cut:setMode,
  restore(mode){returns++;setMode(mode);}});
const impatient=new Set(['gas','left','horn']);
function input(p, q, speed, location) {
  const remaining = direction * (stopS - location.s);
  if (!drivePast && !leaving && remaining <= 1.25) {
    stopped = true;
    atBrake ??= time;
    return {gas:0, brake:1, reverse:0, handbrake:1, steering:0};
  }
  // As in tools/world/drive-vehicle.mjs use a pure pursuit steering input.
  const look = 5.5 + speed * .4;
  const aim = location.s + direction * look;
  let i = location.index - road.start + (direction > 0 ? 1 : 0);
  while ((station(i).s - aim)*direction < 0) i += direction;
  const a = station(i-direction), b = station(i), f = (aim-a.s)/(b.s-a.s);
  const actual = Math.atan2(2*(q.w*q.y + q.x*q.z), 1-2*(q.y*q.y + q.x*q.x));
  const target = Math.atan2(p.x-lerp(a.x,b.x,f), p.z-lerp(a.z,b.z,f));
  const max = Math.min(HANDLING.maxSteer, Math.atan(wheelbase * 8.6 / Math.max(1,speed*speed)));
  const demand = leaving || drivePast ? 9.5 : Math.min(10, Math.sqrt(Math.max(0, remaining-1) * 2.2) + .45);
  return {
    steering:clamp(-Math.atan(2*wheelbase*Math.sin(target-actual)/look)/max, -1, 1),
    gas:clamp((demand-speed)*.8+.15, 0, 1),
    brake:clamp((speed-demand-.2)*.4, 0, 1),
    reverse:0, handbrake:0
  };
}

let stationNow = first.s, maxLoad = 0, lastStage = null, loadedActor = null;
let moving = 0, hintAt = null;
const body = cabin.getObjectByName('Vehicle_Body'), glass = cabin.getObjectByName('Weather_Glass');
const bodyIndex = body.geometry.index, glassIndex = glass.geometry.index;
const start = performance.now();
try {
  for (let tick = 0; tick < 210 / dt; tick++) {
    time = tick * dt;
    const p = physics.body.translation();
    const location = county.nearest(p.x, p.z, {radius:12});
    assert.equal(location?.edge, bay.road);
    stationNow = location.s;
    maxError = Math.max(maxError, Math.abs(location.lateral * direction - offset(stationNow)));
    assert.ok(maxError < 1, 'missed lane or turnout by ' + maxError);
    const axes = input(p, physics.body.rotation(), Math.abs(physics.speed()), location);
    // An impatient throttle during the window question must never move
    // the parked car. After the buckle, pass analog inputs through unchanged.
    const controls=boardingControls(story.pickup,story.pickup?impatient:axes);
    if(story.pickup){
      assert.deepEqual([...controls],['brake','handbrake']);
      assert.ok(Math.abs(physics.speed())<.13);
    }else assert.equal(controls,axes);
    pose.step(dt, controls);
    assert.ok(!physics.recovery.pending && !physics.recovery.count && !physics.damage.wrecked);
    const {position, rotation, wheels} = pose.sample(1);
    assert.ok(wheels.some(w => w.contact), 'vehicle airborne');
    const speed = -physics.speed();
    const impacts = physics.audioState().impacts;
    assert.equal(impacts.length, 0, 'collision on drive at station ' + stationNow);
    car.quaternion.copy(rotation);
    positionVehicleModel(car.position, position, rotation, meta.bodyToModelY);
    cabin.position.copy(car.position);
    cabin.quaternion.copy(car.quaternion);
    if (Math.abs(speed) < 3/3.6 && Math.hypot(car.position.x-bay.x, car.position.z-bay.z) < 7.7)
      atCreep ??= time;
    else atCreep = null;
    if (stopped && !leaving && Math.abs(speed) < .13) atStop ??= time;
    // Look over during boarding and after the reply. Once the passenger has
    // been watched beyond the exit delay, let the eye settle on the road.
    const watching = (stopped && !leaving) || time >= atReply;
    const yaw = watching ? 1.5 * (1 - smoothstep(time - atReply, 13, 13.5)) : 0;
    const gaze=pickup.update(story.pickup);
    cameras.update(dt, car, car.position, gaze?.yaw??yaw, gaze?.pitch??COCKPIT_VIEW.pitch, -speed,
      wheels[0].steering, physics.body.linvel(), physics.drivetrain.handling);
    pickup.frame(car);
    if(pickup.shot)shots.add(pickup.shot);
    const eye = camera.position.clone();
    keys.clear();
    for (const k of ['gas', 'brake', 'handbrake']) if (story.pickup?controls.has(k):axes[k] > 0) keys.add(k);
    const update = delta => story.update(delta, car.position, speed, weather, cameras.mode, keys,
      true, cameras.transitioning, true, impacts.length > 0, keys.size > 0);
    update(dt);
    if (headland) {
      if (speed > .9) moving += dt;
      if (moving < 30) assert.equal(requested, 0, 'no passenger transfer at startup');
      if (tick % 30 === 0) await yieldLoop();
      if (story.roadsideHint) {
        hintAt ??= moving;
        assert.deepEqual(story.roadsideHint, {x:bay.x, z:bay.z});
      }
    }
    if (story.qa.context().rider.phase === 'loading') {
      const deadline = performance.now() + 10000;
      do {
        assert.ok(performance.now() < deadline, 'local photographer GLB failed to load');
        await yieldLoop();
        update(0);
      } while (story.qa.context().rider.phase === 'loading');
    }
    assert.ok(camera.position.equals(eye), 'the host changed the driving eye');
    driver.update(wheels[0].steering * 5.5, dt, physics.drivetrain.handling);
    mirrors.update(cameras.mode);
    const rider = story.qa.context().rider;
    if (rider.phase !== lastStage) {
      lastStage = rider.phase;
      phases.push({phase:lastStage, time:+time.toFixed(2), remaining:+(direction * (stopS - stationNow)).toFixed(2)});
      if (process.env.TRIP_TRACE) console.log(phases.at(-1));
    }
    if (drivePast) {
      assert.ok(['waiting','missed','idle'].includes(rider.phase));
      if (direction * (stationNow - stopS) > 90) break;
      continue;
    }
    assert.notEqual(rider.phase, 'missed', rider.error || 'driver missed the offer');
    if (rider.phase === 'waiting') {
      assert.equal(rider.id, 'photographer');
      loadedActor ??= scene.getObjectByName('Passenger · photographer');
      assert.ok(loadedActor);
      if (atStop != null && time - atStop > 6) {
        const {x,y,z,w} = car.quaternion;
        const heading = Math.atan2(2*(x*z+w*y),1-2*(x*x+y*y));
        assert.fail('blocked window approach ' + JSON.stringify({speed, location, position:car.position,
          heading, clear:safeDoorPath(world,{...car.position,heading},bay), stopped:rider.stopped}));
      }
    }
    if (rider.phase === 'approach')
      assert.ok(atCreep !== null && time - atCreep >= 2 - dt - 1e-5 && Math.abs(speed) < .13);
    if (rider.phase === 'riding') {
      maxLoad = Math.max(maxLoad, rider.load);
      assert.ok(cabin.getObjectByName('Nearside lap and shoulder belt')?.visible);
      assert.ok(loadedActor.getObjectByName('Reflex').visible && loadedActor.getObjectByName('Case').visible);
      if (rider.age > 4) leaving = true;
      if (rider.unseen > 0) hiddenSince ??= time;
      else hiddenSince = null;
    }
    if (time >= atReply + 8 && time <= atReply + 13)
      assert.equal(rider.phase, 'riding', 'visible sitter disappeared');
    if (rider.phase === 'departed') {
      assert.equal(rider.exitStyle, 'unseen');
      assert.ok(time >= atReply + 15 && speed > 5);
      assert.ok(hiddenSince !== null && time - hiddenSince >= 2.15 - dt - 1e-5);
      assert.equal(yaw, 0);
      assert.equal(loadedActor.parent, null);
      assert.equal(cabin.getObjectByName('Nearside lap and shoulder belt'), undefined);
      assert.ok(cabin.getObjectByName('Warm breath on nearside glass').visible);
      atExit = time;
    }
    if (time >= atExit + 3) break;
  }
  if (headland) {
    assert.ok(hintAt >= 45 - 1e-6 && hintAt < 45.1, 'first nudge at ' + hintAt);
    assert.equal(story.roadsideHint, null);
    assert.equal(requested, 1);
    console.log('Headland phone model', {bay:bay.id, hintAt, requested});
  }
  if (drivePast) {
    const state = story.qa.inspect();
    assert.equal(cuts,0);assert.equal(returns,0);
    assert.ok(direction * (stationNow - stopS) > 90 && phases[headland ? 1 : 0].phase==='waiting');
    assert.equal(state.offers.photographer,1);
    assert.ok(!state.ride && !state.rides.photographer && !state.offer);
    assert.ok(state.offerAt >= 480 && state.offerAt <= 1200);
    assert.equal(lines.length,0);
    assert.equal(sounds.length,0);
    console.log('PASS: passed at lane speed, no boarding or speech', {phases,offerAt:state.offerAt});
  } else {
    assert.ok(Number.isFinite(atExit), JSON.stringify({phases, lines, atStop, atBrake, state:story.qa.inspect()}));
    const expected = ['waiting','approach','asking','entry','riding','departed','idle'];
    if (!preview) expected.unshift('idle');
    assert.deepEqual(phases.map(p => p.phase), expected);
    const waiting = phases.find(p => p.phase==='waiting'), approach = phases.find(p => p.phase==='approach');
    assert.ok(waiting.remaining > 118 && Math.abs(approach.remaining) < 2);
    assert.ok(stopped && leaving && atBrake < atStop && atStop < approach.time);
    assert.deepEqual(lines.map(l => l.id), ['B03','B05','B07','B08a','B08b','B09a','B09b','B10','B11']);
    assert.ok(lines[2].at - lines[1].at > 22 && lines[2].at - lines[1].at < 45);
    assert.ok(lines.slice(2).every(l => l.speed > 3));
    assert.deepEqual(sounds.map(s => s.id).filter(k => ['hinge','door','seat','buckle','shutter'].includes(k)),
      ['hinge','seat','door','buckle','shutter']);
    assert.equal(sounds.find(s => s.id === 'shutter').at, atExit);
    assert.equal(requested, 1);
    assert.equal(cuts,1);assert.equal(returns,1);
    assert.deepEqual([...shots],['verge','window','door','seat']);
    assert.equal(maxLoad, 71);
    assert.equal(body.geometry.index, bodyIndex);
    assert.equal(glass.geometry.index, glassIndex);
    assert.equal(physics.collisionStreaming.emergencyBuilds, 0);
    assert.ok(mirrors.state.every(m => m.updates));
    assert.ok(physics.wheelState().wheels.every(w => w.contact));
    const saved = readNarrativeState(storage, true);
    assert.ok(saved.rides.photographer && saved.variants.turnout === bay.id && saved.evidence.inconsistent);
    assert.equal(saved.ride, null);
    console.log('PASS: continuous Jolt trip', {
      metres:+(direction * (stationNow - first.s)).toFixed(1), seconds:+time.toFixed(2),
      maxTrackingError:+maxError.toFixed(3), recoveries:physics.recovery.count,
      emergencyBuilds:physics.collisionStreaming.emergencyBuilds, phases,
      cues:lines.map(l => l.id), shutterAt:+atExit.toFixed(2), hiddenSeconds:+(atExit - hiddenSince + dt).toFixed(2),
      mirrors:mirrors.state.map(m => [m.name, m.updates]),
      wallSecondsExcludingLoad:+((performance.now() - start) / 1000).toFixed(2)
    });
  }
} finally {
  window.dispatchEvent(new Event('pagehide'));
  T.DefaultLoadingManager.setURLModifier(undefined);
  URL.revokeObjectURL(blob);
  physics.dispose();
}
