import * as THREE from 'three';

// Eyepiece-only optics. One bounded hardware target, never another world render.
export function createFinderGlass(scene,camera){
  const target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:true});target.texture.colorSpace=THREE.SRGBColorSpace;
  const uniforms={hardware:{value:target.texture},texel:{value:new THREE.Vector2(1,1)},frame:{value:new THREE.Vector4()},focusPoint:{value:new THREE.Vector2(.5,.5)}};
  const material=new THREE.ShaderMaterial({name:'Defocused optical eyepiece',uniforms,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D hardware;uniform vec2 texel,focusPoint;uniform vec4 frame;varying vec2 vUv;
      float segment(vec2 p,vec2 a,vec2 b){vec2 v=b-a;return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));}
      void main(){
        // Hardware is close to the eye, far outside the optical focus plane.
        vec4 body=texture2D(hardware,vUv)*.18;
        for(int i=0;i<12;i++){float a=float(i)*2.39996323;vec2 d=vec2(cos(a),sin(a))*sqrt((float(i)+.5)/12.)*texel*5.5;body+=texture2D(hardware,vUv+d)*(.82/12.);}
        vec2 uv=(vUv-frame.xy)/frame.zw,q=uv-.5;
        // Emissive brightlines etched into the focusing screen, in sensor space.
        vec2 p=vec2(abs(q.x),abs(q.y));
        float mark=min(segment(p,vec2(.29,.405),vec2(.385,.405)),segment(p,vec2(.405,.29),vec2(.405,.385)));
        if(p.x>.385&&p.y>.385)mark=min(mark,abs(length(p-vec2(.385))-.020));
        if(q.y>0.)mark=min(mark,segment(p,vec2(.32,.345),vec2(.405,.345)));
        vec2 fp=(uv-focusPoint)*vec2(1.333333,1.);
        float angle=clamp(atan(abs(fp.y),fp.x),.27,2.87159265);
        float focusRing=length(vec2(fp.x,abs(fp.y))-.044*vec2(cos(angle),sin(angle)));
        mark=min(mark,focusRing);
        float core=1.-smoothstep(.0025,.0065,mark);
        float halo=exp(-mark*mark/.00025)*.29+exp(-mark*mark/.0017)*.07;
        // Weak offset ghosts, not perfectly registered digital lines.
        vec2 gp=fp-vec2(.003,-.001);float ga=clamp(atan(abs(gp.y),gp.x),.27,2.87159265);
        float gd=length(vec2(gp.x,abs(gp.y))-.044*vec2(cos(ga),sin(ga)));
        float ghost=exp(-pow(gd/.009,2.))*.065;
        vec3 amber=vec3(1.,.32,.012);float marks=min(.91,core*.81+halo+ghost);
        // Soft internal prism reflections straddle the aperture, like real glass.
        float left=exp(-pow((q.x+.50)/.075,2.)),right=exp(-pow((q.x-.51)/.066,2.));
        float blue=(left*.8+right)*exp(-pow((q.y-.29)/.25,2.));
        float warm=(left+right*.7)*exp(-pow((q.y-.20)/.048,2.));
        float rim=exp(-pow((q.y+.49)/.032,2.))*exp(-pow(q.x/.44,4.));
        float reflection=clamp(blue*.16+warm*.19+rim*.10,0.,.35);
        vec3 reflected=vec3(.16,.35,.70)*blue*.15+vec3(.90,.22,.035)*warm*.23+vec3(.38,.49,.56)*rim*.13;
        vec3 premult=body.rgb*.38+reflected;
        float alpha=body.a+(1.-body.a)*reflection;
        premult=mix(premult,amber,marks);alpha=alpha+(1.-alpha)*marks;
        gl_FragColor=vec4(premult/max(alpha,.0001),alpha);
        #include <colorspace_fragment>
      }`});
  const composite=new THREE.Scene(),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);quad.frustumCulled=false;composite.add(quad);
  const clearColor=new THREE.Color();let rendered=false;
  function resize(w,h,aperture){const scale=Math.min(.35,512/w);target.setSize(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));uniforms.texel.value.set(1/target.width,1/target.height);uniforms.frame.value.set(aperture.x,aperture.y,aperture.width,aperture.height);rendered=false;}
  return {resize,focus(x,y){uniforms.focusPoint.value.set(x,y);},render(renderer){
    const previous=renderer.getRenderTarget(),auto=renderer.autoClear,alpha=renderer.getClearAlpha();renderer.getClearColor(clearColor);
    try{
      // Static hardware only needs rebaking when the viewport changes.
      if(!rendered){renderer.autoClear=true;renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.render(scene,camera);rendered=true;}
      renderer.setRenderTarget(previous);renderer.autoClear=false;renderer.render(composite,camera);
    }finally{renderer.setRenderTarget(previous);renderer.setClearColor(clearColor,alpha);renderer.autoClear=auto;}
  },get state(){return{style:'amber-optical',hardwareResolution:[target.width,target.height],focus:uniforms.focusPoint.value.toArray()};},dispose(){target.dispose();quad.geometry.dispose();material.dispose();}};
}
