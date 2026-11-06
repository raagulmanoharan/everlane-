// Native TSL version of the existing bounded volumeBlur pass. WebGPU depth is 0..1.
import {sub, vec4, Fn, vec2, varying, reference, max, float, int, div, clamp, select, abs, add, exp, Loop} from 'three/tsl';
import {stageBindings} from './stage.js';
export function volumeBlurStage(uniforms){
 const {vUv,gl_FragCoord,tFog,tDepth,size,near,far}=stageBindings(uniforms,{"tFog":"sampler2D","tDepth":"sampler2D","size":"vec2","near":"float","far":"float"});

	const nativeClip = /*@__PURE__*/ Fn( ( [ q, depth ] ) => {

		return vec4( q.x.mul( 2. ).sub( 1. ), sub( 1., q.y.mul( 2. ) ), depth, 1. );

	}, { q: 'vec2', depth: 'float', return: 'vec4' } );

	const nativeScreen = /*@__PURE__*/ Fn( ( [ clip ] ) => {

		return vec2( clip.x.div( clip.w ).mul( .5 ).add( .5 ), sub( .5, clip.y.div( clip.w ).mul( .5 ) ) );

	}, { clip: 'vec4', return: 'vec2' } );




	const viewDepth = /*@__PURE__*/ Fn( ( [ uv ] ) => {

		const d = (tDepth.sample( uv ).level(0).r).toVar();

		return near.mul( far ).div( max( .000001, far.sub( d.mul( far.sub( near ) ) ) ) );

	}, { uv: 'vec2', return: 'float' } );

	const nativeStage = /*@__PURE__*/ Fn( ( [ frameUV,frameCoordinate ] ) => {

		const result = (vec4( 0. )).toVar();
		const z = (viewDepth( frameUV )).toVar(), total = (float( 0. )).toVar();
		const sum = (vec4( 0. )).toVar();

		Loop( { start: int( - 1 ), end: 1, name: 'y', condition: '<=' }, ( { y } ) => {

			Loop( { start: int( - 1 ), end: 1, name: 'x', condition: '<=' }, ( { x } ) => {

				const uv = (clamp( frameUV.add( vec2( float( x ), float( y ) ).div( size ) ), div( .5, size ), sub( 1., div( .5, size ) ) )).toVar();
				const spatial = (select( x.equal( 0 ), 2., 1. ).mul( select( y.equal( 0 ), 2., 1. ) )).toVar();
				const w = (spatial.mul( exp( abs( viewDepth( uv ).sub( z ) ).negate().div( add( .1, z.mul( .04 ) ) ) ) )).toVar();
				sum.addAssign( tFog.sample( uv ).level(0).mul( w ) );
				total.addAssign( w );

			} );

		} );

		result.assign( sum.div( max( total, .0001 ) ) );

		return result;

	}, {frameUV:'vec2',frameCoordinate:'vec2',return:'vec4'} );
 return nativeStage(vUv,gl_FragCoord.xy);
}
