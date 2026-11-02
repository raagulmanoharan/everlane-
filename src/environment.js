import {createStorm} from './storm.js';
import {createLightning} from './lightning.js';
import * as THREE from 'three';
import Alea from 'alea';
import { createClimate,weatherWind,winterBlend } from './climate.js';
import { updateHeightFog } from './atmosphere.js';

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
  constructor(scene, seed = 'evergreen', {night = false, fogTown = false} = {}) {
    this.scene = scene;this.storm=createStorm(seed);this.lightning=createLightning(scene);this._stormState={flash:0,event:null};
    this.elapsed = DAY_SECONDS * (night ? 7.92 : fogTown?7.46:7.40);
    this.solarElapsed=this.elapsed;
    this.climate = createClimate(seed);
    this._weather = night ? .59 : .30;
    this._precipitation=0;this._snowBlend=null;this._rainIntensity=0;this._snowIntensity=0;
    this._wetness = night ? .82 : .55;
    this._mist = fogTown?.94:night ? .90 : .78;
    this._townFog=fogTown?1:0;
    this._townColor=new THREE.Color('#66717d');
    this._cloudCover = .96;
    this._warmth = 0;
    this._mood = .86;
    this._wind = .32;
    this._sunStrength = .2;
    this._daylight = 1;
    this._anchor = new THREE.Vector3();
    this._day = new THREE.Color('#6b7785');
    this._night = new THREE.Color('#34465c');
    this._hemiNight = new THREE.Color('#a4bdd5');
    this._dusk = new THREE.Color('#626b79');
    this._storm = new THREE.Color('#525e70');
    this._sunDay = new THREE.Color('#e8e1cf');
    this._sunDusk = new THREE.Color('#e3bd94');
    this._hemiDay = new THREE.Color('#bfccce');
    this._hemiStorm = new THREE.Color('#a8b8bd');
    this.scene.background = new THREE.Color();
    this.scene.fog = new THREE.FogExp2(0x647181, .011);

    this.ambient = new THREE.HemisphereLight(0xbfccce, 0x4f554a, 1);
    this.sun = new THREE.DirectionalLight(0xe8e1cf, 1.1);
    this.sun.position.set(180, 250, 80);
    this.sun.castShadow = false;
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
    // Separate, fixed-size motion buffers let rain and snow overlap without
    // turning fast drops into frozen flakes at a seasonal boundary.
    this.rainPositions=positions.slice();
    this.rainMaterial = new THREE.PointsMaterial({ color: 0xc9dbe2, size: .12, transparent: true, opacity: 0, depthWrite: false });
    // Soft circular snowflakes avoid square point sprites at phone resolution.
    this.rainMaterial.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_particle_fragment>',`#include <map_particle_fragment>
      float flakeRadius=length(gl_PointCoord-vec2(.5));diffuseColor.a*=1.-smoothstep(.15,.50,flakeRadius);`);};
    this.rainMaterial.customProgramCacheKey=()=> 'everwild-soft-snow-v1';
    this.rain = new THREE.Points(this.rainGeometry, this.rainMaterial);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.velocities = velocities;
    this.scene.add(this.rain);
    // Fine streaks remain in world space around the moving car; snow keeps
    // the soft point particles. One dynamic geometry batches every drop.
    this.streakGeometry=new THREE.BufferGeometry();
    this.streakGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*6),3).setUsage(THREE.DynamicDrawUsage));
    this.streakGeometry.setDrawRange(0,count*2);
    const shades=new Float32Array(count*6);for(let i=0;i<count;i++){const shade=.45+random()*.5;shades.set([shade,shade,shade,shade*.55,shade*.55,shade*.55],i*6);}
    this.streakGeometry.setAttribute('color',new THREE.BufferAttribute(shades,3));
    this.streakMaterial=new THREE.LineBasicMaterial({color:0xc2d3d6,vertexColors:true,transparent:true,opacity:0,depthWrite:false});
    this.streaks=new THREE.LineSegments(this.streakGeometry,this.streakMaterial);this.streaks.frustumCulled=false;this.streaks.visible=false;this.scene.add(this.streaks);
    this.update(0, this._anchor);
  }

  get state() {
    const day = this.solarElapsed / DAY_SECONDS;
    const seasonPhase = this.elapsed / DAY_SECONDS / DAYS_PER_SEASON + Math.abs(this._anchor.z - 180) / 4000;
    const seasonalIndex = Math.floor(seasonPhase) % 4;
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
      wind: weatherWind(this._wind,this._weather,this.elapsed),
      sunStrength: this._sunStrength,
      daylight: this._daylight,
      fogDensity: this.scene.fog.density,
      rainIntensity:this._rainIntensity,snowIntensity:this._snowIntensity,snowBlend:this._snowBlend,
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
    const properties = { weatherAmount: '_weather', wetness: '_wetness', mist: '_mist', cloudCover: '_cloudCover', mood: '_mood', warmth: '_warmth', wind: '_wind' };
    for (const [key, property] of Object.entries(properties)) if (Number.isFinite(state[key])) this[property] = clamp(state[key], 0, 1);
    this._cloudCover=Math.max(.9,this._cloudCover);this._mist=Math.max(.66,this._mist);this._warmth=0;
    // Explicit QA weather values remain exact at dt=0; gradual generation resumes
    // on the next simulation tick rather than silently overwriting the override.
    this._applyFogImmediately=true;
    this.update(0, this._anchor);
    this._applyFogImmediately=false;
  }

  update(dt, position) {
    dt = Number.isFinite(dt) ? clamp(dt, 0, .1) : 0;
    this.elapsed += dt;this.solarElapsed+=dt*SOLAR_CLOCK_RATE;
    updateHeightFog(this.elapsed);
    if (position) this._anchor.copy(position);
    const target = this.climate.sample(this._anchor.z, this.elapsed, this._anchor.y);
    const nightWeight=1-clamp((Math.sin(this.solarElapsed/DAY_SECONDS*Math.PI*2-Math.PI/2)+.1)/.45,0,1);
    // Cooler air thickens the seeded valley mist gradually after sunset.
    target.mist=clamp(target.mist+nightWeight*.16,0,1);
    target.mood=clamp(target.mood+nightWeight*.08,0,1);
    this._townFog=damp(this._townFog,clamp(this.townFog??0,0,1),7,dt);
    target.mist=THREE.MathUtils.lerp(target.mist,.97,this._townFog);
    target.cloudCover=THREE.MathUtils.lerp(target.cloudCover,.98,this._townFog);
    target.warmth*=1-this._townFog;
    this._climateTarget = target;
    this._weather = damp(this._weather, target.weatherAmount, 32, dt);
    this._mist = damp(this._mist, target.mist, 48, dt);
    this._cloudCover = damp(this._cloudCover, target.cloudCover, 28, dt);
    this._warmth = damp(this._warmth, target.warmth, 42, dt);
    this._mood = damp(this._mood, target.mood, 38, dt);
    this._wind = damp(this._wind, target.wind, 20, dt);
    const wetTarget = clamp((this._weather - .30) / .55, 0, 1);
    this._wetness = damp(this._wetness, wetTarget, wetTarget > this._wetness ? 10 : 150, dt);

    const dayFraction = (this.solarElapsed / DAY_SECONDS) % 1;
    const angle = dayFraction * Math.PI * 2 - Math.PI / 2;
    const elevation = Math.sin(angle);
    const daylight = clamp((elevation + .1) / .45, 0, 1);
    const twilight = Math.max(0, 1 - Math.abs(elevation) / .22) * .48;
    this._daylight = daylight;
    this._sunStrength = Math.max(0, elevation) * (1 - this._cloudCover * .76) * (1 - this._weather * .24);

    const sky = this.scene.background;
    sky.copy(this._night).lerp(this._day, daylight).lerp(this._dusk, twilight + this._warmth * daylight * .12);
    sky.lerp(this._storm, this._weather * daylight * .42);
    this.scene.fog.color.copy(sky).lerp(this._storm,daylight*clamp(this._mood*.25+this._weather*.10,0,.35));
    this.scene.fog.color.lerp(this._townColor,this._townFog*daylight*.8);
    const seasonIndex = Math.floor(this.elapsed / DAY_SECONDS / DAYS_PER_SEASON + Math.abs(this._anchor.z - 180) / 4000) % 4;
    const snowTarget=winterBlend(this.elapsed / DAY_SECONDS / DAYS_PER_SEASON + Math.abs(this._anchor.z - 180) / 4000);
    const precipitationTarget=clamp((this._weather-.42)/.5,0,1);
    this._snowBlend=this._snowBlend===null||this._applyFogImmediately?snowTarget:damp(this._snowBlend,snowTarget,12,dt);
    this._precipitation=this._applyFogImmediately?precipitationTarget:damp(this._precipitation,precipitationTarget,6,dt);
    this._rainIntensity=this._precipitation*(1-this._snowBlend);
    this._snowIntensity=this._precipitation*this._snowBlend;
    // Fronts thicken the distance fog smoothly, especially in snowfall. Keep
    // nearby road markings legible while letting the horizon fall away.
    const fogBase = .006 + this._townFog*.002 + this._mist * .0057 + this._weather * .002 + (1-daylight)*.001 + this._snowBlend*this._weather*.001;
    const fogTarget=fogBase*(1-.68*clamp(this.surveyClarity||0,0,1));
    this.scene.fog.density=this._applyFogImmediately?fogTarget:damp(this.scene.fog.density,fogTarget,5,dt);
    this.ambient.color.copy(this._hemiDay).lerp(this._hemiStorm, this._mood * .6).lerp(this._hemiNight,1-daylight);
    // Broad, cool sky illumination keeps unlit terrain readable at night.
    // Fade it out with daylight; practical lights retain their local contrast.
    this.ambient.intensity = .30 + (1-daylight)*.20 + daylight * (.56 - this._cloudCover * .15 - this._weather * .10);
    this.sun.intensity = this._sunStrength * 1.05;
    this.sun.color.copy(this._sunDay).lerp(this._sunDusk, clamp(twilight + this._warmth * .55, 0, 1));
    this.sun.position.set(this._anchor.x + Math.cos(angle) * 300, this._anchor.y + elevation * 300, this._anchor.z + 100);
    this.sun.target.position.copy(this._anchor);
    this.sun.target.updateMatrixWorld();

    this._stormState=this.storm.update(dt,{elapsed:this.elapsed,weatherAmount:this._weather,rainIntensity:this._rainIntensity,cloudCover:this._cloudCover,seasonIndex},this._anchor);
    this.lightning.update(this._stormState,this._anchor);
    const flash=this._stormState.flash;this.ambient.intensity+=flash*.28;
    this.scene.fog.color.lerp(this._hemiNight,flash*.16);

    this.rain.position.set(this._anchor.x, this._anchor.y - 4, this._anchor.z);
    this.rain.visible = this._snowIntensity>.0001;
    this.streaks.position.copy(this.rain.position);this.streaks.visible=this._rainIntensity>.0001;
    // Fade the existing particle fields, rather than suddenly inserting half
    // the flakes or changing the draw count when winter begins.
    this.streakMaterial.opacity=.36*this._rainIntensity;
    this.rainMaterial.opacity=.82*this._snowIntensity;
    this.rainMaterial.size=.16;
    const wind=weatherWind(this._wind,this._weather,this.elapsed);
    const attr = this.rainGeometry.attributes.position;
    if (this.rain.visible && dt > 0) {
      movePrecipitation(attr.array,this.velocities,dt,3,wind,2.5);
      attr.needsUpdate = true;
    }
    if(this.streaks.visible){
      if(dt>0)movePrecipitation(this.rainPositions,this.velocities,dt,22,wind,7);
      const streak=this.streakGeometry.attributes.position;
      const compression=1-clamp((this._weather-.42)/.53,0,1)*.28;
      const visibleDrops=this.velocities.length;
      for(let i=0;i<visibleDrops;i++){
        let x=this.rainPositions[i*3]*compression,z=this.rainPositions[i*3+2]*compression;
        if(x*x+z*z<3.2*3.2)x=(x<0?-1:1)*Math.sqrt(Math.max(0,3.2*3.2-z*z));
        const y=this.rainPositions[i*3+1],length=.20+this.velocities[i]*.20;
        streak.setXYZ(i*2,x,y,z);streak.setXYZ(i*2+1,x-wind*length*.65,y+length,z-wind*length*.18);
      }
      streak.needsUpdate=true;
    }
  }

  dispose() {
    this.lightning.dispose();
    this.scene.remove(this.ambient, this.sun, this.sun.target, this.rain, this.streaks);
    this.rainGeometry.dispose();
    this.rainMaterial.dispose();
    this.streakGeometry.dispose();this.streakMaterial.dispose();
  }
}
