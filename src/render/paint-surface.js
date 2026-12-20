// Native port of the existing metre-scaled surface model. Geometry/collision unchanged.
import {Fn,vec2,max,min,length,mix,smoothstep,add,sub,mul,dFdx,dFdy,struct,positionWorld,positionView} from 'three/tsl';
import {live, pooledWater, roadGrain, reliefNormal} from './surface-nodes.js';
import {markingCoverage} from './road-marking-nodes.js';
import {geometryAttribute, ecologyNoise} from './terrain-sampling.js';
const SurfaceResult=struct({color:'vec4',normal:'vec3',roughness:'float',clearcoat:'float',clearcoatRoughness:'float',clearcoatNormal:'vec3'});
const Coat=struct({clearcoat:'float',clearcoatRoughness:'float'});
const terrainRelief=(n,eye,h)=>reliefNormal(n,h);

export function paintSurface(u,baseColor,baseNormal,baseRoughness){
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
		// The route is 21 km from the origin. Integer lattice keys avoid losing
        // neighbouring chips to the large arguments of the sine hash.
        const wear = (mix( .5, ecologyNoise( vSurfaceWorld.xz.mul( 38. ) ), paintAA )).toVar();
		const paintPatch = (ecologyNoise( vSurfaceWorld.xz.mul( vec2( 1.2, .7 ) ).add( 27. ) )).toVar(), paintChips = (mix( .5, ecologyNoise( vSurfaceWorld.xz.mul( vec2( 17., 6. ) ) ), paintAA )).toVar();
		const paintEdge = (min( vStripeSpan.x, vStripeSpan.y.sub( vStripeSpan.x ) )).toVar();
        // A worn stripe loses pigment and chips at its edges. A hard clip of
        // low frequency wear used to erase both centre lines across a lane.
        // Filter subpixel chips before applying the strip's geometric coverage.
        const flakes=paintChips.mul(.54).add(wear.mul(.46));
        const wearMask=smoothstep(.43,.74,flakes.mul(.78).add(paintPatch.mul(.22)));
        const chipMask=smoothstep(.58,.82,paintChips).mul(smoothstep(.35,.72,paintPatch));
        const edge=vStripeSpan.y.greaterThan(0).select(sub(1.,smoothstep(.002,.028,paintEdge)),0.);
        const paintMissing=max(wearMask,chipMask).mul(.73).add(edge.mul(.27)).mul(paintAA).toVar();

		const paintWater = (pooledWater( vSurfaceWorld.xz, surfaceWetness, surfaceSnow, roadGrain(vSurfaceWorld.xz), length(vViewPosition) )).toVar();
		diffuseColor.rgb.mulAssign( add( .47, mul( .29, paintPatch ) ).mul( add( .84, mul( .16, wear ) ) ).mul( sub( 1., paintMissing.mul( .45 ) ) ) );
		diffuseColor.rgb.mulAssign( sub( 1., surfaceWetness.mul( .08 ) ).sub( paintWater.mul( .12 ) ) );
		roughnessFactor.assign( mix( .82, .16, paintWater ).mul( sub( 1., surfaceSnow ) ).add( surfaceSnow.mul( .95 ) ) );
		normal.assign( terrainRelief( normal, vViewPosition.negate(), wear.mul( .0018 ).add( paintChips.mul( .0012 ) ).mul( paintAA ).mul( sub( 1., paintWater ) ) ) );

		diffuseColor.a.mulAssign( markingCoverage().mul(sub(1.,paintMissing.mul(.86))) );
		return SurfaceResult( diffuseColor, normal, roughnessFactor, material.get('clearcoat'), material.get('clearcoatRoughness'), clearcoatNormal );

 })();
}
