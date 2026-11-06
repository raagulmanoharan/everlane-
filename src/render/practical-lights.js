import {SpotLight,PointLight,SpotLightNode,PointLightNode} from 'three/webgpu';
import {If,dot,vec3} from 'three/tsl';
function withBoundedDirect(NodeClass,diffuseBounce){
  return class extends NodeClass {
    setup(builder){
      const model=builder.context.lightingModel,original=model.direct,decay=this.decayExponentNode;
      model.direct=function(input,context){
        If(dot(input.lightColor,vec3(1)).greaterThan(0),()=>{
          const saved=diffuseBounce?context.context.reflectedLight.directSpecular.toVar():null;
          const coat=diffuseBounce&&model.clearcoatSpecularDirect?model.clearcoatSpecularDirect.toVar():null;
          const sheen=diffuseBounce&&model.sheenSpecularDirect?model.sheenSpecularDirect.toVar():null;
          original.call(model,input,context);
          if(diffuseBounce)If(decay.equal(0),()=>{
            context.context.reflectedLight.directSpecular.assign(saved);
            if(coat)model.clearcoatSpecularDirect.assign(coat);if(sheen)model.sheenSpecularDirect.assign(sheen);
          });
        });
      };
      try{return super.setup(builder);}finally{model.direct=original;}
    }
  };
}
export class PracticalSpotLight extends SpotLight {}
export class PracticalPointLight extends PointLight {}
PracticalSpotLight.registerNode(withBoundedDirect(SpotLightNode,true));
PracticalPointLight.registerNode(withBoundedDirect(PointLightNode,false));
