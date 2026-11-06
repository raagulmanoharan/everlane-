// Native TSL version of the existing bounded ao pass. WebGPU depth is 0..1.
import {sub, vec4, Fn, vec2, varying, reference, min, If, floor, max, abs, select, cross, dot, inverseSqrt, sin, fract, float, cos, sqrt, lessThan, any, greaterThan, Continue, smoothstep, Loop, exp, clamp} from 'three/tsl';
import {stageBindings} from './stage.js';
export function aoStage(uniforms){
 const {vUv,gl_FragCoord,sourceSize,targetSize,projectionScale,radius,worldRadius,fogDensity,tDepth,inverseProjection}=stageBindings(uniforms,{"sourceSize":"vec2","targetSize":"vec2","projectionScale":"float","radius":"float","worldRadius":"float","fogDensity":"float","tDepth":"sampler2D","inverseProjection":"mat4"});

	const nativeClip = /*@__PURE__*/ Fn( ( [ q, depth ] ) => {

		return vec4( q.x.mul( 2. ).sub( 1. ), sub( 1., q.y.mul( 2. ) ), depth, 1. );

	}, { q: 'vec2', depth: 'float', return: 'vec4' } );

	const nativeScreen = /*@__PURE__*/ Fn( ( [ clip ] ) => {

		return vec2( clip.x.div( clip.w ).mul( .5 ).add( .5 ), sub( .5, clip.y.div( clip.w ).mul( .5 ) ) );

	}, { clip: 'vec4', return: 'vec2' } );





	const positionAt = /*@__PURE__*/ Fn( ( [ uv ] ) => {

		const d = (tDepth.sample( uv ).level(0).r).toVar();
		const p = (inverseProjection.mul( nativeClip( uv, d ) )).toVar();

		return p.xyz.div( p.w );

	}, { uv: 'vec2', return: 'vec3' } );

	const nativeStage = /*@__PURE__*/ Fn( ( [ frameUV,frameCoordinate ] ) => {

		const result = (vec4( 0. )).toVar();
		const p = (positionAt( frameUV )).toVar();
		const z = (p.z.negate()).toVar();

		// Leave the cabin, sky and fog untouched. No long-distance depth noise.

		If( z.lessThan( .8 ).or( z.greaterThan( 180. ) ), () => {

			result.assign( vec4( 0., min( z, 60000. ), 0., 1. ) );

			return result;

		} );

		// Wider depth derivatives resist precision noise on distant roads and walls.

		const pixel = (max( 2., floor( z.div( 30. ) ) ).div( sourceSize )).toVar();
		const left = (positionAt( frameUV.sub( vec2( pixel.x, 0. ) ) )).toVar(), right = (positionAt( frameUV.add( vec2( pixel.x, 0. ) ) )).toVar();
		const down = (positionAt( frameUV.sub( vec2( 0., pixel.y ) ) )).toVar(), up = (positionAt( frameUV.add( vec2( 0., pixel.y ) ) )).toVar();

		// Choose the neighbour on the same surface at object silhouettes.

		const dx = (select( abs( p.z.sub( left.z ) ).lessThan( abs( right.z.sub( p.z ) ) ), p.sub( left ), right.sub( p ) )).toVar();
		const dy = (select( abs( p.z.sub( down.z ) ).lessThan( abs( up.z.sub( p.z ) ) ), p.sub( down ), up.sub( p ) )).toVar();
		const n = (cross( dx, dy )).toVar();
		n.mulAssign( inverseSqrt( max( dot( n, n ), 1.e-12 ) ) );

		If( dot( n, p.negate() ).lessThan( 0. ), () => {

			n.assign( n.negate() );

		} );

		const cell = (floor( frameUV.mul( targetSize ) )).toVar();
		const rotation = (fract( sin( dot( cell, vec2( 12.9898, 78.233 ) ) ).mul( 43758.5453 ) ).mul( 6.2831853 )).toVar();
		const contact = (float( 0. )).toVar(), shelter = (float( 0. )).toVar();

		Loop( 12, ( { i } ) => {

			// Keep twelve taps: eight small contacts and four broader environmental
			// samples for foundations, tree clusters, verges and retaining walls.

			const broad = (i.greaterThanEqual( 8 )).toVar();
			const f = (float( select( broad, i.sub( 8 ), i ) ).add( .5 )).toVar();
			const span = (select( broad, worldRadius, radius )).toVar(), angle = (float( i ).mul( 2.39996323 ).add( rotation )).toVar();
			const pixels = (min( 64., span.mul( projectionScale ).mul( targetSize.y ).div( max( z, .8 ) ) )).toVar();
			const uv = (frameUV.add( vec2( cos( angle ), sin( angle ) ).mul( sqrt( f.div( select( broad, 4., 8. ) ) ) ).mul( pixels ).div( targetSize ) )).toVar();

			If( any( lessThan( uv, vec2( 0. ) ) ).or( any( greaterThan( uv, vec2( 1. ) ) ) ), () => {

				Continue();

			} );

			const delta = (positionAt( uv ).sub( p )).toVar();
			const d2 = (dot( delta, delta )).toVar();
			const bias = (select( broad, .10, .035 ).add( max( 0., z.sub( 30. ) ).mul( .001 ) )).toVar();
			const horizon = (max( dot( n, delta ).sub( bias ), 0. ).mul( inverseSqrt( max( d2, .0001 ) ) )).toVar();
			const amount = (horizon.mul( sub( 1., smoothstep( span.mul( .25 ), span, sqrt( d2 ) ) ) )).toVar();

			If( broad, () => {

				shelter.addAssign( amount );

			} ).Else( () => {

				contact.addAssign( amount );

			} );

		} );

		const fade = (smoothstep( .8, 1.8, z ).mul( sub( 1., smoothstep( 65., 180., z ) ) )).toVar();

		// The whole scene participates, but fog conceals occlusion naturally.

		fade.mulAssign( exp( fogDensity.negate().mul( fogDensity ).mul( z ).mul( z ) ) );
		result.assign( vec4( clamp( contact.div( 8. ).mul( 2.1 ).add( shelter.div( 4. ) ), 0., 1. ).mul( fade ), z, 0., 1. ) );

		return result;

	}, {frameUV:'vec2',frameCoordinate:'vec2',return:'vec4'} );
 return nativeStage(vUv,gl_FragCoord.xy);
}
