import {MeshPhysicalNodeMaterial,PhysicalLightingModel,DataTexture,RGBAFormat,UnsignedByteType} from 'three/webgpu';
import {vec2,vec3,vec4,float,attribute,positionView,diffuseColor,screenUV,dFdx,dFdy,sin,abs,smoothstep,If} from 'three/tsl';
import {live,sampleLive} from './surface-nodes.js';
import {sourceColor,sourceNormal,sourceRoughness,sourceReference} from './material-inputs.js';
import {glassSurfaceGraph} from './glass-surface.js';
class GlassLighting extends PhysicalLightingModel {
  constructor(state,u){super();this.surface=state;this.uniforms=u;}
  finish(builder){
    super.finish(builder);const s=this.surface,u=this.uniforms;
    const height=s.get('height'),coating=s.get('coating'),fresnel=s.get('fresnel');
    If(live(u.glassRefraction).greaterThan(.5),()=>{
      // The dry pane samples the original pixel once. Only water can shift
      // that sample, by at most three pixels per axis at any render scale.
      const slope=vec2(dFdx(height),dFdy(height)).toVar();
      const offset=slope.mul(15500).clamp(-3,3)
        .mul(smoothstep(0,.00002,height)).div(live(u.glassResolution,'vec2'));
      const transmitted=sampleLive(u.glassScene,screenUV.add(offset).clamp()).rgb;
      const reflectance=fresnel.mul(.96).add(.04);
      const light=builder.context.reflectedLight;
      // Laminated rear glazing has a fine heater grid in local metres.
      const pane=attribute('glassPosition','vec3');
      const rear=pane.z.greaterThan(.89).and(abs(pane.x).lessThan(.77));
      const lines=sin(pane.y.mul(161)).mul(.5).add(.5).smoothstep(.955,1);
      const tint=rear.select(vec3(.88,.93,.92).mul(float(1).sub(lines.mul(.085))),vec3(.985,.997,.992));
      // The environment map sees open sky even inside the cabin. Keep the
      // grazing reflection and point highlights without washing out the road.
      const reflection=light.indirectSpecular.mul(fresnel.mul(.72).add(.2)).add(light.directSpecular.mul(.7));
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
  }
}
export class WeatherGlassMaterial extends MeshPhysicalNodeMaterial {
  setupLightingModel(){return new GlassLighting(this.glassSurface,this.glassUniforms);}
  copy(source){super.copy(source);this.glassSurface=source.glassSurface;this.glassUniforms=source.glassUniforms;return this;}
}
export function configureGlass(material,u){
  const fallback=new DataTexture(new Uint8Array([0,0,0,255]),1,1,RGBAFormat,UnsignedByteType);fallback.needsUpdate=true;u.glassScene.value=fallback;
  material.addEventListener('dispose',()=>fallback.dispose());
  // Delay map selection until shader build, after the uploaded glass atlas is bound.
  const state=glassSurfaceGraph(u)(sourceColor,sourceNormal,sourceRoughness,sourceReference('opacity','float'),attribute('glassPosition','vec3'),attribute('glassSurfaceNormal','vec3'),positionView.negate());
  material.glassUniforms=u;material.glassSurface=state;
  material.colorNode=vec4(state.get('color').rgb,1);material.opacityNode=state.get('color').a;material.normalNode=state.get('normal');material.roughnessNode=state.get('roughness');
}
