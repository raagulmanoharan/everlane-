import {cloudBelts,sampleCloudBelt} from './hill-weather.js';
import {particleSprite,snowMaterial} from './render/weather-nodes.js';
import {createRainParticles} from './rain-particles.js';
import {createRainSplashes} from './rain-splashes.js';
import {createStorm} from './storm.js';
import {createLightning} from './lightning.js';
import {createGustFront} from './gust-front.js';
import {createPreRainDust} from './pre-rain-dust.js';
import * as THREE from 'three';
import Alea from 'alea';
import { createClimate,weatherWind,winterBlend,countySnowPotential,WET_CLIMATE } from './climate.js';
import { districtAt } from './county-districts.js';
import { atmosphereUniforms,updateHeightFog,setAtmosphereDaylight,setRainVeil } from './atmosphere.js';

// Project travel onto the light's image plane. Move by whole shadow texels
// there so road, leaf and railing shadows do not crawl with the suspension.
export function createSunStabilizer(){
  const origin=new THREE.Vector3(),along=new THREE.Vector3(),right=new THREE.Vector3(),up=new THREE.Vector3();
  const travel=new THREE.Vector3(),offset=new THREE.Vector3();
  let ready=false;
  return sun=>{
    const target=sun.target.position,{camera,mapSize}=sun.shadow;
    if(!ready||target.distanceToSquared(origin)>10000){origin.copy(target);ready=true;return;}
    along.subVectors(sun.position,target).normalize();
    right.crossVectors(sun.up,along).normalize();up.crossVectors(along,right);
    travel.subVectors(target,origin);
    const x=(camera.right-camera.left)/mapSize.x,y=(camera.top-camera.bottom)/mapSize.y;
    const dx=travel.dot(right),dy=travel.dot(up);
    offset.copy(right).multiplyScalar(Math.round(dx/x)*x-dx).addScaledVector(up,Math.round(dy/y)*y-dy);
    target.add(offset);sun.position.add(offset);origin.copy(target);
  };
}

const DAY_SECONDS = 30 * 60;
const DAYS_PER_SEASON = 7;
export const SOLAR_CLOCK_RATE = 1; // Thirty-minute solar cycle; dusk develops over several minutes.
const SEASONS = ['Overcast', 'Overcast', 'Overcast', 'Winter'];
const clamp = THREE.MathUtils.clamp;
const damp = (current, target, seconds, dt) => current + (target - current) * (1 - Math.exp(-dt / seconds));
function movePrecipitation(positions,velocities,dt,speed,wind,drift){
  for(let i=0;i<velocities.length;i++){
    positions[i*3+1]=(positions[i*3+1]-dt*speed*velocities[i]+25)%25;
    positions[i*3]=(positions[i*3]+dt*wind*drift+18)%36-18;
    positions[i*3+2]=(positions[i*3+2]+dt*wind*1.8+18)%36-18;
  }
}

/** Distance-driven weather fronts, shared atmospheric lighting and local rain. */
export class Environment {
  constructor(scene, seed = 'evergreen', {night = false, fogTown = false, world = null} = {}) {
    this.world=world;this._snowOverride=null;this._snowTarget=0;
    this.scene = scene;this.storm=createStorm(seed);this.lightning=createLightning(scene);this._stormState={flash:0,event:null};
    this.gustFront=createGustFront(seed);this.preRainDust=world?createPreRainDust(scene,world):null;
    this.elapsed = DAY_SECONDS * (night ? 7.92 : fogTown?7.46:7.40);
    this.solarElapsed=this.elapsed;
    this.climate = createClimate(seed);
    this._weather = night ? .59 : .30;
    this._precipitation=0;this._snowBlend=null;this._rainIntensity=0;this._snowIntensity=0;
    this._wetness = WET_CLIMATE.initial;
    this._mist = fogTown?.94:night ? .90 : .78;
    this._townFog=fogTown?1:0;
    this._townColor=new THREE.Color('#66717d');
    this._cloudCover = .96;
    this._warmth = 0;
    this._mood = .86;
    this._wind = .32;
    this._sunStrength = .2;
    this._daylight = 1;
    this._skyBounce = 0;
    // The dust field consumes only these live values synchronously. Keep the
    // public diagnostic/weather snapshot independent and fresh for callers.
    this._dustWeather={wetness:0,gustFront:null,wind:0,daylight:1,snowBlend:0,rainIntensity:0};
    this._anchor = new THREE.Vector3();
    this._day = new THREE.Color('#75929e');
    this._night = new THREE.Color('#34465c');
    this._hemiNight = new THREE.Color('#a4bdd5');
    this._dusk = new THREE.Color('#626b79');
    this._storm = new THREE.Color('#525e70');
    this._sunDay = new THREE.Color('#e8e1cf');
    this._amber = new THREE.Color('#ff924b');
    this._haze = new THREE.Color('#ecc292');
    this._sunDusk = new THREE.Color('#ffad69');
    this._hemiDay = new THREE.Color('#bfccce');
    this._hemiStorm = new THREE.Color('#a8b8bd');
    this.scene.background = new THREE.Color();
    this.scene.fog = new THREE.FogExp2(0x647181, .011);
    this.cloudBelts=cloudBelts(world?.county);
    this.scene.fog.hillCloud=new THREE.Vector4(0,0,0,0);

    this.ambient = new THREE.HemisphereLight(0xbfccce, 0x4f554a, 1);
    this.sun = new THREE.DirectionalLight(0xe8e1cf, 1.1);
    this.sun.position.set(180, 250, 80);
    this.sun.castShadow = false;
    this.stabilizeSun=createSunStabilizer();
    this.scene.add(this.ambient, this.sun, this.sun.target);

    const count = 2400, random = Alea('everwild-rain', seed);
    const positions = new Float32Array(count * 3), velocities = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (random() - .5) * 40;
      positions[i * 3 + 1] = random() * 25;
      positions[i * 3 + 2] = (random() - .5) * 40;
      // Keep the enclosed passenger compartment dry.
      if (Math.hypot(positions[i * 3], positions[i * 3 + 2]) < 3.2) positions[i * 3] += 4.8;
      velocities[i] = .7 + random() * .6;
    }
    this.rainGeometry = new THREE.BufferGeometry();
    this.rainGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
    this.rainGeometry.setDrawRange(0,count);
    // Snow retains its slow CPU field; rain uses a separate static GPU field,
    // so seasonal crossfades never turn fast drops into frozen flakes.
    this.rainMaterial=snowMaterial(this.rainGeometry);
    this.rain=particleSprite(this.rainGeometry,this.rainMaterial);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.velocities = velocities;
    this.scene.add(this.rain);
    this.gpuRain=createRainParticles(seed);
    this.streakGeometry=this.gpuRain.geometry;this.streakMaterial=this.gpuRain.material;
    this.streaks=this.gpuRain.mesh;this.scene.add(this.streaks);
    this.splashes=world?createRainSplashes(world):null;if(this.splashes)this.scene.add(this.splashes.mesh);
    this.update(0, this._anchor);
  }

  get state() {
    const day = this.solarElapsed / DAY_SECONDS;
    const county=!!this.world?.county;
    // Retain legacy sandbox/QA seasonal behaviour outside the authored county.
    // County material consumers receive snowBlend explicitly; this synthetic
    // phase remains only a compatibility label for older palette consumers.
    const seasonPhase = county ? .5 + (this._snowBlend||0)*3 : this.elapsed / DAY_SECONDS / DAYS_PER_SEASON + Math.abs(this._anchor.z - 180) / 4000;
    const seasonalIndex = county?((this._snowBlend||0)>.5?3:0):Math.floor(seasonPhase) % 4;
    const seasonIndex = seasonalIndex === 3 ? 3 : 0;
    return {
      elapsed: this.elapsed, solarElapsed:this.solarElapsed, clockRate:SOLAR_CLOCK_RATE,
      gloomy: true,
      weatherAmount: this._weather,
      wetness: this._wetness,
      cloudCover: this._cloudCover,
      mist: this._mist,
      mood: this._mood,
      warmth: this._warmth,
      wind: clamp(weatherWind(this._wind,this._weather,this.elapsed)+this.gustFront.state.intensity*.38,0,1),
      gustFront:{...this.gustFront.state},preRainDust:this.preRainDust?.state??null,
      sunStrength: this._sunStrength, goldenHour:this._goldenHour,
      hillLight:this.hillLight||0,
      daylight: this._daylight,
      skyBounce:this._skyBounce,
      fogDensity: this.scene.fog.density,
      hillMist:this.hillMist,
      rainIntensity:this._rainIntensity,snowIntensity:this._snowIntensity,snowBlend:this._snowBlend,
      snowTarget:this._snowTarget,seasonSource:county?'county-altitude':'legacy-route',snowOverride:this._snowOverride,
      splashes:this.splashes?.state??null,
      townFog:this._townFog,storm:this._stormState,
      climateTarget: { ...this._climateTarget },
      season: SEASONS[seasonIndex], seasonIndex, seasonPhase,
      day: Math.floor(day) + 1, timeOfDay: day % 1,
      weather: this._precipitation > .01 ? (this._snowBlend > .5 ? 'Snow' : 'Rain')
        : this._mist > .72 ? 'Mist' : 'Overcast',
    };
  }

  setState(state) {
    if (!state || typeof state !== 'object') return;
    if (Number.isFinite(state.elapsed) && state.elapsed >= 0) this.solarElapsed=this.elapsed=state.elapsed;
    if(Number.isFinite(state.solarElapsed)&&state.solarElapsed>=0)this.solarElapsed=state.solarElapsed;
    // An explicit recorded snow value supports honest matched-state audit
    // replay. Passing null returns to native county climate. Normal play never
    // installs this override, and time-of-day changes alone do not create it.
    if(Object.hasOwn(state,'snowBlend'))this._snowOverride=Number.isFinite(state.snowBlend)?clamp(state.snowBlend,0,1):null;
    const properties = { weatherAmount: '_weather', wetness: '_wetness', mist: '_mist', cloudCover: '_cloudCover', mood: '_mood', warmth: '_warmth', wind: '_wind' };
    for (const [key, property] of Object.entries(properties)) if (Number.isFinite(state[key])) this[property] = clamp(state[key], 0, 1);
    this._cloudCover=Math.max(.9,this._cloudCover);this._mist=Math.max(.66,this._mist);this._warmth=0;
    this.gustFront.reset(this._weather>.42);
    // Explicit QA weather values remain exact at dt=0; gradual generation resumes
    // on the next simulation tick rather than silently overwriting the override.
    this._applyFogImmediately=true;
    this.update(0, this._anchor);
    this._applyFogImmediately=false;
  }

  update(dt, position, shelter=0) {
    dt = Number.isFinite(dt) ? clamp(dt, 0, .1) : 0;
    this.elapsed += dt;this.solarElapsed+=dt*SOLAR_CLOCK_RATE;
    updateHeightFog(this.elapsed);
    if (position) this._anchor.copy(position);
    const county=!!this.world?.county;
    const target = this.climate.sample(this._anchor.z, this.elapsed, this._anchor.y,county?this._anchor.x:0);
    if(this.storyClimate){
      const day=this.storyClimate(target);
      if(day!=null)this.solarElapsed=day*DAY_SECONDS;
    }
    const nightWeight=1-clamp((Math.sin(this.solarElapsed/DAY_SECONDS*Math.PI*2-Math.PI/2)+.1)/.45,0,1);
    // Cooler air thickens the seeded valley mist gradually after sunset.
    target.mist=clamp(target.mist+nightWeight*.16,0,1);
    target.mood=clamp(target.mood+nightWeight*.08,0,1);
    this._townFog=damp(this._townFog,clamp(this.townFog??0,0,1),7,dt);
    target.mist=THREE.MathUtils.lerp(target.mist,.97,this._townFog);
    target.cloudCover=THREE.MathUtils.lerp(target.cloudCover,.98,this._townFog);
    target.warmth*=1-this._townFog;
    const remembered=this.recollectionAir;
    if(remembered){
      // Match the overcast that made this particular road memorable. Keep
      // the live precipitation front, temperature and all physics untouched.
      const {weight,cloudCover,mist,warmth}=remembered;
      target.mist=THREE.MathUtils.lerp(target.mist,mist,weight);
      target.cloudCover=THREE.MathUtils.lerp(target.cloudCover,cloudCover,weight);
      target.warmth=THREE.MathUtils.lerp(target.warmth,warmth,weight);
    }
    this._climateTarget = target;
    this._weather = damp(this._weather, target.weatherAmount, 32, dt);
    this._mist = damp(this._mist, target.mist, 48, dt);
    this._cloudCover = damp(this._cloudCover, target.cloudCover, 28, dt);
    this._warmth = damp(this._warmth, target.warmth, 42, dt);
    this._mood = damp(this._mood, target.mood, 38, dt);
    this._wind = damp(this._wind, target.wind, 20, dt);

    const dayFraction = (this.solarElapsed / DAY_SECONDS) % 1;
    const angle = dayFraction * Math.PI * 2 - Math.PI / 2;
    const elevation = Math.sin(angle);
    const daylight = clamp((elevation + .1) / .45, 0, 1);
    const twilight = Math.max(0, 1 - Math.abs(elevation) / .22) * .48;
    this._daylight = daylight;
    setAtmosphereDaylight(daylight);
    this._sunStrength = Math.max(0, elevation) * (1 - this._cloudCover * .85) * (1 - this._weather * .24);

    const sky = this.scene.background;
    sky.copy(this._night).lerp(this._day, daylight).lerp(this._dusk, twilight + this._warmth * daylight * .12);
    sky.lerp(this._storm, this._weather * daylight * .42);
    this.scene.fog.color.copy(sky).lerp(this._storm,daylight*clamp(this._mood*.25+this._weather*.10,0,.35));
    this.scene.fog.color.lerp(this._townColor,this._townFog*daylight*.8);
    const legacyPhase=this.elapsed / DAY_SECONDS / DAYS_PER_SEASON + Math.abs(this._anchor.z - 180) / 4000;
    const nativeSnow=county?this.world.surfaceContext?.()?.climateAt(this._anchor.x,this._anchor.z,this._anchor.y).snowPotential
      ??countySnowPotential(this._anchor.y,this.world.county.districts?.at?.(this._anchor.x,this._anchor.z)??districtAt(this._anchor.x,this._anchor.z)):winterBlend(legacyPhase);
    const snowTarget=this._snowOverride??nativeSnow;this._snowTarget=snowTarget;
    const seasonIndex=county?(snowTarget>.5?3:0):Math.floor(legacyPhase)%4;
    this._snowBlend=this._snowBlend===null||this._applyFogImmediately?snowTarget:damp(this._snowBlend,snowTarget,12,dt);
    const front=this.gustFront.update(dt,{weather:this._weather,target:target.weatherAmount,rain:this._rainIntensity,snow:this._snowBlend,wetness:this._wetness});
    const precipitationTarget=clamp((this._weather-.42)/.5,0,1)*(this._applyFogImmediately?1:front.rainGate);
    this._precipitation=this._applyFogImmediately?precipitationTarget:Math.min(this._precipitation+dt*.05,damp(this._precipitation,precipitationTarget,6,dt));
    this._rainIntensity=this._precipitation*(1-this._snowBlend)*(1-shelter);
    this._snowIntensity=this._precipitation*this._snowBlend*(1-shelter);
    // Rain fills the existing film; quiet fronts only drain back to saturated
    // ground. Explicit dry QA overrides remain available for effect comparisons.
    const wetTarget=clamp(Math.max(WET_CLIMATE.minimum,target.wetness??WET_CLIMATE.minimum,this._rainIntensity*1.25+this._snowIntensity*.28),0,1);
    this._wetness=damp(this._wetness,wetTarget,wetTarget>this._wetness?10:150,dt);
    // Fronts thicken the distance fog smoothly, especially in snowfall. Keep
    // nearby road markings legible while letting the horizon fall away.
    const clearing = daylight*(1-THREE.MathUtils.smoothstep(this._weather,.30,.93))*(1-this._townFog);
    // The low gap opens on both sides of noon. The solar clock moves
    // continuously, and a squall closes the gap without drying the road.
    const low=THREE.MathUtils.smoothstep(elevation,.09,.265)
      *(1-THREE.MathUtils.smoothstep(elevation,.33,.56));
    const golden=this._goldenHour=low*clearing*(1-this._snowBlend*.72);
    setRainVeil(this._rainIntensity*this._rainIntensity);
    this.hillMist=sampleCloudBelt(this.cloudBelts,this._anchor,this.elapsed,this._mist,this._weather,this.scene.fog.hillCloud);
    // Diffuse sky light inside cloud, with the original night palette
    // retained. Keep the fog colour coupled to the natural day cycle.
    this.scene.fog.color.lerp(this._hemiDay,this.hillMist*daylight*.61);
    // Keep a smaller analytic share for mirrors and direct rendering.
    const fogBase = .006 + (this.recollectionMist||0) + this.hillMist*.006 + this._townFog*.002 + this._mist * .0057 + this._weather * .002 + (1-daylight)*.001 + this._snowBlend*this._weather*.001-clearing*.0005;
    // Weather owns density. The old survey clarity override also ran during
    // ordinary destination arrivals, clearing up to 68% of the streaming cover.
    this.scene.fog.density=this._applyFogImmediately?fogBase:damp(this.scene.fog.density,fogBase,5,dt);
    this.ambient.color.copy(this._hemiDay).lerp(this._hemiStorm, this._mood * .6).lerp(this._hemiNight,1-daylight);
    // Broad, cool sky illumination keeps unlit terrain readable at night.
    // Fade it out with daylight; practical lights retain their local contrast.
    // AgX preserves the dark end of the range. Calibrate sky fill against the
    // shared PMREM so their combined diffuse energy does not bleach foliage.
    this.ambient.intensity = (1-daylight)*.36 + daylight*(.17-this._cloudCover*.04-this._weather*.025);
    this.sun.intensity = this._sunStrength * (4.8+clearing*14.5);
    if(remembered)this.sun.intensity*=1+remembered.weight*(.45-remembered.weatherAmount*.54);
    this.sun.color.copy(this._sunDay).lerp(this._sunDusk, clamp(twilight + clearing*.79 + this._warmth * .55, 0, 1));
    this.sun.color.lerp(this._amber,golden*.88);
    this.sun.intensity+=golden*.72;
    // Morning light down the street canyon after rain. Feather over several
    // blocks and keep sky, shadow map and reflected light on the same bearing.
    const district=this.world?.county?.manifest?.crosstown;
    const radius=district?Math.hypot(this._anchor.x+7790,(this._anchor.z+21400)*2):Infinity;
    const light=this.hillLight=(1-THREE.MathUtils.smoothstep(radius,600,1430))*daylight;
    const opening=light*clearing;
    this.scene.fog.color.lerp(this._sunDay,.28*opening).lerp(this._haze,.27*golden);
    // A thick cloud deck turns the sun into a broad source. Preserve the
    // direction of the key and let the open sky light wet, upward-facing
    // surfaces. As in Strada's LightRig, diffuse energy survives a squall.
    // Use weather, not rain particles (which stop under bridges).
    // Let the existing HDR lighting carry light rain. Compensate for
    // extinction only once the direct source is substantially attenuated.
    const denseRain=THREE.MathUtils.smoothstep(this._weather,.50,.80);
    const deck=denseRain*THREE.MathUtils.smoothstep(this._weather,.28,.84)*this._cloudCover;
    this._skyBounce=deck*daylight*(1-.72*this._snowBlend)*(1-.62*light)*(1-.52*this._townFog);
    this.ambient.intensity+=light*.29+this._rainIntensity*.18*daylight+.74*this._skyBounce;
    this.scene.fog.color.multiplyScalar(1+.32*this._skyBounce);
    // Keep a weak directional component where the low sun is visible
    // through the overcast. Do not multiply the direct sun in clear air.
    this.sun.intensity*=(1+.53*opening)*(1-(.89-.31*this._skyBounce)*this._rainIntensity);
    const east=Math.cos(angle);
    this.sun.position.set(this._anchor.x+east*(151+172*light),this._anchor.y+elevation*(86+40*light),this._anchor.z-295+221*light);
    atmosphereUniforms.sunDirection.value.subVectors(this.sun.position,this._anchor).normalize();
    this.sun.target.position.copy(this._anchor);
    if(this.sun.castShadow){
      this.stabilizeSun(this.sun);
      // Establish the native depth binding even on a night launch. Once
      // the sun is down there is no directional contribution to redraw.
      // Keep the light and its pipelines resident for the first dawn frame.
      const shadow=this.sun.shadow;
      shadow.autoUpdate=!shadow.map||this.sun.intensity>0;
    }
    this.sun.target.updateMatrixWorld();

    this._stormState=this.storm.update(dt,{elapsed:this.elapsed,weatherAmount:this._weather,rainIntensity:this._rainIntensity,cloudCover:this._cloudCover,seasonIndex},this._anchor);
    this.lightning.update(this._stormState,this._anchor);
    const flash=this._stormState.flash;this.ambient.intensity+=flash*.28;
    this.scene.fog.color.lerp(this._hemiNight,flash*.16);

    this.rain.position.set(this._anchor.x, this._anchor.y - 4, this._anchor.z);
    this.rain.visible = this._snowIntensity>.0001;

    // Fade the existing particle fields, rather than suddenly inserting half
    // the flakes or changing the draw count when winter begins.
    this.rainMaterial.opacity=.82*this._snowIntensity;
    this.rainMaterial.size=.16;
    const wind=clamp(weatherWind(this._wind,this._weather,this.elapsed)+front.intensity*.38,0,1);
    const attr = this.rainGeometry.attributes.position;
    if (this.rain.visible && dt > 0) {
      movePrecipitation(attr.array,this.velocities,dt,3,wind,2.5);
      attr.needsUpdate = true;
    }
    this.gpuRain.update(this.elapsed,this._anchor,wind,this._rainIntensity,Math.min(1,daylight+flash));
    this.splashes?.update(this.elapsed,this._anchor,this._rainIntensity);
    if(this.preRainDust){
      const dust=this._dustWeather;
      dust.gustFront=front;dust.wetness=this._wetness;dust.wind=wind;dust.daylight=this._daylight;
      dust.snowBlend=this._snowBlend;dust.rainIntensity=this._rainIntensity;
      this.preRainDust.update(this.elapsed,this._anchor,dust);
    }
  }

  dispose() {
    this.lightning.dispose();
    this.preRainDust?.dispose();
    this.scene.remove(this.ambient, this.sun, this.sun.target, this.rain, this.streaks);
    this.rain.geometry.dispose();this.rainGeometry.dispose();
    this.rainMaterial.dispose();
    this.gpuRain.dispose();
    if(this.splashes){this.scene.remove(this.splashes.mesh);this.splashes.dispose();}
  }
}
