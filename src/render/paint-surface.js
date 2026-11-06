// Native port of the existing metre-scaled surface model. Geometry/collision unchanged.
import {Fn,vec2,vec3,vec4,float,mat2,mat3,fract,floor,sin,cos,exp,pow,dot,abs,max,min,length,distance,normalize,mix,smoothstep,step,select,add,sub,mul,clamp,dFdx,dFdy,If,Discard,property,struct,texture,uv,positionWorld,positionView,normalWorldGeometry} from 'three/tsl';
import {live,noise2 as wetNoise,pooledWater,roadRepair,rainRipple,reliefNormal,projectedNormal} from './surface-nodes.js';
import {geometryAttribute,surfaceNoise,terrainSample,asphaltCoordinates,asphaltRead,weatheredRock,ecologyFields} from './terrain-sampling.js';
const SurfaceResult=struct({color:'vec4',normal:'vec3',roughness:'float',clearcoat:'float',clearcoatRoughness:'float',clearcoatNormal:'vec3'});
const Coat=struct({clearcoat:'float',clearcoatRoughness:'float'});
const terrainRelief=(n,eye,h)=>reliefNormal(n,h),weatheredReliefNormal=terrainRelief;
const nativeRoadNormal=n=>projectedNormal(normalize(n).mul(.5).add(.5),positionWorld,normalWorldGeometry,1);

export function paintSurface(u,baseColor,baseNormal,baseRoughness,nonPerturbedNormal,viewMatrix,normalScale,cameraPosition){
 const vSurfaceWorld=positionWorld;
 const vViewPosition=positionView.negate();
 const vStripeSpan=geometryAttribute('stripeSpan','vec2',vec2(0));
 const surfaceWetness=live(u.surfaceWetness,'float');
 const surfaceSnow=live(u.surfaceSnow,'float');
 return Fn(()=>{
		const diffuseColor = (baseColor).toVar();
		const normal = (baseNormal).toVar();
		const roughnessFactor = (baseRoughness).toVar();
		const clearcoatNormal = (baseNormal).toVar();
		const material = (Coat( 0., .2 )).toVar();
		const paintFootprint = (max( length( dFdx( vSurfaceWorld.xz ) ), length( dFdy( vSurfaceWorld.xz ) ) )).toVar();
		const paintAA = (sub( 1., smoothstep( .02, .12, paintFootprint ) )).toVar();
		const wear = (surfaceNoise( vSurfaceWorld.xz.mul( 38. ) )).toVar();
		const paintPatch = (surfaceNoise( vSurfaceWorld.xz.mul( vec2( 1.2, .7 ) ).add( 27. ) )).toVar(), paintChips = (surfaceNoise( vSurfaceWorld.xz.mul( vec2( 17., 6. ) ) )).toVar();
		const paintEdge = (min( vStripeSpan.x, vStripeSpan.y.sub( vStripeSpan.x ) )).toVar();
		const paintMissing = (smoothstep( .50, .76, paintChips ).mul( smoothstep( .38, .68, paintPatch ) )).toVar();
		const paintFray = (add( .004, paintPatch.mul( .018 ) ).add( paintChips.mul( .008 ) ).mul( sub( 1., smoothstep( .02, .14, paintFootprint ) ) )).toVar();

		If( paintAA.greaterThan( .3 ).and( paintMissing.greaterThan( .35 ).and( wear.greaterThan( .34 ) ).or( vStripeSpan.y.greaterThan( 0. ).and( paintEdge.lessThan( paintFray ) ) ) ), () => {

			Discard();

		} );

		const paintWater = (pooledWater( vSurfaceWorld.xz, surfaceWetness, surfaceSnow )).toVar();
		diffuseColor.rgb.mulAssign( add( .63, mul( .28, paintPatch ) ).mul( add( .84, mul( .16, wear ) ) ).mul( sub( 1., paintMissing.mul( .18 ) ) ) );
		diffuseColor.rgb.mulAssign( sub( 1., surfaceWetness.mul( .08 ) ).sub( paintWater.mul( .12 ) ) );
		roughnessFactor.assign( mix( .82, .16, paintWater ).mul( sub( 1., surfaceSnow ) ).add( surfaceSnow.mul( .95 ) ) );
		normal.assign( terrainRelief( normal, vViewPosition.negate(), wear.mul( .0018 ).add( paintChips.mul( .0012 ) ).mul( paintAA ).mul( sub( 1., paintWater ) ) ) );

		return SurfaceResult( diffuseColor, normal, roughnessFactor, material.get('clearcoat'), material.get('clearcoatRoughness'), clearcoatNormal );

 })();
}
