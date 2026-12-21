import {MathUtils, Vector3, Vector4, WebGLCoordinateSystem} from 'three/webgpu';
import {Fn, If, dot, exp, float, length, max, mix, smoothstep, texture, uniform, uv, varying, vec2, vec3} from 'three/tsl';

const {smoothstep:fade,clamp}=MathUtils;
const luma=[.2126,.7152,.0722];

// Reuse the light pool. Only the strongest candidate needs a pupil test.
// Projection is recalculated at draw time including camera cuts and photo FOV.
export function createLensGlare(camera,sun) {
  const source=uniform(new Vector4()),optics=uniform(new Vector4());
  const view=new Vector3(),projected=new Vector3();
  let fixtures=[],held=null;

  function locate(weather={}) {
    const projection=camera.projectionMatrix;
    const aspect=projection.elements[5]/projection.elements[0];
    const strength=source.value;
    const shape=optics.value;
    const rain=clamp(weather.weatherAmount??0,0,1);
    strength.set(.5,.5,1,0);
    shape.set(aspect,0,.016,1);
    function project(){
      if(view.z>=-.00001)return 0;
      projected.copy(view).applyMatrix4(projection);
      return 1-fade(Math.max(Math.abs(projected.x),Math.abs(projected.y)),.84,.996);
    }
    function select(amount,depth,kind,radius){
      strength.set(.5+.5*projected.x,.5-.5*projected.y,depth,amount);
      shape.set(aspect,kind,radius,clamp(projection.elements[5]/1.55,.65,1.42));
    }
    let chosen=null,best=0;
    if(sun?.target&&sun.visible!==false&&sun.intensity>0){
      view.subVectors(sun.position,sun.target.position).normalize();
      const light=fade(view.y,.012,.14)*(1-fade(rain,.4,.89))*fade(sun.intensity,.07,1.1);
      view.transformDirection(camera.matrixWorldInverse);
      best=light*project();
      if(best>0)select(best,.99996,0,.013);
    }
    for(const lamp of fixtures){
      if(!lamp.visible||lamp.intensity<1)continue;
      view.copy(lamp.position).applyMatrix4(camera.matrixWorldInverse);
      const distance=-view.z;
      if(distance<1||distance>84)continue;
      const scale=project();
      const power=scale*fade(lamp.intensity,4,265)*(1-fade(distance,16,84));
      const score=power*(lamp===held?1.18:1);
      if(score<=best)continue;
      chosen=lamp;
      best=score;
      // Allow for the housing in front of the light's optical centre.
      const z=Math.max(camera.near,distance-.65);
      const ndc=projection.elements[14]/z-projection.elements[10];
      select(power*(.62+.32*rain),camera.coordinateSystem===WebGLCoordinateSystem?ndc*.5+.5:ndc,1,
        clamp(.09*projection.elements[5]/distance,.002,.018));
    }
    held=chosen;
    return strength;
  }

  function node(target,projectUV=p=>p) {
    const hdr=texture(target.texture),depth=texture(target.depthTexture);
    // Full screen triangle: evaluate the entire source aperture once per
    // vertex, rather than repeating depth + radiance taps at every pixel.
    const pupil=varying(Fn(()=>{
      const amount=float(0).toVar();
      If(source.w.greaterThan(.0001),()=>{
        const footprint=vec2(optics.z.div(optics.x),optics.z);
        for(const [x,y] of [[0,0],[.9,.14],[-.9,-.14],[-.14,.9],[.14,-.9],[.5,-.4],[-.5,.4],[.4,.5],[-.4,-.5]]){
          const q=projectUV(source.xy.add(footprint.mul(vec2(x,y))));
          const radiance=dot(hdr.sample(q).level(0).rgb,vec3(...luma));
          const open=depth.sample(q).level(0).x.greaterThanEqual(source.z);
          const threshold=mix(vec2(.58,2.9),vec2(.13,.98),optics.y);
          amount.addAssign(open.select(smoothstep(threshold.x,threshold.y,radiance),0));
        }
      });
      return amount.mul(source.w.div(9));
    })(),'lensThroughput');
    return Fn(()=>{
      const glare=vec3(0).toVar();
      If(pupil.greaterThan(.001),()=>{
        const screen=vec2(optics.x,1);
        const axis=source.xy.sub(.5).mul(screen);
        const p=uv().sub(source.xy).mul(screen);
        const r=length(p).div(optics.w);
        const radius=mix(.228,.098,optics.y);
        // Wavelength-dependent spread in a thin film of moisture. Weight
        // only an inward-facing arc, with a much broader scattering shoulder.
        const f=r.div(radius);
        const edge=f.sub(vec3(1.02,1,.976));
        const arc=dot(p,axis).negate().div(max(.001,length(p).mul(length(axis)))).mul(.5).add(.5);
        const ring=exp(edge.mul(edge).mul(-192)).mul(arc.mul(arc).mul(.93).add(.07));
        const scatter=float(1).div(f.mul(f).mul(7).add(1));
        const coat=uv().sub(.5).mul(screen).add(axis.mul(.58));
        const ghost=float(1).sub(smoothstep(.019,.061,length(coat).div(optics.w)));
        const tint=mix(vec3(1,.84,.67),vec3(1,.66,.40),optics.y);
        glare.assign(ring.mul(.038).add(scatter.mul(.108)).mul(tint)
          .add(vec3(.0035,.007,.006).mul(ghost)).mul(pupil));
      });
      return glare;
    })();
  }
  return {locate,node,setFixtures(lamps){fixtures=lamps;},get state(){
    const s=source.value;
    return {candidate:s.w>0?(optics.value.y?'lamp':'sun'):null,uv:[s.x,s.y],strength:s.w};
  }};
}
