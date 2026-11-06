// Native port of the existing metre-scaled surface model. Geometry/collision unchanged.
import {Fn,vec2,vec3,vec4,float,mat2,mat3,fract,floor,sin,cos,exp,pow,dot,abs,max,min,length,distance,normalize,mix,smoothstep,step,select,add,sub,mul,clamp,dFdx,dFdy,If,Discard,property,struct,texture,uv,positionWorld,positionView,normalWorldGeometry} from 'three/tsl';
import {live,noise2 as wetNoise,pooledWater,roadRepair,rainRipple,reliefNormal,projectedNormal} from './surface-nodes.js';
import {geometryAttribute,surfaceNoise,terrainSample,asphaltCoordinates,asphaltRead,weatheredRock,ecologyFields} from './terrain-sampling.js';
const SurfaceResult=struct({color:'vec4',normal:'vec3',roughness:'float',clearcoat:'float',clearcoatRoughness:'float',clearcoatNormal:'vec3'});
const Coat=struct({clearcoat:'float',clearcoatRoughness:'float'});
const terrainRelief=(n,eye,h)=>reliefNormal(n,h),weatheredReliefNormal=terrainRelief;
const nativeRoadNormal=n=>projectedNormal(normalize(n).mul(.5).add(.5),positionWorld,normalWorldGeometry,1);

export function vergeSurface(u,baseColor,baseNormal,baseRoughness,nonPerturbedNormal,viewMatrix,normalScale,cameraPosition){
 const map=u.map.value;
 const vSurfaceWorld=positionWorld;
 const vViewPosition=positionView.negate();
 const vSurfaceRoad=geometryAttribute('surfaceRoad','vec2',vec2(0));
 const uVergeGrass=u.uVergeGrass.value;
 const uVergeSoil=u.uVergeSoil.value;
 const surfaceWetness=live(u.surfaceWetness,'float');
 const surfaceAutumn=live(u.surfaceAutumn,'float');
 const surfaceSnow=live(u.surfaceSnow,'float');
 const surfaceSummer=live(u.surfaceSummer,'float');
 return Fn(()=>{
		const diffuseColor = (baseColor).toVar();
		const normal = (baseNormal).toVar();
		const roughnessFactor = (baseRoughness).toVar();
		const clearcoatNormal = (baseNormal).toVar();
		const material = (Coat( 0., .2 )).toVar();
		const p = (vSurfaceWorld.xz).toVar(), rotated = (mat2( .764, - .645, .645, .764 ).mul( p )).toVar();
		const edge = (select( vSurfaceRoad.y.greaterThan( 0. ), abs( vSurfaceRoad.x ).sub( vSurfaceRoad.y ).add( 8.1 ), 10. )).toVar();
		const grit = (terrainSample( map, p.mul( .64 ) ).mul( vec3( .79, .83, .77 ) )).toVar();
		grit.assign( mix( grit, vec3( dot( grit, vec3( .2126, .7152, .0722 ) ) ).mul( vec3( .94, .99, 1.03 ) ), .72 ) );
		const soil = (terrainSample( uVergeSoil, p.mul( .5 ) )).toVar();
		const grass = (terrainSample( uVergeGrass, p.mul( .38 ) )).toVar();
		grass.mulAssign( mix( vec3( .82, .96, .72 ), vec3( 1.04, 1.08, .87 ), smoothstep( .24, .76, surfaceNoise( p.mul( .027 ) ) ) ) );
		grass.assign( mix( grass, grass.mul( vec3( 1.14, .96, .72 ) ), surfaceSummer.mul( .15 ).add( surfaceAutumn.mul( .55 ) ) ) );
		const ragged = (surfaceNoise( p.mul( 2.1 ) ).mul( .13 ).add( surfaceNoise( p.mul( .31 ) ).mul( .28 ) )).toVar();
		const shoulderNoise = (surfaceNoise( p.mul( .83 ).add( 17. ) )).toVar();
		const gritBand = (sub( 1., smoothstep( add( 8.00, ragged ), add( 8.70, ragged ).add( shoulderNoise.mul( .35 ) ), edge ) )).toVar(), earthBand = (sub( 1., smoothstep( add( 8.6, ragged ), add( 9.9, ragged ).add( shoulderNoise.mul( .5 ) ), edge ) ).mul( add( .5, shoulderNoise.mul( .45 ) ) )).toVar();
		const ground = (mix( mix( grass, soil, earthBand ), grit, gritBand )).toVar();
		ground.mulAssign( sub( 1., surfaceWetness.mul( .28 ) ) );
		ground.assign( mix( ground, vec3( .84, .87, .86 ), surfaceSnow.mul( smoothstep( 8.25, 9.65, edge ) ).mul( .92 ) ) );
		diffuseColor.rgb.mulAssign( ground );
		roughnessFactor.assign( clamp( sub( .92, surfaceWetness.mul( earthBand ).mul( .22 ) ).add( shoulderNoise.sub( .5 ).mul( .12 ) ), .62, 1. ) );
		const shoulderFootprint = (max( length( dFdx( p ) ), length( dFdy( p ) ) )).toVar();
		const shoulderRelief = (surfaceNoise( p.mul( 14. ) ).sub( .5 ).mul( .009 ).mul( sub( 1., smoothstep( .03, .16, shoulderFootprint ) ) ).add( surfaceNoise( p.mul( 3.1 ) ).sub( .5 ).mul( .024 ) )).toVar();
		normal.assign( terrainRelief( normal, vViewPosition.negate(), shoulderRelief ) );

		return SurfaceResult( diffuseColor, normal, roughnessFactor, material.get('clearcoat'), material.get('clearcoatRoughness'), clearcoatNormal );

 })();
}
