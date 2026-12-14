// Native port of the existing metre-scaled surface model. Geometry/collision unchanged.
import {Fn,vec2,max,min,length,mix,smoothstep,add,sub,mul,dFdx,dFdy,If,Discard,struct,positionWorld,positionView} from 'three/tsl';
import {live, noise2, pooledWater, reliefNormal} from './surface-nodes.js';
import {markingCoverage} from './road-marking-nodes.js';
import {geometryAttribute, surfaceNoise} from './terrain-sampling.js';
const SurfaceResult=struct({color:'vec4',normal:'vec3',roughness:'float',clearcoat:'float',clearcoatRoughness:'float',clearcoatNormal:'vec3'});
const Coat=struct({clearcoat:'float',clearcoatRoughness:'float'});
const terrainRelief=(n,eye,h)=>reliefNormal(n,h);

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
		const wear = (mix( .5, surfaceNoise( vSurfaceWorld.xz.mul( 38. ) ), paintAA )).toVar();
		const paintPatch = (surfaceNoise( vSurfaceWorld.xz.mul( vec2( 1.2, .7 ) ).add( 27. ) )).toVar(), paintChips = (mix( .5, surfaceNoise( vSurfaceWorld.xz.mul( vec2( 17., 6. ) ) ), paintAA )).toVar();
		const paintEdge = (min( vStripeSpan.x, vStripeSpan.y.sub( vStripeSpan.x ) )).toVar();
        // Oxidation breaks up whole sections as well as the paint edges.
        // Fade the fine holes before the dash becomes a subpixel target.
        const flakes=noise2(vSurfaceWorld.xz.mul(5.4).add(3.7)).mul(.68).add(wear.mul(.32));
        const missing=smoothstep(.42,.68,paintChips).mul(smoothstep(.27,.61,paintPatch));
        const paintMissing=max(missing,smoothstep(.51,.76,flakes.mul(.67).add(paintPatch.mul(.33)))).toVar();
		const paintFray = (add( .004, paintPatch.mul( .018 ) ).add( paintChips.mul( .008 ) ).mul( sub( 1., smoothstep( .02, .14, paintFootprint ) ) )).toVar();

		If( paintAA.greaterThan( .3 ).and( paintMissing.greaterThan( .36 ).and( wear.greaterThan( .22 ) ).or( vStripeSpan.y.greaterThan( 0. ).and( paintEdge.lessThan( paintFray ) ) ) ), () => {

			Discard();

		} );

		const paintWater = (pooledWater( vSurfaceWorld.xz, surfaceWetness, surfaceSnow )).toVar();
		diffuseColor.rgb.mulAssign( add( .39, mul( .38, paintPatch ) ).mul( add( .84, mul( .16, wear ) ) ).mul( sub( 1., paintMissing.mul( .77 ) ) ) );
		diffuseColor.rgb.mulAssign( sub( 1., surfaceWetness.mul( .08 ) ).sub( paintWater.mul( .12 ) ) );
		roughnessFactor.assign( mix( .82, .16, paintWater ).mul( sub( 1., surfaceSnow ) ).add( surfaceSnow.mul( .95 ) ) );
		normal.assign( terrainRelief( normal, vViewPosition.negate(), wear.mul( .0018 ).add( paintChips.mul( .0012 ) ).mul( paintAA ).mul( sub( 1., paintWater ) ) ) );

		diffuseColor.a.mulAssign( markingCoverage().mul(sub(1.,paintMissing.mul(.38))) );
		return SurfaceResult( diffuseColor, normal, roughnessFactor, material.get('clearcoat'), material.get('clearcoatRoughness'), clearcoatNormal );

 })();
}
