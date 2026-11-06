import {RenderTarget, HalfFloatType, NearestFilter, NodeMaterial, QuadMesh, NoBlending} from 'three/webgpu';
import {uniformArray,texture, texture3D, vec4, reference, screenCoordinate, uv} from 'three/tsl';

/** Explicitly scheduled native stage; no hidden scene redraws or history. */
export class TextureStage {
  constructor(name,node,{nearest=false}={}){
    this.target=new RenderTarget(1,1,{type:HalfFloatType,depthBuffer:false,stencilBuffer:false,...(nearest?{minFilter:NearestFilter,magFilter:NearestFilter}:{})});
    this.target.texture.name=name;
    this.material=Object.assign(new NodeMaterial(),{name,depthTest:false,depthWrite:false,toneMapped:false,blending:NoBlending});
    this.material.fragmentNode=node;this.quad=new QuadMesh(this.material);
  }
  setSize(w,h){this.target.setSize(Math.max(1,Math.ceil(w)),Math.max(1,Math.ceil(h)));}
  render(renderer){renderer.setRenderTarget(this.target);this.quad.render(renderer);}
  dispose(){this.target.dispose();this.material.dispose();}
}
export function stageBindings(uniforms,schema){
  const result={vUv:uv(),gl_FragCoord:vec4(screenCoordinate,0,1)};
  for(const [name,type] of Object.entries(schema)){
    const u=uniforms[name];if(!u)throw new Error('Missing native stage uniform: '+name);
    if(u.node){result[name]=u.node;continue;}
    if(type==='sampler2D'||type==='sampler3D'){
      if(!u.value?.isTexture)throw new Error('Unbound native texture: '+name);
      result[name]=(type==='sampler3D'?texture3D(u.value):texture(u.value)).onRenderUpdate(function(){this.value=u.value;});
    }else result[name]=(Array.isArray(u.value)||ArrayBuffer.isView(u.value))?uniformArray(u.value,u.value[0]?.isColor?'color':type):reference('value',u.value?.isColor?'color':type,u);
  }
  return result;
}
