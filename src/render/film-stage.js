// Native TSL version of the existing bounded film pass. WebGPU depth is 0..1.
import {screenCoordinate, vec3, sub, vec4, Fn, vec2, fract, dot, length, clamp, pow, normalize, max, sqrt, mul, smoothstep, floor} from 'three/tsl';
import {stageBindings} from './stage.js';
export function filmStage(uniforms){
 const {vUv,tDiffuse,lensDirt,lightBloom,dirtAmount,grain,vignette,grainFrame,halation,chromatic,resolution}=stageBindings(uniforms,{"tDiffuse":"sampler2D","lensDirt":"sampler2D","lightBloom":"sampler2D","dirtAmount":"float","grain":"float","vignette":"float","grainFrame":"float","halation":"float","chromatic":"float","resolution":"vec2"});

	// Polyfills




	const hash = /*@__PURE__*/ Fn( ( [ p ] ) => {

		const p3 = (fract( vec3( p.xyx ).mul( .1031 ) )).toVar();
		p3.addAssign( dot( p3, p3.yzx.add( 33.33 ) ) );

		return fract( p3.x.add( p3.y ).mul( p3.z ) );

	}, { p: 'vec2', return: 'float' } );

	const nativeStage = /*@__PURE__*/ Fn( ( [ frameUV,frameCoordinate ] ) => {

		const result = (vec4( 0. )).toVar();
		const radial = (frameUV.sub( .5 )).toVar();
		const fringe = (smoothstep(.16,.715,length(radial)).mul(length(radial).mul(1.414))).toVar();
		const shift = (normalize( radial.add( vec2( .00001 ) ) ).mul( chromatic ).mul( fringe ).div( resolution )).toVar();
		const sampleColor = (tDiffuse.sample( frameUV ).level(0)).toVar();
		const color = (vec3( tDiffuse.sample( frameUV.add( shift ) ).level(0).r, sampleColor.g, tDiffuse.sample( frameUV.sub( shift ) ).level(0).b )).toVar();

		// A soft print curve separates foreground from fog in display space.
        // Preserve the black floor and leave white detail to AgX.
        const printY=dot(color,vec3(.2126,.7152,.0722)).toVar();
        const toe=smoothstep(.035,.205,printY).mul(sub(1.,smoothstep(.21,.46,printY)));
        const light=smoothstep(.34,.64,printY).mul(sub(1.,smoothstep(.66,1.,printY)));
        color.mulAssign(sub(vec3(1),toe.mul(vec3(.159,.115,.104))));
        color.addAssign(light.mul(vec3(.036,.027,.015)));

        // Warm emulsion scatter around bright sources, distinct from neutral HDR bloom.

		const halo = (vec3( 0. )).toVar();
		const h = (vec2( 3.5 ).div( resolution )).toVar();
		halo.addAssign( max( tDiffuse.sample( frameUV.add( vec2( h.x, 0. ) ) ).level(0).rgb.sub( .74 ), 0. ) );
		halo.addAssign( max( tDiffuse.sample( frameUV.sub( vec2( h.x, 0. ) ) ).level(0).rgb.sub( .74 ), 0. ) );
		halo.addAssign( max( tDiffuse.sample( frameUV.add( vec2( 0., h.y ) ) ).level(0).rgb.sub( .74 ), 0. ) );
		halo.addAssign( max( tDiffuse.sample( frameUV.sub( vec2( 0., h.y ) ) ).level(0).rgb.sub( .74 ), 0. ) );
		color.addAssign( halo.mul( .25 ).mul( vec3( 1., .32, .12 ) ).mul( halation ) );

		// Dirt is revealed by the existing HDR highlight pyramid, never by ordinary sky/road brightness.

		const incident = (max( lightBloom.sample( frameUV ).level(0).rgb, vec3( 0. ) )).toVar();
		const dirt = (lensDirt.sample( frameUV ).level(0).r).toVar();
		color.addAssign( sqrt( incident.div( vec3( 1. ).add( incident ) ) ).mul( dirt ).mul( dirtAmount ).mul( fringe.mul(.5).add(.58) ) );
		const luma = (dot( color, vec3( .2126, .7152, .0722 ) )).toVar();
		const p = (frameUV.sub( .5 )).toVar();
		p.x.mulAssign( resolution.x.div( max( resolution.y, 1. ) ) );
		const edge = (length( p ).div( length( vec2( mul( .5, resolution.x ).div( max( resolution.y, 1. ) ), .5 ) ) )).toVar();
		color.mulAssign( sub( 1., vignette.mul( smoothstep( .36, 1., edge ) ) ) );

		// Grain is display-space, one physical pixel wide, and follows FXAA so it stays fine.

		const pixel = (floor( frameCoordinate ).add( vec2( fract(grainFrame.mul(.754877666)).mul(431.), fract(grainFrame.mul(.569840296)).mul(349.) ) )).toVar();
		const noise = (hash( pixel ).sub( hash( pixel.add( vec2( 19.19, 47.31 ) ) ) )).toVar();
		const grainWeight = (smoothstep( .021, .17, luma ).mul( sub( 1., smoothstep( .70, 1., luma ).mul( .7 ) ) )).toVar();
		color.addAssign( vec3( noise.mul( grain ).mul( grainWeight ) ) );
		result.assign( vec4( clamp( color, 0., 1. ), sampleColor.a ) );

		return result;

	});
 return nativeStage(vUv,screenCoordinate);
}
