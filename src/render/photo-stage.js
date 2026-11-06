// Native TSL version of the existing bounded photo pass. WebGPU depth is 0..1.
import {sub, vec4, Fn, vec2, reference, varying, If, float, floor, fract, select, abs, add, exp, Loop, max, color, smoothstep, min, clamp, mix, length, distance, mul, normalize, dot, pow, div, fog, sqrt, cos, sin, vec3} from 'three/tsl';
import {stageBindings} from './stage.js';
export function photoStage(uniforms){
 const {vUv,gl_FragCoord,tDiffuse,tDepth,near,far,focusDistance,focalLength,fStop,finder,frame,tAO,aoSize,aoStrength,tReflection,reflectionSize,reflectionEnabled,tVolume,volumeSize,volumeEnabled,volumeDensity,volumeGround,volumeDaylight,volumeFogColor,volumeEye,volumeSunColor,volumeSunDirection,volumeInverseProjection,volumeCameraWorld}=stageBindings(uniforms,{"tDiffuse":"sampler2D","tDepth":"sampler2D","near":"float","far":"float","focusDistance":"float","focalLength":"float","fStop":"float","finder":"float","frame":"vec4","tAO":"sampler2D","aoSize":"vec2","aoStrength":"float","tReflection":"sampler2D","reflectionSize":"vec2","reflectionEnabled":"float","tVolume":"sampler2D","volumeSize":"vec2","volumeEnabled":"float","volumeDensity":"float","volumeGround":"float","volumeDaylight":"float","volumeFogColor":"vec3","volumeEye":"vec3","volumeSunColor":"vec3","volumeSunDirection":"vec3","volumeInverseProjection":"mat4","volumeCameraWorld":"mat4"});

	const nativeClip = /*@__PURE__*/ Fn( ( [ q, depth ] ) => {

		return vec4( q.x.mul( 2. ).sub( 1. ), sub( 1., q.y.mul( 2. ) ), depth, 1. );

	}, { q: 'vec2', depth: 'float', return: 'vec4' } );

	const nativeScreen = /*@__PURE__*/ Fn( ( [ clip ] ) => {

		return vec2( clip.x.div( clip.w ).mul( .5 ).add( .5 ), sub( .5, clip.y.div( clip.w ).mul( .5 ) ) );

	}, { clip: 'vec4', return: 'vec2' } );







	const applySoftOcclusion = /*@__PURE__*/ Fn( ( [ color, uv, z ] ) => {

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




	const applyWetReflection = /*@__PURE__*/ Fn( ( [ color, uv, z ] ) => {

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






	const thinSurfaceFog = /*@__PURE__*/ Fn( ( [ color, uv ] ) => {

		const hit = (volumeInverseProjection.mul( nativeClip( uv, tDepth.sample( uv ).level(0).r ) )).toVar();
		const delta = (volumeCameraWorld.mul( vec4( hit.xyz.div( hit.w ), 0. ) ).xyz).toVar();
		const distance = (length( delta )).toVar(), span = (mul( 310., sub( 1., exp( distance.negate().div( 310. ) ) ) )).toVar();
		const h0 = (max( volumeEye.y.sub( volumeGround ), 0. ).div( 52. )).toVar();
		const h1 = (max( volumeEye.y.add( delta.y.mul( span ).div( max( distance, .001 ) ) ).sub( volumeGround ), 0. ).div( 52. )).toVar();
		const d = (h1.sub( h0 )).toVar(), integral = (select( abs( d ).lessThan( .001 ), exp( h0.add(h1).mul(-.5) ), exp( h0.negate() ).sub( exp( h1.negate() ) ).div( abs(d).max(.001).mul(d.lessThan(0).select(-1,1)) ) )).toVar();
		const trans = (exp( span.negate().mul( volumeDensity ).mul( .78 ).mul( integral ) )).toVar();
		const skyAccess = (smoothstep( 2., 65., volumeEye.y.add( delta.y.mul( span ).div( max( distance, .001 ) ).mul( .5 ) ).sub( volumeGround ) )).toVar();
		const cosine = (dot( normalize( delta ), volumeSunDirection )).toVar();
		const phase = (div( .9375, pow( max( .04, sub( 1.0625, mul( .5, cosine ) ) ), 1.5 ) )).toVar();
		const airLight = (volumeFogColor.mul( mix( mix( .68, .38, volumeDaylight ), .78, skyAccess ) ).add( volumeSunColor.mul( phase ).mul( .035 ) )).toVar();

		return color.mul( trans ).add( airLight.mul( sub( 1., trans ) ) );

	}, { color: 'vec3', uv: 'vec2', return: 'vec3' } );

	const applyVolume = /*@__PURE__*/ Fn( ( [ color, uv, z ] ) => {

		If( volumeEnabled.lessThan( .5 ), () => {

			return color;

		} );

		const p = (uv.mul( volumeSize ).sub( .5 )).toVar(), base = (floor( p )).toVar(), f = (fract( p )).toVar();
		const sum = (vec4( 0. )).toVar();
		const total = (float( 0. )).toVar();

		Loop( { start: 0, end: 2, name: 'y' }, ( { y } ) => {

			Loop( { start: 0, end: 2, name: 'x' }, ( { x } ) => {

				const q = (clamp( base.add( vec2( float( x ), float( y ) ) ).add( .5 ).div( volumeSize ), div( .5, volumeSize ), sub( 1., div( .5, volumeSize ) ) )).toVar();
				const d = (tDepth.sample( q ).level(0).r).toVar();
				const sampleZ = (near.mul( far ).div( max( .000001, far.sub( d.mul( far.sub( near ) ) ) ) )).toVar();
				const w = (select( x.equal( 0 ), sub( 1., f.x ), f.x ).mul( select( y.equal( 0 ), sub( 1., f.y ), f.y ) )).toVar();
				w.mulAssign( exp( abs( sampleZ.sub( z ) ).negate().div( add( .08, z.mul( .025 ) ) ) ) );
				sum.addAssign( tVolume.sample( q ).level(0).mul( w ) );
				total.addAssign( w );

			} );

		} );

		// A thin railing, leaf or distant strip of road can miss every low-res
		// sample. Use continuous analytical air at its own depth, never unfogged
		// black pixels or fog borrowed from the background behind a car pillar.

		If( total.lessThan( .0001 ), () => {

			return thinSurfaceFog( color, uv );

		} );

		const fog = (sum.div( total )).toVar();

		return color.mul( clamp( fog.a, 0., 1. ) ).add( fog.rgb );

	}, { color: 'vec3', uv: 'vec2', z: 'float', return: 'vec3' } );

	const depthAt = /*@__PURE__*/ Fn( ( [ uv ] ) => {

		const d = (tDepth.sample( uv ).level(0).r).toVar();

		return near.mul( far ).div( max( .000001, far.sub( d.mul( far.sub( near ) ) ) ) );

	}, { uv: 'vec2', return: 'float' } );

	const coc = /*@__PURE__*/ Fn( ( [ z ] ) => {

		const f = (focalLength.mul( .001 )).toVar();

		return clamp( f.mul( f ).mul( z.sub( focusDistance ) ).div( max( .001, fStop.mul( z ).mul( focusDistance.sub( f ) ) ).mul( .024 ) ), - .030, .030 );

	}, { z: 'float', return: 'float' } );

	const nativeStage = /*@__PURE__*/ Fn( ( [ frameUV,frameCoordinate ] ) => {

		const result = (vec4( 0. )).toVar();
		const q = (frameUV.sub( frame.xy ).div( frame.zw ).sub( .5 )).toVar();
		const r2 = (dot( q, q )).toVar();
		const uv = (frameUV.add( q.mul( r2 ).mul( .005 ).mul( frame.zw ) )).toVar();
		const z = (depthAt( uv )).toVar(), c = (coc( z )).toVar(), radius = (abs( c ).mul( .5 )).toVar();
		const sum = (applyWetReflection( tDiffuse.sample( uv ).level(0).rgb, uv, z )).toVar();
		const total = (float( 1. )).toVar();

		Loop( 24, ( { i } ) => {

			const fi = (float( i )).toVar(), a = (fi.mul( 2.39996323 )).toVar(), rr = (sqrt( fi.add( .5 ).div( 24. ) )).toVar();
			const offset = (vec2( cos( a ).mul( .75 ), sin( a ) ).mul( rr ).mul( radius ).mul( frame.zw )).toVar();
			const sampleUV = (clamp( uv.add( offset ), vec2( .001 ), vec2( .999 ) )).toVar();
			const dz = (depthAt( sampleUV )).toVar(), dc = (coc( dz )).toVar();

			// Avoid bleeding a sharply focused foreground edge into distant bokeh.

			const weight = (select( dz.lessThan( z.mul( .92 ) ).and( abs( dc ).lessThan( radius.mul( .7 ) ) ), .02, 1. )).toVar();
			sum.addAssign( applyWetReflection( tDiffuse.sample( sampleUV ).level(0).rgb, sampleUV, dz ).mul( weight ) );
			total.addAssign( weight );

		} );

		const color = (applySoftOcclusion( sum.div( total ), uv, z )).toVar();
		const edge = (smoothstep( .26, .51, max( abs( q.x ), abs( q.y ) ) )).toVar();

		If( finder.greaterThan( .5 ), () => {

			const softness = (frame.zw.mul( .006 ).mul( edge ).mul( edge )).toVar();
			const peripheral = (tDiffuse.sample( uv.add( vec2( softness.x, 0. ) ) ).level(0).rgb.add( tDiffuse.sample( uv.sub( vec2( softness.x, 0. ) ) ).level(0).rgb ).add( tDiffuse.sample( uv.add( vec2( 0., softness.y ) ) ).level(0).rgb ).add( tDiffuse.sample( uv.sub( vec2( 0., softness.y ) ) ).level(0).rgb ).mul( .25 )).toVar();
			color.assign( mix( color, peripheral, edge.mul( .44 ) ) );

		} );

		const fringe = (q.mul( r2 ).mul( add( .0015, finder.mul( edge ).mul( .009 ) ) ).mul( frame.zw )).toVar();
		color.r.addAssign( tDiffuse.sample( uv.add( fringe ) ).level(0).r.sub( tDiffuse.sample( uv ).level(0).r ) );
		color.b.addAssign( tDiffuse.sample( uv.sub( fringe ) ).level(0).b.sub( tDiffuse.sample( uv ).level(0).b ) );
		color.mulAssign( sub( 1., mul( .18, smoothstep( .08, .56, r2 ) ) ) );

		// A faint coated-glass edge reflection belongs to the finder, not the print.

		color.addAssign( finder.mul( vec3( .005, .012, .014 ) ).mul( pow( clamp( r2.mul( 1.8 ), 0., 1. ), 3. ) ) );
		color.assign( applyVolume( color, uv, z ) );
		result.assign( vec4( max( color, vec3( 0. ) ), 1. ) );

		return result;

	});
 return nativeStage(vUv,gl_FragCoord.xy);
}
