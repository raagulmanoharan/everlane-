import {PhysicalLightingModel} from 'three/webgpu';
import {vec3,float,normalWorld,normalWorldGeometry,positionWorld,diffuseColor,materialEnvIntensity,mix,max,dot,sin,smoothstep} from 'three/tsl';
import {MeshStandardNodeMaterial} from './materials.js';
import {live} from './surface-nodes.js';
import {reclaimedSurface} from './detail-nodes.js';
class ReclaimedLighting extends PhysicalLightingModel{
 constructor(leaf,snow){super();this.leaf=leaf;this.snow=snow;}
 indirect(builder){
  super.indirect(builder);
  const {reflectedLight,iblIrradiance}=builder.context,back=vec3(0).toVar(),opposite=vec3(0).toVar();
  for(const node of builder.lightsNode.getLightNodes(builder)){
   if(node.light?.isAmbientLight)back.addAssign(node.colorNode);
   if(node.light?.isHemisphereLight)back.addAssign(mix(node.groundColorNode,node.colorNode,dot(normalWorld.negate(),node.lightDirectionNode).mul(.5).add(.5)));
   if(node.type==='EnvironmentNode'){const env=node._pmremNode||node.envNode;opposite.addAssign(env.context({getUV:()=>normalWorld.negate(),getTextureLevel:()=>float(1)}).mul(Math.PI).mul(materialEnvIntensity));}
  }
  const p=positionWorld,patch=sin(p.x.mul(2.4).add(sin(p.z.mul(2.1)))).mul(sin(p.z.mul(3.7))).mul(.12).add(.88),snow=this.snow?live(this.snow).mul(smoothstep(.34,.82,normalWorldGeometry.y)).mul(patch):float(0);
  reflectedLight.indirectDiffuse.addAssign(diffuseColor.rgb.mul(this.leaf).mul(float(1).sub(snow)).mul(1/Math.PI).mul(back.mul(.65).add(iblIrradiance.mul(1.94)).add(max(vec3(0),opposite.sub(iblIrradiance)).mul(1.45))));
 }
}
export class ReclaimedMaterial extends MeshStandardNodeMaterial{
 setupLightingModel(){return new ReclaimedLighting(this.leafMask,this.settledSnow);}
 copy(source){super.copy(source);this.leafMask=source.leafMask;this.settledSnow=source.settledSnow;return this;}
}
export function configureReclaimed(m,snow,wetness){m.leafMask=reclaimedSurface(m,wetness);m.settledSnow=snow;}
