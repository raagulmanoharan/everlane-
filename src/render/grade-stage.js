// Native TSL version of the existing bounded grade pass. WebGPU depth is 0..1.
import {sub, vec4, Fn, vec2, reference, varying, vec3, max, dot, mix, smoothstep, pow, clamp} from 'three/tsl';
import {stageBindings} from './stage.js';
export function gradeStage(uniforms,inputColor=null){
 const {vUv,gl_FragCoord,tDiffuse,saturation,exposure,mood,warmth,contrast}=stageBindings(uniforms,{...(inputColor?{}:{tDiffuse:"sampler2D"}),"saturation":"float","exposure":"float","mood":"float","warmth":"float","contrast":"float"});

	const nativeStage = /*@__PURE__*/ Fn( ( [ frameUV,frameCoordinate ] ) => {

		const result = (vec4( 0. )).toVar();
		const sampleColor = (inputColor??tDiffuse.sample( frameUV ).level(0)).toVar();
		const color = (max( sampleColor.rgb, vec3( 0. ) )).toVar();
		const luminance = (dot( color, vec3( .2126, .7152, .0722 ) )).toVar();
		color.assign( mix( vec3( luminance ), color, saturation ) );
		const shadows = (sub( 1., smoothstep( .015, .38, luminance ) )).toVar();
		const highlights = (smoothstep( .55, 2., luminance )).toVar();

		// A slight cool shadow bias and amber highlights, without flattening the scene.

		color.mulAssign( mix( vec3( 1. ), vec3( .97, .995, 1.025 ), shadows.mul( mood ) ) );

		// Contrast acts on luminance, preserving neutral fog and material hues.
		// Protect the dark toe and HDR highlights: raising the curve must not
		// erase night foliage, clip lamp colour, or turn haze into a hard band.

		const curveLuma = (dot( color, vec3( .2126, .7152, .0722 ) )).toVar();
		const curveWeight = (smoothstep( .003, .035, curveLuma ).mul( sub( 1., smoothstep( 1.5, 8., curveLuma ) ) )).toVar();
		const curveGain = (pow( max( curveLuma, .00001 ).div( .18 ), contrast.sub( 1. ).mul( curveWeight ) )).toVar();
		color.mulAssign( clamp( curveGain, .72, 1.22 ) );
		color.mulAssign( mix( vec3( 1. ), vec3( 1.035, 1.01, .975 ), highlights.mul( warmth ).mul( .25 ) ) );
		result.assign( vec4( max( color.mul( exposure ), vec3( 0. ) ), sampleColor.a ) );

		return result;

	});
 return nativeStage(vUv,gl_FragCoord.xy);
}
