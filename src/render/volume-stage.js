// Native TSL version of the existing bounded volume pass. WebGPU depth is 0..1.
import {screenCoordinate, vec3, sub, vec4, Fn, vec2, max, exp, add, mul, pow, lessThan, any, greaterThan, If, length, smoothstep, dot, sin, distance, abs, mix, Continue, select, Loop, float, min, normalize, fract, Break} from 'three/tsl';
import {VOLUME_FOG_BUDGET,FOG_FALLOFF} from '../volume-medium.js';
import {dippedBeam} from './low-beam.js';
import {stageBindings} from './stage.js';

// volumePhase integrates to 4π. Use a wet aerosol albedo of 0.9 for
// the fitted headlights and regularise the near field over one car length.
const beamScatter=.9/(4*Math.PI),beamSoftening=4.5*4.5;

export function volumeStage(uniforms){
 const {vUv,tDepth,sunShadow,inverseProjection,cameraWorld,shadowMatrix,eye,fogColor,sunDirection,sunColor,fogDensity,hillCloud,shadowEnabled,flash,daylight,surfaceMist,lampPosition,lampDirection,lampColor,beamUp,densityMap,clock,gustGround,gustRegion,gustFlow,gustAmounts}=stageBindings(uniforms,{"tDepth":"sampler2D","sunShadow":"sampler2D","inverseProjection":"mat4","cameraWorld":"mat4","shadowMatrix":"mat4","eye":"vec3","fogColor":"vec3","sunDirection":"vec3","sunColor":"vec3","fogDensity":"float","hillCloud":"vec4","shadowEnabled":"float","flash":"float","daylight":"float","surfaceMist":"vec3","lampPosition":"vec4","lampDirection":"vec4","lampColor":"vec4","beamUp":"vec3","densityMap":"sampler3D","clock":"float","gustGround":"sampler2D","gustRegion":"vec4","gustFlow":"vec2","gustAmounts":"vec2"});


	const nativeClip = /*@__PURE__*/ Fn( ( [ q, depth ] ) => {

		return vec4( q.x.mul( 2. ).sub( 1. ), sub( 1., q.y.mul( 2. ) ), depth, 1. );

	}, { q: 'vec2', depth: 'float', return: 'vec4' } );


	const volumeGrain = /*@__PURE__*/ Fn( ( [ positionRay, scale ] ) => {

		const wind = (vec3( clock.mul( .85 ), 0., clock.mul( .27 ) )).toVar();
		const q = (positionRay.add( wind ).mul( scale )).toVar();
		const a = (densityMap.sample( q ).level(0).r.add( .5 )).toVar();
		const b = (densityMap.sample( q.mul( .5 ).add( vec3( .31, .07, .73 ) ) ).level(0).r.add( .5 )).toVar();


		return a.mul( b );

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

		// An advected inversion layer pools in hollows. Use the same volume
		// noise for its altitude, density and the gust ribbons below it.
		const bank = volumeGrain( p, vec3( .0032, .009, .0046 ) ).toVar();
		const h = p.y.sub( surfaceMist.z ).toVar();
		const inversion = bank.sub( 1. ).mul( 22. ).add( 4. ).toVar();
		const valley = exp( max( h, 0. ).mul( -1 / 33 ) ).toVar();
		const ribbon = exp( abs( h.sub( inversion ) ).mul( -1 / 6.5 ) ).mul( surfaceMist.x );
		const broken = smoothstep( .68, 1.33, bank );
		// Low suspended water picks up diffuse skylight. Weight by the local
		// advected layer, leaving the nearby road and upper slopes clear.
		const density = valley.mul( broken.mul( .33 ).add( .17 ) )
			.add( ribbon.mul( broken.mul( .62 ).add( .11 ) ) )
			.add( smoothstep( 0., 32., h.negate() ).mul( .36 ) );
		// Keep the first few car lengths clear. The distant valley still
		// carries the weather, while dust and headlight scatter stay local.
		const air = smoothstep( 8., 115., distance ).mul( .91 ).add( .135 );
		// Taper the local bank beyond the road. The continuous county haze
		// still integrates all the way to the far terrain and sky.
		const highRay = smoothstep( .014, .128, p.y.sub( eye.y ).div( max( 1., distance ) ) );
		const reach = mix( 1., .19, smoothstep( 78., 350., distance ) )
			.mul( sub( 1., highRay.mul( .69 ) ) );
		const extinction = fogDensity.mul( density ).mul( air ).mul( reach ).mul( exp( distance.mul( -1 / FOG_FALLOFF ) ) ).toVar();
		// Integrate the cloud only along the portion of the ray inside it.
		// Reuse the advected 3D grain and the existing depth and lighting taps.
		If( hillCloud.z.greaterThan( 0. ), () => {
			const center = hillCloud.x.add( bank.sub( 1. ).mul( hillCloud.w ) );
			const edge = abs( p.y.sub( center ) ).div( hillCloud.y );
			const layer = sub( 1., smoothstep( .44, 1.54, edge ) );
			const veil = smoothstep( 5., 54., distance ).mul( .75 ).add( .25 );
			extinction.addAssign( layer.mul( hillCloud.z ).mul( broken.mul( .74 ).add( .62 ) ).mul( veil ) );
		} );
		return extinction.add( gustMedium( p, eye, bank ) );

	}, { p: 'vec3', distance: 'float', return: 'float' } );

	const sunVisibility = /*@__PURE__*/ Fn( ( [ p ] ) => {

		If( shadowEnabled.lessThanEqual( 0. ), () => {

			return 1.;

		} );

		const q = (shadowMatrix.mul( vec4( p, 1. ) )).toVar();
		q.xyz.divAssign( q.w );

		If( any( lessThan( q.xyz, vec3( 0. ) ) ).or( any( greaterThan( q.xyz, vec3( 1. ) ) ) ), () => {

			return 1.;

		} );

		if(uniforms.compareSun)return mix(1,sunShadow.sample(q.xy).compare(q.z.sub(.00075)),shadowEnabled);
		const stored = (sunShadow.sample( q.xy ).level(0).r).toVar();

		// Fade the solar occlusion of mist through twilight. Below the
		// horizon the previous map cannot describe the moving fog.
		return mix( 1., smoothstep( q.z.sub( .002 ), q.z.add( .0005 ), stored ), shadowEnabled );

	}, { p: 'vec3', return: 'float' } );

	const lighting = /*@__PURE__*/ Fn( ( [ p, ray ] ) => {

		const visibility = (sunVisibility( p )).toVar();
		const skyAccess = (smoothstep( 2., 65., p.y.sub( surfaceMist.z ) )).toVar();
		const lowLight = daylight.mul( surfaceMist.x ).mul( sub( 1., smoothstep( 4., 22., abs( p.y.sub( surfaceMist.z ) ) ) ) );
		const result = (fogColor.mul( mix( vec3( 1. ), vec3( .99, .96, .92 ), daylight ) ).mul( mix( mix( .68, .46, daylight ), .80, skyAccess ).add( lowLight.mul( .46 ) ).mul( add( .72, mul( .28, visibility ) ) ).add( flash.mul( .24 ) ) )).toVar();
		result.addAssign( sunColor.mul( visibility ).mul( volumePhase( dot( ray, sunDirection ), .43 ) ).mul( .026 ) );

		Loop( { start: 0, end: 6, name: 'j' }, ( { j } ) => {

			const source = (lampPosition.element( j )).toVar();

			// The CPU packs active lights into the leading slots.
			If( source.w.lessThanEqual( 0. ), () => {

				Break();

			} );

			const delta = (p.sub( source.xyz )).toVar();
			const r2 = dot( delta, delta ).toVar();
			If( r2.greaterThanEqual( source.w.mul( source.w ) ), () => { Continue(); } );
			const r = max( r2, .0025 ).sqrt().toVar();
			const cutoff = (pow( max( 0., sub( 1., pow( r.div( source.w ), 4. ) ) ), 2. )).toVar();
			const lamp = lampColor.element( j ).toVar();
			const axis = lampDirection.element( j ).toVar();
			const incoming = delta.div( r ).toVar();
			const forward = dot( incoming, axis.xyz ).toVar();
			const cone = float( 0. ).toVar();
			const dipped = lamp.w.lessThan( 0. );
			If( dipped, () => {
				If( forward.lessThan( axis.w ), () => { Continue(); } );
				cone.assign( dippedBeam( forward, dot( incoming, beamUp ) ) );
			} ).Else( () => {
				cone.assign( select( axis.w.lessThan( 0. ), 1., smoothstep( axis.w, lamp.w, forward ) ) );
			} );

			// Same source positions, aperture and inverse-square falloff as surface
			// lighting. No new lights, shadow maps or geometry renders are allocated.
			// Incoming photons travel source -> sample; outgoing photons travel
			// sample -> camera (-ray). Reversing this creates a white headlamp wall.

			// Limit the nearest scattering sample at each bright lens. Keep
			// the surrounding practical lights at their original calibration.
			const attenuation = select( dipped, beamScatter, .008 ).div( max( r2, .0025 ).add( select( dipped, beamSoftening, 1. ) ) );
			const phase = volumePhase( dot( ray, incoming ).negate(), .32 );
			result.addAssign( lamp.rgb.mul( cutoff ).mul( cone ).mul( attenuation ).mul( phase ) );

		} );

		return result;

	}, { p: 'vec3', ray: 'vec3', return: 'vec3' } );

	const nativeStage = /*@__PURE__*/ Fn( ( [ frameUV,frameCoordinate ] ) => {

		const result = (vec4( 0. )).toVar();
		const depth = (tDepth.sample( frameUV ).level(0).r).toVar();
		const hit = (inverseProjection.mul( nativeClip( frameUV, depth ) )).toVar();
		const viewHit = (hit.xyz.div( hit.w )).toVar();
		const end = (min( length( viewHit ), float( VOLUME_FOG_BUDGET.range ) )).toVar();
		const ray = (normalize( cameraWorld.mul( vec4( normalize( viewHit ), 0. ) ).xyz )).toVar();
		const transmission = (float( 1. )).toVar();
		const scattered = (vec3( 0. )).toVar();

		// Fixed spatial jitter avoids bands without temporal noise/ghosting.

		const jitter = (add( .40, mul( .20, fract( mul( 52.9829189, fract( dot( frameCoordinate, vec2( .06711056, .00583715 ) ) ) ) ) ) )).toVar();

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
 return nativeStage(vUv,screenCoordinate);
}
