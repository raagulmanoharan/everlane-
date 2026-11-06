// Native TSL version of the existing bounded reflection pass. WebGPU depth is 0..1.
import {sub, vec4, Fn, vec2, varying, reference, vec3, fract, dot, floor, mul, mix, smoothstep, add, abs, max, length, min, step, time, sin, exp, lessThan, any, greaterThan, If, uv, float, Loop, div, select, cross, normalize, reflect, clamp, pow, int, Break, Continue} from 'three/tsl';
import {stageBindings} from './stage.js';
export function reflectionStage(uniforms){
 const {vUv,gl_FragCoord,tDepth,tColor,roadProfile,inverseProjection,projection,cameraWorld,viewMatrixSSR,sourceSize,profileRange,wetness,snow,airDensity,steps,roadMask,roadMaskRange,useRoadMask}=stageBindings(uniforms,{"tDepth":"sampler2D","tColor":"sampler2D","roadProfile":"sampler2D","inverseProjection":"mat4","projection":"mat4","cameraWorld":"mat4","viewMatrixSSR":"mat4","sourceSize":"vec2","profileRange":"vec2","wetness":"float","snow":"float","airDensity":"float","steps":"float","roadMask":"sampler2D","roadMaskRange":"vec4","useRoadMask":"float"});

	const nativeClip = /*@__PURE__*/ Fn( ( [ q, depth ] ) => {

		return vec4( q.x.mul( 2. ).sub( 1. ), sub( 1., q.y.mul( 2. ) ), depth, 1. );

	}, { q: 'vec2', depth: 'float', return: 'vec4' } );

	const nativeScreen = /*@__PURE__*/ Fn( ( [ clip ] ) => {

		return vec2( clip.x.div( clip.w ).mul( .5 ).add( .5 ), sub( .5, clip.y.div( clip.w ).mul( .5 ) ) );

	}, { clip: 'vec4', return: 'vec2' } );





	const wetHash = /*@__PURE__*/ Fn( ( [ p ] ) => {

		const q = (fract( vec3( p.xyx ).mul( .1031 ) )).toVar();
		q.addAssign( dot( q, q.yzx.add( 33.33 ) ) );

		return fract( q.x.add( q.y ).mul( q.z ) );

	}, { p: 'vec2', return: 'float' } );

	const wetNoise = /*@__PURE__*/ Fn( ( [ p ] ) => {

		const i = (floor( p )).toVar(), f = (fract( p )).toVar();
		f.assign( f.mul( f ).mul( sub( 3., mul( 2., f ) ) ) );

		return mix( mix( wetHash( i ), wetHash( i.add( vec2( 1., 0. ) ) ), f.x ), mix( wetHash( i.add( vec2( 0., 1. ) ) ), wetHash( i.add( 1. ) ), f.x ), f.y );

	}, { p: 'vec2', return: 'float' } );

	const pooledWater = /*@__PURE__*/ Fn( ( [ p, wetness, snow ] ) => {

		const warp = (vec2( wetNoise( p.mul( .19 ) ), wetNoise( p.mul( .17 ).add( 19. ) ) ).mul( 1.3 )).toVar();
		const q = (p.add( warp )).toVar();
		const depression = (wetNoise( q.mul( vec2( .92, .64 ) ) ).mul( .52 ).add( wetNoise( q.mul( .31 ).add( 31. ) ).mul( .28 ) ).add( wetNoise( q.mul( 2.9 ).add( 7. ) ).mul( .20 ) )).toVar();
		const fill = (smoothstep( .30, .95, wetness )).toVar();

		return smoothstep( sub( .79, fill.mul( .18 ) ), sub( .90, fill.mul( .14 ) ), depression ).mul( fill ).mul( sub( 1., snow ) );

	}, { p: 'vec2', wetness: 'float', snow: 'float', return: 'float' } );

	// Sparse resurfacing, anchored in metres. Jittered rounded rectangles have
	// irregular edges; only a minority of cells contain a repair.

	const roadRepair = /*@__PURE__*/ Fn( ( [ p ] ) => {

		const q = (p.div( vec2( 5.7, 8.3 ) )).toVar(), cell = (floor( q )).toVar(), f = (fract( q ).sub( .5 )).toVar();
		const seed = (wetHash( cell.add( 71. ) )).toVar();
		f.subAssign( vec2( wetHash( cell.add( 13. ) ), wetHash( cell.add( 29. ) ) ).mul( .20 ).sub( .10 ) );
		const extent = (vec2( add( .13, seed.mul( .16 ) ), add( .10, wetHash( cell.add( 57. ) ).mul( .20 ) ) )).toVar();
		const d = (abs( f ).sub( extent )).toVar();
		const edge = (length( max( d, 0. ) ).add( min( max( d.x, d.y ), 0. ) )).toVar();
		const jagged = (wetNoise( p.mul( 5.3 ) ).sub( .5 ).mul( .027 )).toVar();

		return sub( 1., smoothstep( - .018, .018, edge.add( jagged ) ) ).mul( step( .77, seed ) );

	}, { p: 'vec2', return: 'float' } );

	const rainRipple = /*@__PURE__*/ Fn( ( [ p, time ] ) => {

		const q = (p.mul( 1.8 )).toVar(), cell = (floor( q )).toVar(), f = (fract( q ).sub( .5 )).toVar();
		const seed = (wetHash( cell )).toVar(), age = (fract( time.mul( add( .7, seed.mul( .3 ) ) ).add( seed.mul( 17. ) ) )).toVar();
		f.subAssign( vec2( wetHash( cell.add( 9. ) ), wetHash( cell.add( 37. ) ) ).mul( .32 ).sub( .16 ) );
		const r = (length( f )).toVar(), ring = (r.sub( age.mul( .43 ) )).toVar();
		const fade = (sub( 1., smoothstep( .65, 1., age ) ).mul( sub( 1., smoothstep( .32, .48, r ) ) )).toVar();

		return sin( ring.mul( 85. ) ).mul( exp( abs( ring ).negate().mul( 32. ) ) ).mul( fade ).mul( .00016 );

	}, { p: 'vec2', time: 'float', return: 'float' } );




	const roadMaskMatch = /*@__PURE__*/ Fn( ( [ world, cell, layer ] ) => {

		const uv = (cell.add( .5 ).div( 256. )).toVar();

		If( any( lessThan( uv, vec2( 0. ) ) ).or( any( greaterThan( uv, vec2( 1. ) ) ) ), () => {

			return 0.;

		} );

		const plane = (roadMask.sample( vec2( uv.x, uv.y.add( layer ).mul( .5 ) ) ).level(0)).toVar();
		const center = (roadMaskRange.xy.add( cell.add( .5 ).mul( roadMaskRange.w ) )).toVar();
		const y = (plane.x.add( dot( plane.yz, world.xz.sub( center ) ) )).toVar();

		return plane.w.mul( sub( 1., step( .13, abs( world.y.sub( y ) ) ) ) );

	}, { world: 'vec3', cell: 'vec2', layer: 'float', return: 'float' } );

	const countyReflectionSurface = /*@__PURE__*/ Fn( ( [ world ] ) => {

		const grid = (world.xz.sub( roadMaskRange.xy ).div( roadMaskRange.w ).sub( .5 )).toVar(), cell = (floor( grid )).toVar();
		const coverage = (float( 0. )).toVar();

		Loop( { start: 0, end: 2, name: 'layer' }, ( { layer } ) => {

			const k = (float( layer )).toVar();

			// Four agreeing neighbours conservatively erode a sub-metre border. This
			// prevents the one-metre mask grid from reflecting grass beside the asphalt.

			const a = (roadMaskMatch( world, cell, k ).mul( roadMaskMatch( world, cell.add( vec2( 1., 0. ) ), k ) )).toVar();
			a.mulAssign( roadMaskMatch( world, cell.add( vec2( 0., 1. ) ), k ).mul( roadMaskMatch( world, cell.add( vec2( 1. ) ), k ) ) );
			coverage.assign( max( coverage, a ) );

		} );

		return coverage;

	}, { world: 'vec3', return: 'float' } );

	const positionAt = /*@__PURE__*/ Fn( ( [ uv ] ) => {

		const p = (inverseProjection.mul( nativeClip( uv, tDepth.sample( uv ).level(0).r ) )).toVar();

		return p.xyz.div( p.w );

	}, { uv: 'vec2', return: 'vec3' } );

	const projectAt = /*@__PURE__*/ Fn( ( [ p ] ) => {

		const clip = (projection.mul( vec4( p, 1. ) )).toVar();

		return nativeScreen( clip );

	}, { p: 'vec3', return: 'vec2' } );

	const nativeStage = /*@__PURE__*/ Fn( ( [ frameUV,frameCoordinate ] ) => {

		const result = (vec4( 0. )).toVar();
		result.assign( vec4( 0. ) );
		const p = (positionAt( frameUV )).toVar();
		const z = (p.z.negate()).toVar();

		If( z.lessThan( 1. ).or( z.greaterThan( 100. ) ).or( wetness.lessThan( .30 ) ).or( snow.greaterThan( .8 ) ), () => {

			return result;

		} );

		const world = (cameraWorld.mul( vec4( p, 1. ) ).xyz).toVar();

		If( useRoadMask.greaterThan( .5 ), () => {

			If( countyReflectionSurface( world ).lessThan( .5 ), () => {

				return result;

			} );

		} ).Else( () => {

			const sampleIndex = (world.z.sub( profileRange.x ).div( profileRange.y )).toVar();

			If( sampleIndex.lessThan( 0. ).or( sampleIndex.greaterThan( 128. ) ), () => {

				return result;

			} );

			const i = (floor( sampleIndex )).toVar();
			const route = (mix( roadProfile.sample( vec2( i.add( .5 ).div( 129. ), .5 ) ).level(0), roadProfile.sample( vec2( min( i.add( 1. ), 128. ).add( .5 ).div( 129. ), .5 ) ).level(0), fract( sampleIndex ) )).toVar();

			If( abs( world.x.sub( route.x ) ).greaterThan( route.z.sub( .28 ) ).or( abs( world.y.sub( route.y ) ).greaterThan( .115 ) ), () => {

				return result;

			} );

		} );

		const pixel = (div( 1., sourceSize )).toVar();
		const left = (positionAt( frameUV.sub( vec2( pixel.x, 0. ) ) )).toVar(), right = (positionAt( frameUV.add( vec2( pixel.x, 0. ) ) )).toVar();
		const down = (positionAt( frameUV.sub( vec2( 0., pixel.y ) ) )).toVar(), up = (positionAt( frameUV.add( vec2( 0., pixel.y ) ) )).toVar();
		const dx = (select( abs( p.z.sub( left.z ) ).lessThan( abs( right.z.sub( p.z ) ) ), p.sub( left ), right.sub( p ) )).toVar();
		const dy = (select( abs( p.z.sub( down.z ) ).lessThan( abs( up.z.sub( p.z ) ) ), p.sub( down ), up.sub( p ) )).toVar();
		const n = (normalize( cross( dx, dy ) )).toVar();

		If( dot( n, p.negate() ).lessThan( 0. ), () => {

			n.assign( n.negate() );

		} );

		If( cameraWorld.mul( vec4( n, 0. ) ).y.lessThan( .86 ), () => {

			return result;

		} );

		const water = (pooledWater( world.xz, wetness, snow )).toVar();

		// A continuous thin film on wet bitumen reflects weakly even outside deep
		// puddles. Previously only pooledWater was eligible, silently discarding
		// almost the whole wet road before tracing any local wall or bridge context.
		// The unpooled film contributes at most 7.8% at grazing incidence, before
		// confidence/fog/distance attenuation; standing water keeps its old response.

		const film = (mul( .10, smoothstep( .30, .95, wetness ) ).mul( sub( 1., snow ) )).toVar();
		const reflectionWater = (film.add( sub( 1., film ).mul( water ) )).toVar();

		If( reflectionWater.lessThan( .025 ), () => {

			return result;

		} );

		// Water follows the road grade. Reconstructed normals avoid another geometry
		// pass, while a tiny world-locked ripple breaks perfect glass reflections.

		const wn = (normalize( cameraWorld.mul( vec4( n, 0. ) ).xyz )).toVar();
		wn.xz.addAssign( vec2( wetNoise( world.xz.mul( 3.7 ) ), wetNoise( world.xz.mul( 3.7 ).add( 19. ) ) ).sub( .5 ).mul( .008 ) );
		n.assign( normalize( viewMatrixSSR.mul( vec4( normalize( wn ), 0. ) ).xyz ) );
		const incident = (normalize( p )).toVar(), ray = (reflect( incident, n )).toVar(), origin = (p.add( n.mul( .09 ) )).toVar();
		const fresnel = (add( .02, mul( .98, pow( sub( 1., clamp( dot( incident.negate(), n ), 0., 1. ) ), 5. ) ) )).toVar();
		const span = (mix( 26., 48., smoothstep( 8., 40., z ) )).toVar(), lastT = (float( .12 )).toVar();

		// Permit one rejected hit before trying a second, but keep binary depth
		// refinement bounded independently of the outer ray-march step count.

		const refinedHits = (int( 0 )).toVar();

		Loop( { start: 0, end: 32, name: 'stepIndex' }, ( { stepIndex } ) => {

			If( float( stepIndex ).greaterThanEqual( steps ), () => {

				Break();

			} );

			const f = (float( stepIndex ).add( 1. ).div( steps )).toVar(), t = (add( .14, span.mul( f ).mul( f ) )).toVar();
			const sampleP = (origin.add( ray.mul( t ) )).toVar();

			If( sampleP.z.greaterThan( - .1 ), () => {

				Break();

			} );

			const uv = (projectAt( sampleP )).toVar();

			If( any( lessThan( uv, vec2( .002 ) ) ).or( any( greaterThan( uv, vec2( .998 ) ) ) ), () => {

				Break();

			} );

			const hit = (positionAt( uv )).toVar();
			const delta = (hit.z.sub( sampleP.z )).toVar();

			// Near-origin intersections can be the very same road pixel. They used to
			// return zero confidence immediately, preventing the ray reaching a wall.

			If( t.greaterThan( .8 ).and( delta.greaterThan( 0. ) ).and( delta.lessThan( add( .18, t.mul( .07 ) ) ) ).and( hit.z.negate().lessThan( 600. ) ), () => {

				refinedHits.incrementBefore();
				const lo = (lastT).toVar(), hi = (t).toVar();

				Loop( { start: 0, end: 4, name: 'refine' }, () => {

					const mid = (lo.add( hi ).mul( .5 )).toVar();
					const probe = (origin.add( ray.mul( mid ) )).toVar();
					const surface = (positionAt( projectAt( probe ) )).toVar();

					If( surface.z.sub( probe.z ).greaterThan( 0. ), () => {

						hi.assign( mid );

					} ).Else( () => {

						lo.assign( mid );

					} );

				} );

				const q = (origin.add( ray.mul( hi ) )).toVar();
				uv.assign( projectAt( q ) );
				const surface = (positionAt( uv )).toVar();
				const error = (abs( surface.z.sub( q.z ) )).toVar();
				const confidence = (sub( 1., smoothstep( .10, .55, error ) ).mul( sub( 1., smoothstep( span.mul( .65 ), span, hi ) ) )).toVar();
				confidence.mulAssign( smoothstep( .0, .07, min( min( uv.x, uv.y ), min( sub( 1., uv.x ), sub( 1., uv.y ) ) ) ) );
				confidence.mulAssign( smoothstep( .18, .8, hi ).mul( sub( 1., smoothstep( 70., 100., z ) ) ) );

				If( confidence.lessThan( .025 ), () => {

					If( refinedHits.greaterThanEqual( 2 ), () => {

						return result;

					} );

					lastT.assign( t );
					Continue();

				} );

				// Reflection roughness gets a small spatial footprint, no temporal trails.

				const blur = (pixel.mul( add( .8, sub( 1., water ).mul( 2.6 ) ) )).toVar();
				const reflected = (tColor.sample( uv.add( vec2( blur.x, 0. ) ) ).level(0).rgb.add( tColor.sample( uv.sub( vec2( blur.x, 0. ) ) ).level(0).rgb ).add( tColor.sample( uv.add( vec2( 0., blur.y ) ) ).level(0).rgb ).add( tColor.sample( uv.sub( vec2( 0., blur.y ) ) ).level(0).rgb ).mul( .25 )).toVar();
				confidence.mulAssign( exp( airDensity.negate().mul( hi ).mul( .55 ) ) );
				result.assign( vec4( reflected, clamp( confidence.mul( reflectionWater ).mul( fresnel ).mul( .78 ), 0., .65 ) ) );

				return result;

			} );

			lastT.assign( t );

		} );

		return result;

	}, {frameUV:'vec2',frameCoordinate:'vec2',return:'vec4'} );
 return nativeStage(vUv,gl_FragCoord.xy);
}
