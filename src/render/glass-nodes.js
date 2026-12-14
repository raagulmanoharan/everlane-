import {MeshPhysicalNodeMaterial,PhysicalLightingModel,DataTexture,RGBAFormat,UnsignedByteType} from 'three/webgpu';
import {vec2,vec3,vec4,float,attribute,positionView,diffuseColor,screenUV,dFdx,dFdy,sin,cos,dot,abs,normalize,If} from 'three/tsl';
import {live,sampleLive} from './surface-nodes.js';
import {sourceColor,sourceNormal,sourceRoughness,sourceReference} from './material-inputs.js';
import {glassSurfaceGraph} from './glass-surface.js';
class GlassLighting extends PhysicalLightingModel {
  constructor(state,u){super();this.surface=state;this.uniforms=u;}
  finish(builder){
    super.finish(builder);const s=this.surface,u=this.uniforms;
    const height=s.get('height'),coords=s.get('coords'),edge=s.get('edge'),rim=s.get('rim'),dirt=s.get('dirt'),dust=s.get('dust'),speck=s.get('speck'),n=s.get('normal'),resolution=live(u.glassResolution,'vec2');
    If(live(u.glassRefraction).greaterThan(.5),()=>{
      // framebuffer UVs are top-left in WebGPU; surface-space droplets stay fixed to the glass.
      const ripple=vec2(dFdx(height),dFdy(height)).mul(1600).add(vec2(sin(coords.y.mul(23)),cos(coords.x.mul(19))).mul(.00012)).clamp(-.003,.003);
      const fringe=vec2(.12).div(resolution).mul(edge.add(.25).add(rim.mul(.5)));
      const transmitted=vec3(sampleLive(u.glassScene,screenUV.add(ripple).add(fringe).clamp(.001,.999)).r,sampleLive(u.glassScene,screenUV.add(ripple).clamp(.001,.999)).g,sampleLive(u.glassScene,screenUV.add(ripple).sub(fringe).clamp(.001,.999)).b);
      const coating=dirt.mul(.22).add(dust.mul(.13)).add(speck).add(rim.mul(.12)).clamp(0,.32),reflectance=float(1).sub(abs(dot(n,normalize(positionView.negate())))).pow(5).mul(.96).add(.04);
      const light=builder.context.reflectedLight;
      // Laminated rear glazing has a fine heater grid in local metres.
      const pane=attribute('glassPosition','vec3');
      const rear=pane.z.greaterThan(.89).and(abs(pane.x).lessThan(.77));
      const lines=sin(pane.y.mul(161)).mul(.5).add(.5).smoothstep(.955,1);
      const tint=rear.select(vec3(.77,.84,.82).mul(float(1).sub(lines.mul(.16))),vec3(.965,.985,.976));
      builder.context.outgoingLight.assign(transmitted.mul(tint).mul(float(1).sub(reflectance)).mul(float(1).sub(coating)).add(light.directSpecular).add(light.indirectSpecular).add(light.directDiffuse.add(light.indirectDiffuse).mul(coating)).add(vec3(.075,.082,.067).mul(dirt)));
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
