// Native TSL version of the existing bounded aoBlur pass. WebGPU depth is 0..1.
import {sub, vec4, Fn, vec2, varying, reference, float, int, select, abs, add, exp, Loop, max} from 'three/tsl';
import {stageBindings} from './stage.js';
export function aoBlurStage(uniforms){
 const {vUv,gl_FragCoord,tAO,texel}=stageBindings(uniforms,{"tAO":"sampler2D","texel":"vec2"});

	const nativeClip = /*@__PURE__*/ Fn( ( [ q, depth ] ) => {

		return vec4( q.x.mul( 2. ).sub( 1. ), sub( 1., q.y.mul( 2. ) ), depth, 1. );

	}, { q: 'vec2', depth: 'float', return: 'vec4' } );

	const nativeScreen = /*@__PURE__*/ Fn( ( [ clip ] ) => {

		return vec2( clip.x.div( clip.w ).mul( .5 ).add( .5 ), sub( .5, clip.y.div( clip.w ).mul( .5 ) ) );

	}, { clip: 'vec4', return: 'vec2' } );



	const nativeStage = /*@__PURE__*/ Fn( ( [ frameUV,frameCoordinate ] ) => {

		const result = (vec4( 0. )).toVar();
		const center = (tAO.sample( frameUV ).level(0).rg).toVar();
		const total = (float( 0. )).toVar(), sum = (float( 0. )).toVar();

		Loop( { start: int( - 1 ), end: 1, name: 'y', condition: '<=' }, ( { y } ) => {

			Loop( { start: int( - 1 ), end: 1, name: 'x', condition: '<=' }, ( { x } ) => {

				const q = (tAO.sample( frameUV.add( vec2( float( x ), float( y ) ).mul( texel ).mul( 1.5 ) ) ).level(0).rg).toVar();
				const spatial = (select( x.equal( 0 ), 2., 1. ).mul( select( y.equal( 0 ), 2., 1. ) )).toVar();
				const w = (spatial.mul( exp( abs( q.g.sub( center.g ) ).negate().div( add( .06, center.g.mul( .006 ) ) ) ) )).toVar();
				sum.addAssign( q.r.mul( w ) );
				total.addAssign( w );

			} );

		} );

		result.assign( vec4( sum.div( max( total, .0001 ) ), center.g, 0., 1. ) );

		return result;

	}, {frameUV:'vec2',frameCoordinate:'vec2',return:'vec4'} );
 return nativeStage(vUv,gl_FragCoord.xy);
}
