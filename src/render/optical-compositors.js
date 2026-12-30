// Shared optical operations. Factories are called at each stage's original
// declaration position, retaining separate uniform bindings and Fn creation order.
import {VOLUME_FOG_BUDGET,FOG_FALLOFF} from '../volume-medium.js';
import {fogDepthWeight} from './fog-depth.js';
import {sub,vec4,Fn,vec2,If,float,floor,fract,select,abs,add,exp,Loop,max,smoothstep,min,clamp,mix,dot,mul,pow,length,normalize,div} from 'three/tsl';

export function createNativeClip(){
 return /*@__PURE__*/ Fn( ( [ q, depth ] ) => {

		return vec4( q.x.mul( 2. ).sub( 1. ), sub( 1., q.y.mul( 2. ) ), depth, 1. );

	}, { q: 'vec2', depth: 'float', return: 'vec4' } );
}

export function createSoftOcclusion({aoStrength,aoSize,tAO}){
 return /*@__PURE__*/ Fn( ( [ color, uv, z ] ) => {

		If( aoStrength.lessThanEqual( 0. ).or( z.lessThanEqual( .8 ) ).or( z.greaterThanEqual( 180. ) ), () => {

			return color;

		} );

		const occlusion = (float( 0. )).toVar(), total = (float( 0. )).toVar();
		const p = (uv.mul( aoSize ).sub( .5 )).toVar(), base = (floor( p )).toVar(), f = (fract( p )).toVar();

		// Bilateral upsampling keeps dark foliage from outlining the sky/walls.

		Loop( { start: 0, end: 2, name: 'y' }, ( { y } ) => {

			Loop( { start: 0, end: 2, name: 'x' }, ( { x } ) => {

				const s = (tAO.sample( base.add( vec2( float( x ), float( y ) ) ).add( .5 ).div( aoSize ) ).level(0).rg).toVar();
				const w = (select( x.equal( 0 ), sub( 1., f.x ), f.x ).mul( select( y.equal( 0 ), sub( 1., f.y ), f.y ) )).toVar();
				w.mulAssign( exp( abs( s.g.sub( z ) ).negate().div( add( .06, z.mul( .006 ) ) ) ) );
				occlusion.addAssign( s.r.mul( w ) );
				total.addAssign( w );

			} );

		} );

		occlusion.divAssign( max( total, .0001 ) );

		// Screen-space approximation: protect emissive lamps and cap attenuation.

		const highlight = (sub( 1., smoothstep( .8, 2., max( color.r, max( color.g, color.b ) ) ) )).toVar();

		return color.mul( sub( 1., min( .24, occlusion.mul( aoStrength ) ).mul( highlight ) ) );

	}, { color: 'vec3', uv: 'vec2', z: 'float', return: 'vec3' } );
}

export function createWetReflection({reflectionEnabled,reflectionSize,tDepth,near,far,tReflection}){
 return /*@__PURE__*/ Fn( ( [ color, uv, z ] ) => {

		If( reflectionEnabled.lessThan( .5 ).or( z.lessThan( 1. ) ).or( z.greaterThan( 100. ) ), () => {

			return color;

		} );

		const grid = (uv.mul( reflectionSize ).sub( .5 )).toVar(), base = (floor( grid )).toVar(), f = (fract( grid )).toVar();
		const reflected = (vec4( 0. )).toVar();
		const total = (float( 0. )).toVar();

		Loop( { start: 0, end: 2, name: 'y' }, ( { y } ) => {

			Loop( { start: 0, end: 2, name: 'x' }, ( { x } ) => {

				const q = (base.add( vec2( float( x ), float( y ) ) ).add( .5 ).div( reflectionSize )).toVar();
				const d = (tDepth.sample( q ).level(0).r).toVar(), sz = (near.mul( far ).div( max( .000001, far.sub( d.mul( far.sub( near ) ) ) ) )).toVar();
				const w = (select( x.equal( 0 ), sub( 1., f.x ), f.x ).mul( select( y.equal( 0 ), sub( 1., f.y ), f.y ) ).mul( exp( abs( sz.sub( z ) ).negate().div( add( .035, z.mul( .002 ) ) ) ) )).toVar();
				const r = (tReflection.sample( q ).level(0)).toVar();
				reflected.addAssign( vec4( r.rgb.mul( r.a ), r.a ).mul( w ) );
				total.addAssign( w );

			} );

		} );

		If( reflected.a.lessThan( .00001 ), () => {

			return color;

		} );

		return mix( color, reflected.rgb.div( reflected.a ), clamp( reflected.a.div( max( total, .0001 ) ), 0., .65 ) );

	}, { color: 'vec3', uv: 'vec2', z: 'float', return: 'vec3' } );
}

export function createThinSurfaceFog({volumeInverseProjection,nativeClip,tDepth,volumeCameraWorld,volumeEye,volumeGround,volumeDensity,volumeHill,volumeSunDirection,volumeFogColor,volumeDaylight,volumeSunColor}){
 return /*@__PURE__*/ Fn( ( [ color, uv, adjacent ] ) => {

		const hit = (volumeInverseProjection.mul( nativeClip( uv, tDepth.sample( uv ).level(0).r ) )).toVar();
		const delta = (volumeCameraWorld.mul( vec4( hit.xyz.div( hit.w ), 0. ) ).xyz).toVar();
		const distance = (length( delta )).toVar(), span = (mul( FOG_FALLOFF, sub( 1., exp( distance.negate().div( FOG_FALLOFF ) ) ) )).toVar();
		const h0 = (max( volumeEye.y.sub( volumeGround ), 0. ).div( 52. )).toVar();
		const h1 = (max( volumeEye.y.add( delta.y.mul( span ).div( max( distance, .001 ) ) ).sub( volumeGround ), 0. ).div( 52. )).toVar();
		const d = (h1.sub( h0 )).toVar(), integral = (select( abs( d ).lessThan( .001 ), exp( h0.add(h1).mul(-.5) ), exp( h0.negate() ).sub( exp( h1.negate() ) ).div( abs(d).max(.001).mul(d.lessThan(0).select(-1,1)) ) )).toVar();
		// Integrate the same near-air ramp as the volume at two points.
		// The old fallback was much denser than the march on a thin branch.
		const nearRamp = d => smoothstep( 8., 115., d ).mul( .91 ).add( .135 )
			.mul( mix( 1., .19, smoothstep( 78., 350., d ) ) );
		const ramp = nearRamp( span.mul( .25 ) ).add( nearRamp( span.mul( .75 ) ) ).mul( .5 )
			.mul( sub( 1., smoothstep( .014, .128, delta.y.div( max( distance, 1. ) ) ).mul( .69 ) ) );
		const trans = (exp( span.negate().mul( volumeDensity ).mul( .49 ).mul( ramp ).mul( integral ) )).toVar();
		const skyAccess = (smoothstep( 2., 65., volumeEye.y.add( delta.y.mul( span ).div( max( distance, .001 ) ).mul( .5 ) ).sub( volumeGround ) )).toVar();
		const cosine = (dot( normalize( delta ), volumeSunDirection )).toVar();
		const phase = (div( .9375, pow( max( .04, sub( 1.0625, mul( .5, cosine ) ) ), 1.5 ) )).toVar();
		const airLight = (volumeFogColor.mul( mix( mix( .68, .38, volumeDaylight ), .78, skyAccess ) ).add( volumeSunColor.mul( phase ).mul( .035 ) )).toVar();

		// Thin geometry can miss all four depth taps. Estimate the portion of its
		// own ray in the same cloud bank, without sampling a second noise field.
		// Quadratic intervals preserve near visibility even against a distant sky.
		If( volumeHill.z.greaterThan( 0. ), () => {
			const end = min( distance, VOLUME_FOG_BUDGET.range ).toVar();
			const rise = delta.y.div( max( distance, .001 ) ).toVar();
			const coverage = float( 0. ).toVar();
			Loop( 5, ( { i } ) => {
				const a = float( i ).mul( .2 ), b = a.add( .2 );
				const start = end.mul( a ).mul( a ), finish = end.mul( b ).mul( b );
				const mid = mix( start, finish, .5 ).toVar();
				const level = volumeEye.y.add( rise.mul( mid ) );
				const edge = abs( level.sub( volumeHill.x ) ).div( max( volumeHill.y, .01 ) );
				const layer = sub( 1., smoothstep( .44, 1.54, edge ) );
				const veil = smoothstep( 5., 54., mid ).mul( .75 ).add( .25 );
				coverage.addAssign( finish.sub( start ).mul( layer ).mul( veil ) );
			} );
			trans.mulAssign( exp( coverage.mul( volumeHill.z ).mul( -.98 ) ) );
			// Match the surrounding scattered light once both rays are opaque.
			// Never apply background fog to a nearby car, cable or guardrail.
			const dense = sub( 1., smoothstep( .04, .40, max( trans, adjacent.a ) ) );
			airLight.assign( mix( airLight, adjacent.rgb.div( max( .5, sub( 1., adjacent.a ) ) ), dense ) );
			trans.assign( mix( trans, adjacent.a, dense ) );
		} );
		return color.mul( trans ).add( airLight.mul( sub( 1., trans ) ) );

	}, { color: 'vec3', uv: 'vec2', adjacent: 'vec4', return: 'vec3' } );
}

export function createVolumeComposite({volumeEnabled,volumeSize,tDepth,near,far,tVolume,thinSurfaceFog}){
 return /*@__PURE__*/ Fn( ( [ color, uv, z ] ) => {

		If( volumeEnabled.lessThan( .5 ), () => {

			return color;

		} );

		const p = (uv.mul( volumeSize ).sub( .5 )).toVar(), base = (floor( p )).toVar(), f = (fract( p )).toVar();
		const sum = (vec4( 0. )).toVar(), adjacent = vec4( 0. ).toVar();
		const total = float( 0. ).toVar(), inverseDepth = float( 0. ).toVar();
		const scale = near.mul( far ).toVar();

		Loop( { start: 0, end: 2, name: 'y' }, ( { y } ) => {

			Loop( { start: 0, end: 2, name: 'x' }, ( { x } ) => {

				const q = (clamp( base.add( vec2( float( x ), float( y ) ) ).add( .5 ).div( volumeSize ), div( .5, volumeSize ), sub( 1., div( .5, volumeSize ) ) )).toVar();
				const d = (tDepth.sample( q ).level(0).r).toVar();
				const reciprocal = max( .000001, far.sub( d.mul( far.sub( near ) ) ) ).toVar();
				const sampleZ = scale.div( reciprocal ).toVar();
				const w = (select( x.equal( 0 ), sub( 1., f.x ), f.x ).mul( select( y.equal( 0 ), sub( 1., f.y ), f.y ) )).toVar();
				const tap = tVolume.sample( q ).level(0).toVar();
				adjacent.addAssign( tap.mul( w ) );
				inverseDepth.addAssign( reciprocal.mul( w ) );
				w.mulAssign( fogDepthWeight( z, sampleZ, .08, .025 ) );
				sum.addAssign( tap.mul( w ) );
				total.addAssign( w );

			} );

		} );

		// Projected inverse depth is linear along a plane. At grazing angles
		// neighbouring road samples can be metres apart, yet predict the pixel
		// between them accurately. Recover their bilinear light instead of
		// switching off the beams between rows. A protruding rail fails this
		// check and retains the original depth-aware weights.
		const error = abs( inverseDepth.mul( z ).div( scale ).sub( 1. ) );
		const plane = sub( 1., smoothstep( .035, .085, error ) ).toVar();
		sum.assign( mix( sum, adjacent, plane ) );
		total.assign( mix( total, 1., plane ) );

		// A thin railing, leaf or distant strip of road can miss every low-res
		// sample. Use continuous analytical air at its own depth, never unfogged
		// black pixels or fog borrowed from the background behind a car pillar.

		const fog = (sum.div( max( total, .00001 ) )).toVar();
		const result = color.mul( clamp( fog.a, 0., 1. ) ).add( fog.rgb ).toVar();
		// As a silhouette moves between depth taps, confidence changes
		// continuously instead of flipping between two unrelated fog values.
		If( total.lessThan( .22 ), () => {
			result.assign( mix( thinSurfaceFog( color, uv, adjacent ), result, smoothstep( .002, .22, total ) ) );
		} );
		return result;

	}, { color: 'vec3', uv: 'vec2', z: 'float', return: 'vec3' } );
}
