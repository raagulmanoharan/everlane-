// Native TSL version of the existing bounded focus pass. WebGPU depth is 0..1.
import {sub, vec4, Fn, vec2, reference, varying, If, float, floor, fract, select, abs, add, exp, Loop, max, color, smoothstep, min, clamp, mix, dot, mul, vec3, sqrt, length, distance, pow, normalize, div, fog, step} from 'three/tsl';
import {stageBindings} from './stage.js';
export function focusStage(uniforms){
 const {vUv,gl_FragCoord,inverseViewProjection,previousViewProjection,motionAmount,eye,tDiffuse,tDepth,near,far,resolution,tAO,aoSize,aoStrength,tReflection,reflectionSize,reflectionEnabled,dustClock,dustTextureAmount,beamOrigin,beamDirection,beamCosines,beamRange,beamStrength,beaconOrigin,beaconDirection,beaconStrength,tVolume,volumeSize,volumeEnabled,volumeDensity,volumeGround,volumeDaylight,volumeFogColor,volumeEye,volumeSunColor,volumeSunDirection,volumeInverseProjection,volumeCameraWorld}=stageBindings(uniforms,{"inverseViewProjection":"mat4","previousViewProjection":"mat4","motionAmount":"float","eye":"vec3","tDiffuse":"sampler2D","tDepth":"sampler2D","near":"float","far":"float","resolution":"vec2","tAO":"sampler2D","aoSize":"vec2","aoStrength":"float","tReflection":"sampler2D","reflectionSize":"vec2","reflectionEnabled":"float","dustClock":"float","dustTextureAmount":"float","beamOrigin":"vec3","beamDirection":"vec3","beamCosines":"vec2","beamRange":"float","beamStrength":"float","beaconOrigin":"vec3","beaconDirection":"vec3","beaconStrength":"float","tVolume":"sampler2D","volumeSize":"vec2","volumeEnabled":"float","volumeDensity":"float","volumeGround":"float","volumeDaylight":"float","volumeFogColor":"vec3","volumeEye":"vec3","volumeSunColor":"vec3","volumeSunDirection":"vec3","volumeInverseProjection":"mat4","volumeCameraWorld":"mat4"});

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


	const aerosolHash = /*@__PURE__*/ Fn( ( [ p_immutable ] ) => {

		const p = (p_immutable.toVar()).toVar();
		p.assign( fract( p.mul( .1031 ) ) );
		p.addAssign( dot( p, p.yzx.add( 33.33 ) ) );

		return fract( p.x.add( p.y ).mul( p.z ) );

	}, { p: 'vec3', return: 'float' } );

	const aerosolNoise = /*@__PURE__*/ Fn( ( [ p ] ) => {

		const i = (floor( p )).toVar(), f = (fract( p )).toVar();
		f.assign( f.mul( f ).mul( sub( 3., mul( 2., f ) ) ) );

		return mix( mix( mix( aerosolHash( i ), aerosolHash( i.add( vec3( 1, 0, 0 ) ) ), f.x ), mix( aerosolHash( i.add( vec3( 0, 1, 0 ) ) ), aerosolHash( i.add( vec3( 1, 1, 0 ) ) ), f.x ), f.y ), mix( mix( aerosolHash( i.add( vec3( 0, 0, 1 ) ) ), aerosolHash( i.add( vec3( 1, 0, 1 ) ) ), f.x ), mix( aerosolHash( i.add( vec3( 0, 1, 1 ) ) ), aerosolHash( i.add( vec3( 1, 1, 1 ) ) ), f.x ), f.y ), f.z );

	}, { p: 'vec3', return: 'float' } );

	const aerosolDensity = /*@__PURE__*/ Fn( ( [ world ] ) => {

		const p = (world.sub( vec3( dustClock.mul( .07 ), 0., dustClock.mul( .025 ) ) )).toVar();
		const density = (add( .62, aerosolNoise( p.mul( .18 ) ).mul( .65 ) ).add( aerosolNoise( p.mul( .8 ) ).mul( .20 ) )).toVar();

		return mix( 1., density, dustTextureAmount );

	}, { world: 'vec3', return: 'float' } );




	const headlampInterval = /*@__PURE__*/ Fn( ( [ offset, ray, axis, end ] ) => {

		const od = (dot( offset, axis )).toVar(), rd = (dot( ray, axis )).toVar(), lo = (float( 0. )).toVar(), hi = (end).toVar();

		If( abs( rd ).lessThan( .00001 ), () => {

			If( od.lessThan( .015 ).or( od.greaterThan( beamRange ) ), () => {

				return vec2( 0. );

			} );

		} ).Else( () => {

			const a = (sub( .015, od ).div( rd )).toVar(), b = (beamRange.sub( od ).div( rd )).toVar();
			lo.assign( max( lo, min( a, b ) ) );
			hi.assign( min( hi, max( a, b ) ) );

		} );

		If( hi.lessThanEqual( lo ), () => {

			return vec2( 0. );

		} );

		const c2 = (beamCosines.x.mul( beamCosines.x )).toVar();
		const a = (rd.mul( rd ).sub( c2 )).toVar(), b = (mul( 2., od.mul( rd ).sub( c2.mul( dot( offset, ray ) ) ) )).toVar(), c = (od.mul( od ).sub( c2.mul( dot( offset, offset ) ) )).toVar();

		If( abs( a ).lessThan( .000001 ), () => {

			If( abs( b ).lessThan( .000001 ), () => {

				If( c.lessThan( 0. ), () => {

					return vec2( 0. );

				} );

			} ).ElseIf( b.greaterThan( 0. ), () => {

				lo.assign( max( lo, c.negate().div( b ) ) );

			} ).Else( () => {

				hi.assign( min( hi, c.negate().div( b ) ) );

			} );

		} ).Else( () => {

			const disc = (b.mul( b ).sub( mul( 4., a ).mul( c ) )).toVar();

			If( disc.lessThan( 0. ), () => {

				If( a.lessThan( 0. ), () => {

					return vec2( 0. );

				} );

			} ).Else( () => {

				const root = (sqrt( max( 0., disc ) )).toVar(), r0 = (b.negate().sub( root ).div( mul( 2., a ) )).toVar(), r1 = (b.negate().add( root ).div( mul( 2., a ) )).toVar(), entry = (min( r0, r1 )).toVar(), exit = (max( r0, r1 )).toVar();

				If( a.lessThan( 0. ), () => {

					lo.assign( max( lo, entry ) );
					hi.assign( min( hi, exit ) );

				} ).ElseIf( lo.lessThan( entry ), () => {

					hi.assign( min( hi, entry ) );

				} ).Else( () => {

					lo.assign( max( lo, exit ) );

				} );

			} );

		} );

		return select( hi.greaterThan( lo ), vec2( lo, hi ), vec2( 0. ) );

	}, { offset: 'vec3', ray: 'vec3', axis: 'vec3', end: 'float', return: 'vec2' } );

	const headlampCone = /*@__PURE__*/ Fn( ( [ ray, end, origin, axis ] ) => {

		const offset = (eye.sub( origin )).toVar();
		const interval = (headlampInterval( offset, ray, axis, end )).toVar();

		If( interval.y.lessThanEqual( interval.x ), () => {

			return 0.;

		} );

		const sum = (float( 0. )).toVar();

		Loop( 2, ( { i } ) => {

			const t = (mix( interval.x, interval.y, float( i ).add( .5 ).mul( .5 ) )).toVar();
			const q = (offset.add( ray.mul( t ) )).toVar();
			const distance = (max( length( q ), .001 )).toVar(), cone = (smoothstep( beamCosines.x, beamCosines.y, dot( q, axis ).div( distance ) )).toVar();
			const attenuation = (pow( sub( 1., pow( clamp( distance.div( beamRange ), 0., 1. ), 4. ) ), 2. ).div( add( 1., distance.mul( distance ).mul( .012 ) ) )).toVar();
			sum.addAssign( cone.mul( attenuation ).mul( aerosolDensity( eye.add( ray.mul( t ) ) ) ) );

		} );

		return sum.mul( interval.y.sub( interval.x ) ).mul( .5 );

	}, { ray: 'vec3', end: 'float', origin: 'vec3', axis: 'vec3', return: 'float' } );



	const beaconInterval = /*@__PURE__*/ Fn( ( [ ray, offset, axis, lo, hi ] ) => {

		If( hi.lessThanEqual( lo ), () => {

			return 0.;

		} );

		const sum = (float( 0. )).toVar();

		Loop( 4, ( { i } ) => {

			const t = (mix( lo, hi, float( i ).add( .5 ).div( 4. ) )).toVar();
			const p = (offset.add( ray.mul( t ) )).toVar();
			const axial = (dot( p, axis )).toVar();
			const radial = (length( p.sub( axis.mul( axial ) ) ).div( max( .4, axial.mul( .0953 ) ) )).toVar();
			const feather = (sub( 1., smoothstep( .48, 1., radial ) )).toVar();
			const attenuation = (exp( t.negate().mul( .0025 ) ).div( pow( add( 1., axial.mul( .012 ) ), 2. ) )).toVar();
			sum.addAssign( feather.mul( attenuation ).mul( aerosolDensity( offset.add( ray.mul( t ) ).add( beaconOrigin ) ) ) );

		} );

		return sum.mul( hi.sub( lo ) ).mul( .25 );

	}, { ray: 'vec3', offset: 'vec3', axis: 'vec3', lo: 'float', hi: 'float', return: 'float' } );

	const beaconCone = /*@__PURE__*/ Fn( ( [ ray, end, axis ] ) => {

		const offset = (eye.sub( beaconOrigin )).toVar();
		const od = (dot( offset, axis )).toVar(), rd = (dot( ray, axis )).toVar();
		const lo = (float( 0. )).toVar(), hi = (end).toVar();

		If( abs( rd ).lessThan( .00001 ), () => {

			If( od.lessThan( 4. ).or( od.greaterThan( 400. ) ), () => {

				return 0.;

			} );

		} ).Else( () => {

			const a = (sub( 4., od ).div( rd )).toVar(), b = (sub( 400., od ).div( rd )).toVar();
			lo.assign( max( lo, min( a, b ) ) );
			hi.assign( min( hi, max( a, b ) ) );

		} );

		If( hi.lessThanEqual( lo ), () => {

			return 0.;

		} );

		const c2 = (float( .991002 )).toVar();

		// cos(.095)^2: matches the surface SpotLight aperture.

		const a = (rd.mul( rd ).sub( c2 )).toVar(), b = (mul( 2., od.mul( rd ).sub( c2.mul( dot( offset, ray ) ) ) )).toVar(), c = (od.mul( od ).sub( c2.mul( dot( offset, offset ) ) )).toVar();

		If( abs( a ).lessThan( .000001 ), () => {

			If( abs( b ).lessThan( .000001 ), () => {

				return select( c.greaterThanEqual( 0. ), beaconInterval( ray, offset, axis, lo, hi ), 0. );

			} );

			const root = (c.negate().div( b )).toVar();

			If( b.greaterThan( 0. ), () => {

				lo.assign( max( lo, root ) );

			} ).Else( () => {

				hi.assign( min( hi, root ) );

			} );

			return beaconInterval( ray, offset, axis, lo, hi );

		} );

		const disc = (b.mul( b ).sub( mul( 4., a ).mul( c ) )).toVar();

		If( disc.lessThan( 0. ), () => {

			return select( a.greaterThan( 0. ), beaconInterval( ray, offset, axis, lo, hi ), 0. );

		} );

		const r = (sqrt( max( 0., disc ) )).toVar(), r0 = (b.negate().sub( r ).div( mul( 2., a ) )).toVar(), r1 = (b.negate().add( r ).div( mul( 2., a ) )).toVar();
		const entry = (min( r0, r1 )).toVar(), exit = (max( r0, r1 )).toVar();

		If( a.lessThan( 0. ), () => {

			return beaconInterval( ray, offset, axis, max( lo, entry ), min( hi, exit ) );

		} );

		return beaconInterval( ray, offset, axis, lo, min( hi, entry ) ).add( beaconInterval( ray, offset, axis, max( lo, exit ), hi ) );

	}, { ray: 'vec3', end: 'float', axis: 'vec3', return: 'float' } );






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

	const nativeStage = /*@__PURE__*/ Fn( ( [ frameUV,frameCoordinate ] ) => {

		const result = (vec4( 0. )).toVar();
		const center = (tDiffuse.sample( frameUV ).level(0)).toVar();
		const depth = (tDepth.sample( frameUV ).level(0).x).toVar();
		const distance = (near.mul( far ).div( max( .00001, far.sub( depth.mul( far.sub( near ) ) ) ) )).toVar();
		const color = (applyWetReflection( center.rgb, frameUV, distance )).toVar();

		// Camera reprojection, only on scenery beyond the car. Three bounded taps
		// imitate a short shutter without history buffers or temporal ghost trails.

		If( motionAmount.greaterThan( 0. ).and( distance.greaterThan( 10. ) ).and( depth.lessThan( .9999999 ) ), () => {

			const world = (inverseViewProjection.mul( nativeClip( frameUV, depth ) )).toVar();
			world.divAssign( world.w );
			const prior = (previousViewProjection.mul( world )).toVar();

			If( prior.w.greaterThan( 0. ), () => {

				const motion = (frameUV.sub( nativeScreen( prior ) ).mul( resolution ).mul( .46 )).toVar();
				motion.mulAssign( min( 1., div( 4.2, max( length( motion ), .0001 ) ) ) );
				motion.divAssign( resolution );
				const trail = (color).toVar();
				const total = (float( 1. )).toVar();

				Loop( { start: 1, end: 3, condition: '<=' }, ( { i } ) => {

					const q = (clamp( frameUV.sub( motion.mul( float( i ) ).div( 3. ) ), vec2( .001 ), vec2( .999 ) )).toVar();
					const sd = (tDepth.sample( q ).level(0).x).toVar();
					const sl = (near.mul( far ).div( max( .00001, far.sub( sd.mul( far.sub( near ) ) ) ) )).toVar();
					const weight = (step( abs( sl.sub( distance ) ), max( 1., distance.mul( .15 ) ) )).toVar();
					trail.addAssign( tDiffuse.sample( q ).level(0).rgb.mul( weight ) );
					total.addAssign( weight );

				} );

				color.assign( mix( color, trail.div( total ), motionAmount.mul( smoothstep( 10., 22., distance ) ) ) );

			} );

		} );

		color.assign( applySoftOcclusion( color, frameUV, distance ) );

		// Each beam begins at its own fitted lens, including at close range.

		If( beamStrength.greaterThan( .001 ).and( volumeEnabled.lessThan( .5 ) ), () => {

			const hit = (inverseViewProjection.mul( nativeClip( frameUV, depth ) )).toVar();
			hit.divAssign( hit.w );
			const viewRay = (normalize( hit.xyz.sub( eye ) )).toVar();
			const span = (min( length( hit.xyz.sub( eye ) ), beamRange )).toVar();
			const glow = (headlampCone( viewRay, span, beamOrigin.element( 0 ), beamDirection.element( 0 ) ).add( headlampCone( viewRay, span, beamOrigin.element( 1 ), beamDirection.element( 1 ) ) )).toVar();
			color.addAssign( vec3( 1., .78, .48 ).mul( glow ).mul( .0012 ).mul( beamStrength ) );

		} );

		If( beaconStrength.greaterThan( .001 ), () => {

			const hit = (inverseViewProjection.mul( nativeClip( frameUV, depth ) )).toVar();
			hit.divAssign( hit.w );
			const ray = (normalize( hit.xyz.sub( eye ) )).toVar();
			const end = (min( length( hit.xyz.sub( eye ) ), 1600. )).toVar();
			const glow = (beaconCone( ray, end, beaconDirection ).add( beaconCone( ray, end, beaconDirection.negate() ) )).toVar();
			color.addAssign( vec3( 1., .84, .62 ).mul( glow ).mul( beaconStrength ).mul( .012 ) );

		} );

		color.assign( applyVolume( color, frameUV, distance ) );
		result.assign( vec4( color, center.a ) );

		return result;

	});
 return nativeStage(vUv,gl_FragCoord.xy);
}
