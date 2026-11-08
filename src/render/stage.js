import {RenderTarget, HalfFloatType, NearestFilter, NodeMaterial, QuadMesh, NoBlending} from 'three/webgpu';
import {uniformArray,texture, texture3D, vec4, reference, screenCoordinate, uv} from 'three/tsl';

/** Explicitly scheduled native stage; no hidden scene redraws or history. */
export class TextureStage {
  constructor(name,node,{nearest=false,variants={}}={}){
    if(Object.hasOwn(variants,'default'))throw new Error('The default stage variant is already supplied');
    this.target=new RenderTarget(1,1,{type:HalfFloatType,depthBuffer:false,stencilBuffer:false,...(nearest?{minFilter:NearestFilter,magFilter:NearestFilter}:{})});
    this.target.texture.name=name;
    const material=fragmentNode=>Object.assign(new NodeMaterial(),{name,depthTest:false,depthWrite:false,toneMapped:false,blending:NoBlending,fragmentNode});
    this._materials=new Map([['default',material(node)],...Object.entries(variants).map(([key,node])=>[key,material(node)])]);
    this.material=this._materials.get('default');this.quad=new QuadMesh(this.material);this._disposed=false;
  }
  // Keep each compiled graph's material alive. Replacing fragmentNode on a
  // compiled material can rebuild cached TSL functions without their uniforms.
  setVariant(name='default'){
    const material=this._materials.get(name);if(!material)throw new Error('Unknown stage variant: '+name);
    if(this.material===material)return false;
    this.material=material;this.quad.material=material;return true;
  }
  setSize(w,h){this.target.setSize(Math.max(1,Math.ceil(w)),Math.max(1,Math.ceil(h)));}
  render(renderer){renderer.setRenderTarget(this.target);this.quad.render(renderer);}
  dispose(){if(this._disposed)return;this._disposed=true;this.target.dispose();for(const material of this._materials.values())material.dispose();}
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
