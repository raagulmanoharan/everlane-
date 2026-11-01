import * as THREE from 'three';

/** Layered overcast sky; fog-colour horizon and a cloud-filtered HDR sun halo. */
export function createScenicSky(scene) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      lightning: {value:0},lightningDirection:{value:new THREE.Vector3(0,.5,-1)},
      sun: { value: new THREE.Vector3(0, 1, 0) }, weather: { value: .30 }, clock: { value: 0 },
      cloudCover: { value: .78 }, mist: { value: .40 }, warmth: { value: .10 }, mood: { value: .70 },
      fogColor: { value: new THREE.Color('#4c5b67') },
    },
    vertexShader: `varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 sun;uniform vec3 fogColor;uniform vec3 lightningDirection;uniform float lightning;
      uniform float weather;uniform float clock;uniform float cloudCover;uniform float mist;uniform float warmth;uniform float mood;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float cloudNoise(vec3 p){
        vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=i.xz+vec2(37.,71.)*i.y;
        float lo=mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1,1)),f.x),f.z);
        a+=vec2(37.,71.);float hi=mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1,1)),f.x),f.z);
        return mix(lo,hi,f.y);
      }
      float cloudVolume(vec3 p){float v=0.,a=.55;for(int i=0;i<3;i++){v+=cloudNoise(p)*a;p=p*2.03+vec3(11.3,7.9,3.1);a*=.48;}return v/1.065;}
      void main(){
        vec3 d=normalize(vDir),s=normalize(sun);
        float daylight=smoothstep(-.13,.22,s.y),h=smoothstep(-.03,.72,d.y);
        vec3 clearZenith=vec3(.028,.048,.075),overcastZenith=fogColor*.88;
        vec3 col=mix(fogColor,mix(clearZenith,overcastZenith,cloudCover),h);
        // Sample a curved cloud volume. Planar projection divided by d.y
        // used to stretch the same texture into a flat ceiling at the horizon.
        vec3 cloudPoint=d*3.0+vec3(clock*.00022,0.,clock*.00007);
        float body=cloudVolume(cloudPoint),detail=cloudVolume(cloudPoint*2.0+4.);
        float cover=smoothstep(.57-cloudCover*.24,.76-cloudCover*.12,body+detail*.14);
        float strata=smoothstep(.33,.70,cloudVolume(cloudPoint*.43+vec3(8.,clock*.00004,3.)));
        cover=clamp(cover+strata*cloudCover*.27,0.,1.);
        // Dense interiors absorb more light; thinner edges retain skylight.
        float cloudShade=clamp((1.-smoothstep(.28,.62,body*.55+detail*.25+strata*.30))*.75+(1.-cover)*.25,0.,1.);
        // Day cloud luminance follows the restored mist. A fixed dark-blue
        // ceiling behind pale extinction makes mountains look like cut-outs.
        vec3 cloudDark=mix(fogColor*.55,fogColor*.48,weather*.55);
        vec3 cloudLight=mix(fogColor*1.35,fogColor*1.18,mood*.30);
        vec3 cloud=mix(cloudDark,cloudLight,cloudShade);
        cloud+=vec3(.06,.035,.008)*warmth;
        col=mix(col,cloud,(.28+cover*.72)*smoothstep(.005,.16,d.y)*.94);
        float sunDot=max(dot(d,s),0.),transmission=(1.-cover*.94)*(1.-cloudCover*.42);
        vec3 sunColour=mix(vec3(.92,.91,.84),vec3(1.,.79,.53),warmth);
        // Approximate cloud-filtered shafts in the sky. This is deliberately
        // atmospheric, not an unoccluded screen-space overlay on the road.
        vec3 tangent=normalize(cross(s,vec3(0.,0.,1.))+vec3(.0001));
        vec3 bitangent=normalize(cross(s,tangent));
        float angleAround=atan(dot(d,bitangent),dot(d,tangent));
        float shafts=pow(max(0.,sin(angleAround*7.+strata*2.3+clock*.00006)),9.);
        float shaftStrength=shafts*pow(sunDot,7.)*daylight*(.04+mist*.12)*(1.-weather*.55)*(1.-cover*.55);
        col+=sunColour*shaftStrength;
        col+=sunColour*pow(sunDot,32.)*.035*transmission;
        col+=sunColour*pow(sunDot,260.)*.08*transmission;
        // Overcast admits a broad, dim glow, never a clear solar disc.
        // Retain cloud silhouettes at night instead of flattening the whole sky.
        // Keep the high night sky in the same luminance family as distant
        // extinction. A black zenith above fog-bright mountains inverted the
        // skyline and made it resemble a jagged ceiling.
        vec3 nightSky=mix(fogColor*.91,fogColor*vec3(.74,.81,.94),h);
        vec3 nightCloud=mix(fogColor*vec3(.65,.72,.84),fogColor*vec3(.94,.98,1.04),cloudShade);
        nightSky=mix(nightSky,nightCloud,cover*smoothstep(.005,.18,d.y)*.8);
        vec3 moonDirection=normalize(vec3(-s.x,.55,-s.z));
        float moonHalo=pow(max(dot(d,moonDirection),0.),30.)*(1.-cover*.88)*(1.-cloudCover*.75);
        nightSky+=vec3(.10,.14,.18)*moonHalo;
        col=mix(nightSky,col,daylight);
        // Match terrain extinction at the horizon and hide a hard sky/fog seam.
        float horizonVeil=(1.-smoothstep(.005,.22+mist*.10,max(d.y,0.)))*(.44+mist*.28);
        col=mix(col,fogColor,horizonVeil);
        float flashSpread=pow(max(dot(d,normalize(lightningDirection)),0.),5.);
        col+=vec3(.48,.56,.72)*lightning*(.12+flashSpread*.9)*(.35+cover*.65)*smoothstep(-.04,.18,d.y);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  scene.add(mesh);
  return mesh;
}
