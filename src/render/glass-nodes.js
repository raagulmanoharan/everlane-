import {MeshPhysicalNodeMaterial,PhysicalLightingModel,DataTexture,RGBAFormat,UnsignedByteType} from 'three/webgpu';
import {vec2,vec3,vec4,float,attribute,positionView,modelViewMatrix,normalize,diffuseColor,screenUV,dFdx,dFdy,sin,abs,smoothstep,mix,If} from 'three/tsl';
import {live,sampleLive} from './surface-nodes.js';
import {sourceColor,sourceNormal,sourceRoughness,sourceReference} from './material-inputs.js';
import {glassSurfaceGraph} from './glass-surface.js';
import {rainCloseup} from '../narrative/rain.js';
class GlassLighting extends PhysicalLightingModel {
  constructor(state,u,coachwork){super();this.surface=state;this.uniforms=u;this.coachwork=coachwork;}
  finish(builder){
    super.finish(builder);const s=this.surface,u=this.uniforms;
    const height=s.get('height'),coating=s.get('coating'),fresnel=s.get('fresnel');
    If(live(u.glassRefraction).greaterThan(.5),()=>{
      // The dry pane samples the original pixel once. Only water can shift
      // that sample, by at most three pixels per axis at any render scale.
      const slope=vec2(dFdx(height),dFdy(height)).toVar();
      const offset=slope.mul(15500).clamp(-3,3)
        .mul(smoothstep(0,.00002,height)).div(live(u.glassResolution,'vec2'));
      const transmitted=sampleLive(u.glassScene,screenUV.add(offset).clamp()).rgb.toVar();
      const reflectance=fresnel.mul(.96).add(.04);
      const light=builder.context.reflectedLight;
      // Laminated rear glazing has a fine heater grid in local metres.
      const pane=attribute('glassPosition','vec3');
      // One temporary veil in the existing glass pass. It covers neither
      // the wheel nor the dash. At the locked driver's eye the near bonnet
      // crosses the windscreen below y=1.18 m. Let that band resolve first.
      const memory=live(u.glassMemory,'vec4');
      If(memory.x.greaterThan(0),()=>{
        const sky=smoothstep(1.018,1.365,pane.y);
        // Intersect the seated ray with the paint at y=.96 m. A horizontal
        // slit would expose the lane paint and the rail beside the bonnet.
        const x=pane.x.sub(.4).mul(.318).div(float(1.278).sub(pane.y).max(.01)).add(.4);
        const hood=pane.z.lessThan(-.54).select(
          float(1).sub(smoothstep(1.128,1.187,pane.y)).mul(memory.y)
            .mul(float(1).sub(smoothstep(.70,.87,abs(x)))),float(0));
        const veil=memory.x.mul(float(1).sub(hood));
        const depth=sky.mul(.213).add(.048).mul(float(1).add(coating.mul(1.35)));
        const frost=vec3(.70,.83,.95).mul(depth).toVar();
        If(memory.w.greaterThan(.5),()=>{
          frost.assign(rainCloseup(frost,pane,live(u.glassTime),live(u.glassResolution,'vec2')));
        });
        frost.mulAssign(float(1).sub(memory.z.mul(.92)));
        // Catch a few of the largest real drops while the image is still
        // almost black. Normal highlights and runoff remain underneath.
        const glint=smoothstep(.00031,.00061,height).mul(slope.y.mul(5400).clamp()).mul(memory.z);
        transmitted.assign(mix(transmitted,frost.add(vec3(.9,.97,1).mul(glint)),veil));
      });
      const rear=pane.z.greaterThan(.89).and(abs(pane.x).lessThan(.77));
      const lines=sin(pane.y.mul(161)).mul(.5).add(.5).smoothstep(.955,1);
      const tint=rear.select(vec3(.88,.93,.92).mul(float(1).sub(lines.mul(.085))),vec3(.985,.997,.992));
      // The environment map sees open sky even inside the cabin. Keep the
      // grazing reflection and point highlights without washing out the road.
      // The outward-facing rear pane sees the sky. Recover its specular
      // response from the same environment sample without lifting the cabin.
      const rearExposure=rear.select(live(u.glassExterior),float(0));
      const reflection=light.indirectSpecular.mul(fresnel.mul(.72).add(.2).add(rearExposure.mul(.59))).add(light.directSpecular.mul(.7));
      const deposits=light.directDiffuse.add(light.indirectDiffuse).mul(coating);
      const view=transmitted.mul(tint).mul(float(1).sub(reflectance)).mul(float(1).sub(coating));
      // A convex drop picks up the bright upper hemisphere on one edge
      // and shades the opposite edge. Do not brighten the whole window.
      const edge=smoothstep(.000025,.00027,height);
      const beadLight=slope.y.mul(2900).clamp(-.44,.93).mul(edge);
      const water=view.mul(float(1).add(beadLight)).add(vec3(.23,.265,.28).mul(beadLight.max(0)));
      builder.context.outgoingLight.assign(water.add(reflection).add(deposits));
      diffuseColor.a.assign(1);
    });
    if(this.coachwork)If(live(u.glassExterior).greaterThan(.5),()=>{
      // The laminated rear screen bows across the C-pillars. Only the
      // exterior probe sees this curvature, never the driver's sightline.
      const pane=attribute('glassPosition','vec3');
      const across=abs(pane.x);
      const rear=smoothstep(.89,1.11,pane.z).mul(smoothstep(.14,.4,attribute('glassSurfaceNormal','vec3').z));
      const shoulder=smoothstep(.35,.74,across);
      const bow=vec4(pane.x.mul(.32).add(shoulder.mul(pane.x).mul(.102)),
        pane.y.sub(1.21).mul(.31).sub(.087),.027,0).mul(rear);
      const {light,weight,edge}=this.coachwork.sample(normalize(s.get('normal').add(modelViewMatrix.mul(bow).xyz)));
      // At the rolled edge the glass sees more of the frame. Taper the
      // distant sky capture as the local ceramic surround takes over.
      const f=weight.mul(mix(rear.mul(.098).add(.235),.78,edge))
        .mul(float(1).sub(rear.mul(shoulder).mul(.28)));
      // Printed heater tracks and the dark ceramic mask around the seal
      // stay on the outside of the backlight. No overlay in cockpit view.
      const tracks=smoothstep(.81,1,sin(pane.y.mul(151)));
      const border=smoothstep(.63,.735,across).max(smoothstep(1.353,1.41,pane.y))
        .max(float(1).sub(smoothstep(1.003,1.055,pane.y)));
      const screen=float(1).sub(rear.mul(tracks.mul(.115).add(border.mul(.36))));
      // Wet glass has already composited its background. On a dry day
      // preserve normal alpha blending and avoid a framebuffer copy.
      const alpha=diffuseColor.a;
      const next=alpha.mul(float(1).sub(f)).add(f);
      builder.context.outgoingLight.assign(mix(builder.context.outgoingLight,light,f.div(next.max(.001))).mul(screen));
      alpha.assign(next);
    });
  }
}
export class WeatherGlassMaterial extends MeshPhysicalNodeMaterial {
  setupLightingModel(){return new GlassLighting(this.glassSurface,this.glassUniforms,this.coachwork);}
  copy(source){super.copy(source);this.glassSurface=source.glassSurface;this.glassUniforms=source.glassUniforms;this.coachwork=source.coachwork;return this;}
}
export function configureGlass(material,u,coachwork){
  const fallback=new DataTexture(new Uint8Array([0,0,0,255]),1,1,RGBAFormat,UnsignedByteType);fallback.needsUpdate=true;u.glassScene.value=fallback;
  material.addEventListener('dispose',()=>fallback.dispose());
  // Delay map selection until shader build, after the uploaded glass atlas is bound.
  const state=glassSurfaceGraph(u)(sourceColor,sourceNormal,sourceRoughness,sourceReference('opacity','float'),attribute('glassPosition','vec3'),attribute('glassSurfaceNormal','vec3'),positionView.negate());
  material.coachwork=coachwork;material.glassUniforms=u;material.glassSurface=state;
  material.colorNode=vec4(state.get('color').rgb,1);material.opacityNode=state.get('color').a;material.normalNode=state.get('normal');material.roughnessNode=state.get('roughness');
}
