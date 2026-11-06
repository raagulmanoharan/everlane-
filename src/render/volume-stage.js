// Native TSL version of the existing bounded volume pass. WebGPU depth is 0..1.
import {screenCoordinate, vec3, sub, vec4, Fn, vec2, varying, reference, max, exp, add, mul, pow, lessThan, any, greaterThan, If, length, smoothstep, dot, sin, distance, abs, mix, Continue, select, Loop, float, min, normalize, fract, Break} from 'three/tsl';
import {stageBindings} from './stage.js';
export function volumeStage(uniforms){
 const {vUv,gl_FragCoord,tDepth,sunShadow,inverseProjection,cameraWorld,shadowMatrix,eye,fogColor,sunDirection,sunColor,fogDensity,shadowEnabled,flash,daylight,surfaceMist,lampPosition,lampDirection,lampColor,densityMap,clock,gustGround,gustRegion,gustFlow,gustAmounts}=stageBindings(uniforms,{"tDepth":"sampler2D","sunShadow":"sampler2D","inverseProjection":"mat4","cameraWorld":"mat4","shadowMatrix":"mat4","eye":"vec3","fogColor":"vec3","sunDirection":"vec3","sunColor":"vec3","fogDensity":"float","shadowEnabled":"float","flash":"float","daylight":"float","surfaceMist":"vec3","lampPosition":"vec4","lampDirection":"vec4","lampColor":"vec4","densityMap":"sampler3D","clock":"float","gustGround":"sampler2D","gustRegion":"vec4","gustFlow":"vec2","gustAmounts":"vec2"});

	// Polyfills


	const nativeClip = /*@__PURE__*/ Fn( ( [ q, depth ] ) => {

		return vec4( q.x.mul( 2. ).sub( 1. ), sub( 1., q.y.mul( 2. ) ), depth, 1. );

	}, { q: 'vec2', depth: 'float', return: 'vec4' } );

	const nativeScreen = /*@__PURE__*/ Fn( ( [ clip ] ) => {

		return vec2( clip.x.div( clip.w ).mul( .5 ).add( .5 ), sub( .5, clip.y.div( clip.w ).mul( .5 ) ) );

	}, { clip: 'vec4', return: 'vec2' } );









	// The example multiplies three advected octaves. Sampling the same seeded
	// periodic volume keeps clouds and mist coherent without rebuilding textures.

	const volumeGrain = /*@__PURE__*/ Fn( ( [ positionRay, scale ] ) => {

		const wind = (vec3( clock.mul( .85 ), 0., clock.mul( .27 ) )).toVar();
		const q = (positionRay.add( wind ).mul( scale )).toVar();
		const a = (densityMap.sample( q ).level(0).r.add( .5 )).toVar();
		const b = (densityMap.sample( q.mul( .5 ).add( vec3( .31, .07, .73 ) ) ).level(0).r.add( .5 )).toVar();
		const c = (densityMap.sample( positionRay.add( wind.mul( 1.7 ) ).mul( scale ).mul( .2 ).add( vec3( .17, .41, .23 ) ) ).level(0).r.add( .5 )).toVar();

		return a.mul( b ).mul( c );

	}, { positionRay: 'vec3', scale: 'vec3', return: 'float' } );

	const volumeTransmission = /*@__PURE__*/ Fn( ( [ extinction, distance ] ) => {

		return exp( max( extinction, 0. ).negate().mul( max( distance, 0. ) ) );

	}, { extinction: 'float', distance: 'float', return: 'float' } );

	const volumePhase = /*@__PURE__*/ Fn( ( [ cosine, anisotropy ] ) => {

		const g2 = (anisotropy.mul( anisotropy )).toVar();

		return sub( 1., g2 ).div( pow( max( .04, add( 1., g2 ).sub( mul( 2., anisotropy ).mul( cosine ) ) ), 1.5 ) );

	}, { cosine: 'float', anisotropy: 'float', return: 'float' } );




	const gustSurface = /*@__PURE__*/ Fn( ( [ p ] ) => {

		const uv = (p.sub( gustRegion.xy ).div( max( gustRegion.z, 1. ) )).toVar();

		If( any( lessThan( uv, vec2( 0. ) ) ).or( any( greaterThan( uv, vec2( 1. ) ) ) ), () => {

			return vec4( 0. );

		} );

		const ground = (gustGround.sample( uv ).level(0)).toVar();
		ground.r.divAssign( max( ground.a, .001 ) );

		return ground;

	}, { p: 'vec2', return: 'vec4' } );

	const gustMedium = /*@__PURE__*/ Fn( ( [ p, eye, bank ] ) => {

		If( gustAmounts.x.add( gustAmounts.y ).lessThan( .0001 ), () => {

			return 0.;

		} );

		const center = (gustRegion.xy.add( gustRegion.z.mul( .5 ) )).toVar();
		const edge = (sub( 1., smoothstep( 22., 36., length( p.xz.sub( center ) ) ) )).toVar();

		If( edge.lessThan( .001 ), () => {

			return 0.;

		} );

		const ground = (gustSurface( p.xz )).toVar();
		const h = (p.y.sub( ground.r )).toVar();

		If( h.lessThan( - .3 ).or( h.greaterThan( 4. ) ), () => {

			return 0.;

		} );

		const source = (gustSurface( p.xz.sub( vec2( .916, .401 ).mul( 7. ) ) )).toVar();
		const outdoor = (ground.b.mul( smoothstep( .65, 1., ground.a ) )).toVar();

		// Wide, broken ribbons with a low, soft vertical profile. Source masking
		// allows dust to drift off a shoulder onto the road without emitting asphalt.

		const q = (p.xz.sub( gustFlow )).toVar();
		const ribbon = (add( .5, mul( .5, sin( dot( q, vec2( .16, .29 ) ).add( bank.mul( 5.5 ) ).add( h.mul( 1.7 ) ) ) ) )).toVar();
		const broken = (smoothstep( .30, .88, ribbon ).mul( add( .55, mul( .45, sin( q.x.mul( .08 ).sub( q.y.mul( .10 ) ).add( bank.mul( 3. ) ) ) ) ) )).toVar();
		const layer = (smoothstep( - .12, .25, h ).mul( exp( max( h.sub( .25 ), 0. ).negate().div( 1.0 ) ) )).toVar();
		const amount = (gustAmounts.x.mul( max( ground.g, source.g.mul( .85 ) ) ).mul( .075 ).add( gustAmounts.y.mul( .0045 ) )).toVar();

		return amount.mul( broken ).mul( layer ).mul( edge ).mul( outdoor ).mul( smoothstep( 1.8, 5., distance( p, eye ) ) );

	}, { p: 'vec3', eye: 'vec3', bank: 'float', return: 'float' } );

	const fogMedium = /*@__PURE__*/ Fn( ( [ p, distance ] ) => {

		// Broad height falloff has no camera-radius clearing or stepped ceiling.

		const relativeHeight = (p.y.sub( surfaceMist.z )).toVar();
		const valley = (exp( max( relativeHeight, 0. ).negate().div( 52. ) )).toVar();
		const bank = (volumeGrain( p, vec3( .0045, .014, .006 ) )).toVar();
		const wisps = (smoothstep( .65, 1.30, bank )).toVar();
		const low = (exp( abs( relativeHeight.sub( 2. ) ).negate().div( 13. ) ).mul( surfaceMist.x )).toVar();

		// The finite local weather bank blends into kilometre-scale aerial haze.
		// Exponential taper reaches the bounded ray end with negligible density.


		return fogDensity.mul( add( .53, mul( .75, wisps ) ) ).mul( mul( .78, valley ).add( mul( .22, low ) ) ).mul( exp( distance.negate().div( 310. ) ) ).add( gustMedium( p, eye, bank ) );

	}, { p: 'vec3', distance: 'float', return: 'float' } );

	const sunVisibility = /*@__PURE__*/ Fn( ( [ p ] ) => {

		If( shadowEnabled.lessThan( .5 ), () => {

			return 1.;

		} );

		const q = (shadowMatrix.mul( vec4( p, 1. ) )).toVar();
		q.xyz.divAssign( q.w );

		If( any( lessThan( q.xyz, vec3( 0. ) ) ).or( any( greaterThan( q.xyz, vec3( 1. ) ) ) ), () => {

			return 1.;

		} );

		const stored = (sunShadow.sample( q.xy ).level(0).r).toVar();

		return smoothstep( q.z.sub( .002 ), q.z.add( .0005 ), stored );

	}, { p: 'vec3', return: 'float' } );

	const lighting = /*@__PURE__*/ Fn( ( [ p, ray ] ) => {

		const visibility = (sunVisibility( p )).toVar();
		const skyAccess = (smoothstep( 2., 65., p.y.sub( surfaceMist.z ) )).toVar();
		const result = (fogColor.mul( mix( mix( .68, .38, daylight ), .78, skyAccess ).mul( add( .72, mul( .28, visibility ) ) ).add( flash.mul( .24 ) ) )).toVar();
		result.addAssign( sunColor.mul( visibility ).mul( volumePhase( dot( ray, sunDirection ), .25 ) ).mul( .035 ) );

		Loop( { start: 0, end: 6, name: 'j' }, ( { j } ) => {

			const source = (lampPosition.element( j )).toVar();

			If( source.w.lessThanEqual( 0. ), () => {

				Continue();

			} );

			const delta = (p.sub( source.xyz )).toVar();
			const r = (max( length( delta ), .05 )).toVar();
			const cutoff = (pow( max( 0., sub( 1., pow( r.div( source.w ), 4. ) ) ), 2. )).toVar();
			const cone = (select( lampDirection.element( j ).w.lessThan( 0. ), 1., smoothstep( lampDirection.element( j ).w, lampColor.element( j ).w, dot( delta.div( r ), lampDirection.element( j ).xyz ) ) )).toVar();

			// Same source positions, aperture and inverse-square falloff as surface
			// lighting. No new lights, shadow maps or geometry renders are allocated.
			// Incoming photons travel source -> sample; outgoing photons travel
			// sample -> camera (-ray). Reversing this creates a white headlamp wall.

			const falloff = (cutoff.mul( cone ).div( add( 1., r.mul( r ) ) ).mul( volumePhase( dot( ray, delta.div( r ) ).negate(), .32 ) )).toVar();
			result.addAssign( lampColor.element( j ).rgb.mul( falloff ).mul( .008 ) );

		} );

		return result;

	}, { p: 'vec3', ray: 'vec3', return: 'vec3' } );

	const nativeStage = /*@__PURE__*/ Fn( ( [ frameUV,frameCoordinate ] ) => {

		const result = (vec4( 0. )).toVar();
		const depth = (tDepth.sample( frameUV ).level(0).r).toVar();
		const hit = (inverseProjection.mul( nativeClip( frameUV, depth ) )).toVar();
		const viewHit = (hit.xyz.div( hit.w )).toVar();
		const end = (min( length( viewHit ), float( 900 ) )).toVar();
		const ray = (normalize( cameraWorld.mul( vec4( normalize( viewHit ), 0. ) ).xyz )).toVar();
		const transmission = (float( 1. )).toVar();
		const scattered = (vec3( 0. )).toVar();

		// Fixed spatial jitter avoids bands without temporal noise/ghosting.

		const jitter = (add( .25, mul( .5, fract( mul( 52.9829189, fract( dot( frameCoordinate, vec2( .06711056, .00583715 ) ) ) ) ) ) )).toVar();

		Loop( 24, ( { i } ) => {

			// Quadratic spacing gives close headlamps more samples than distant air.

			const a = (float( i ).div( float( 24 ) )).toVar(), b = (float( i.add( 1 ) ).div( float( 24 ) )).toVar();
			const start = (end.mul( a ).mul( a )).toVar(), finish = (end.mul( b ).mul( b )).toVar(), stepLength = (finish.sub( start )).toVar();
			const distance = (mix( start, finish, jitter )).toVar();
			const p = (eye.add( ray.mul( distance ) )).toVar();
			const falloff = (volumeTransmission( fogMedium( p, distance ), stepLength )).toVar();
			scattered.addAssign( transmission.mul( sub( 1., falloff ) ).mul( lighting( p, ray ) ) );
			transmission.mulAssign( falloff );

			If( transmission.lessThan( .012 ), () => {

				Break();

			} );

		} );

		result.assign( vec4( scattered, transmission ) );

		return result;

	}, {frameUV:'vec2',frameCoordinate:'vec2',return:'vec4'} );
 return nativeStage(vUv,gl_FragCoord.xy);
}
