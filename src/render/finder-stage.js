// Native TSL version of the existing bounded finder pass. WebGPU depth is 0..1.
import {sub, vec4, Fn, vec2, reference, varying, dot, clamp, length, float, cos, sin, sqrt, Loop, uv, abs, atan, mul, min, smoothstep, exp, pow, vec3, mix, max} from 'three/tsl';
import {stageBindings} from './stage.js';
export function finderStage(uniforms){
 const {vUv,gl_FragCoord,hardware,texel,focusPoint,frame}=stageBindings(uniforms,{"hardware":"sampler2D","texel":"vec2","focusPoint":"vec2","frame":"vec4"});

	const nativeClip = /*@__PURE__*/ Fn( ( [ q, depth ] ) => {

		return vec4( q.x.mul( 2. ).sub( 1. ), sub( 1., q.y.mul( 2. ) ), depth, 1. );

	}, { q: 'vec2', depth: 'float', return: 'vec4' } );

	const nativeScreen = /*@__PURE__*/ Fn( ( [ clip ] ) => {

		return vec2( clip.x.div( clip.w ).mul( .5 ).add( .5 ), sub( .5, clip.y.div( clip.w ).mul( .5 ) ) );

	}, { clip: 'vec4', return: 'vec2' } );





	const segment = /*@__PURE__*/ Fn( ( [ p, a, b ] ) => {

		const v = (b.sub( a )).toVar();

		return length( p.sub( a ).sub( v.mul( clamp( dot( p.sub( a ), v ).div( dot( v, v ) ), 0., 1. ) ) ) );

	}, { p: 'vec2', a: 'vec2', b: 'vec2', return: 'float' } );

	const nativeStage = /*@__PURE__*/ Fn( ( [ frameUV,frameCoordinate ] ) => {

		const result = (vec4( 0. )).toVar();

		// Hardware is close to the eye, far outside the optical focus plane.

		const body = (hardware.sample( frameUV ).level(0).mul( .18 )).toVar();

		Loop( 12, ( { i } ) => {

			const a = (float( i ).mul( 2.39996323 )).toVar();
			const d = (vec2( cos( a ), sin( a ) ).mul( sqrt( float( i ).add( .5 ).div( 12. ) ) ).mul( texel ).mul( 5.5 )).toVar();
			body.addAssign( hardware.sample( frameUV.add( d ) ).level(0).mul( .82 / 12. ) );

		} );

		const uv = (frameUV.sub( frame.xy ).div( frame.zw )).toVar(), q = (uv.sub( .5 )).toVar();

		// Fine warm brightlines etched into the focusing screen, in sensor space.

		const p = (vec2( abs( q.x ), abs( q.y ) )).toVar();
		const mark = (float( 1. )).toVar();
		const fp = (uv.sub( focusPoint ).mul( vec2( 1.333333, 1. ) )).toVar();
		const angle = (clamp( atan( abs( fp.y ), fp.x ), .27, 2.87159265 )).toVar();
		const focusRing = (length( vec2( fp.x, abs( fp.y ) ).sub( mul( .020, vec2( cos( angle ), sin( angle ) ) ) ) )).toVar();
		mark.assign( min( mark, focusRing ) );
		const core = (sub( 1., smoothstep( .0006, .0018, mark ) )).toVar();
		const halo = (exp( mark.negate().mul( mark ).div( .00003 ) ).mul( .025 ).add( exp( mark.negate().mul( mark ).div( .00018 ) ).mul( .006 ) )).toVar();

		// Weak offset ghosts, not perfectly registered digital lines.

		const gp = (fp.sub( vec2( .003, - .001 ) )).toVar();
		const ga = (clamp( atan( abs( gp.y ), gp.x ), .27, 2.87159265 )).toVar();
		const gd = (length( vec2( gp.x, abs( gp.y ) ).sub( mul( .020, vec2( cos( ga ), sin( ga ) ) ) ) )).toVar();
		const ghost = (exp( pow( gd.div( .003 ), 2. ).negate() ).mul( .006 )).toVar();
		const amber = (vec3( .72, .61, .39 )).toVar();
		const marks = (min( .62, core.mul( .58 ).add( halo ).add( ghost ) )).toVar();

		// Soft internal prism reflections straddle the aperture, like real glass.

		const left = (exp( pow( q.x.add( .50 ).div( .075 ), 2. ).negate() )).toVar(), right = (exp( pow( q.x.sub( .51 ).div( .066 ), 2. ).negate() )).toVar();
		const blue = (left.mul( .8 ).add( right ).mul( exp( pow( q.y.sub( .29 ).div( .25 ), 2. ).negate() ) )).toVar();
		const warm = (left.add( right.mul( .7 ) ).mul( exp( pow( q.y.sub( .20 ).div( .048 ), 2. ).negate() ) )).toVar();
		const rim = (exp( pow( q.y.add( .49 ).div( .032 ), 2. ).negate() ).mul( exp( pow( q.x.div( .44 ), 4. ).negate() ) )).toVar();
		const reflection = (clamp( blue.mul( .055 ).add( warm.mul( .06 ) ).add( rim.mul( .07 ) ), 0., .16 )).toVar();
		const reflected = (vec3( .16, .35, .70 ).mul( blue ).mul( .045 ).add( vec3( .90, .22, .035 ).mul( warm ).mul( .05 ) ).add( vec3( .38, .49, .56 ).mul( rim ).mul( .07 ) )).toVar();
		const premult = (body.rgb.mul( .38 ).add( reflected )).toVar();
		const alpha = (body.a.add( sub( 1., body.a ).mul( reflection ) )).toVar();
		premult.assign( mix( premult, amber, marks ) );
		alpha.assign( alpha.add( sub( 1., alpha ).mul( marks ) ) );
		result.assign( vec4( premult.div( max( alpha, .0001 ) ), alpha ) );

		return result;

	}, {frameUV:'vec2',frameCoordinate:'vec2',return:'vec4'} );
 return nativeStage(vUv,gl_FragCoord.xy);
}
