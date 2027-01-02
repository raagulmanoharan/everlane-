// Native TSL version of the existing bounded focus pass. WebGPU depth is 0..1.
import {sub,vec4,Fn,vec2,If,float,floor,fract,select,abs,add,exp,Loop,max,smoothstep,min,clamp,mix,dot,mul,vec3,sqrt,length,pow,normalize,div,step} from 'three/tsl';
import {dippedBeam,reflectorCos} from './low-beam.js';
import {stageBindings} from './stage.js';
import {createNativeClip,createSoftOcclusion,createWetReflection,createThinSurfaceFog,createVolumeComposite} from './optical-compositors.js';
export function focusStage(uniforms){
 const {vUv,inverseViewProjection,previousViewProjection,motionAmount,chase,eye,tDiffuse,tDepth,near,far,resolution,tAO,aoSize,aoStrength,tReflection,reflectionSize,reflectionEnabled,dustClock,dustTextureAmount,beamOrigin,beamDirection,beamUp,beamRange,beamStrength,beaconOrigin,beaconDirection,beaconStrength,tVolume,volumeSize,volumeEnabled,volumeDensity,volumeHill,volumeGround,volumeDaylight,volumeFogColor,volumeEye,volumeSunColor,volumeSunDirection,volumeInverseProjection,volumeCameraWorld}=stageBindings(uniforms,{"inverseViewProjection":"mat4","previousViewProjection":"mat4","motionAmount":"float","chase":"float","eye":"vec3","tDiffuse":"sampler2D","tDepth":"sampler2D","near":"float","far":"float","resolution":"vec2","tAO":"sampler2D","aoSize":"vec2","aoStrength":"float","tReflection":"sampler2D","reflectionSize":"vec2","reflectionEnabled":"float","dustClock":"float","dustTextureAmount":"float","beamOrigin":"vec3","beamDirection":"vec3","beamUp":"vec3","beamRange":"float","beamStrength":"float","beaconOrigin":"vec3","beaconDirection":"vec3","beaconStrength":"float","tVolume":"sampler2D","volumeSize":"vec2","volumeEnabled":"float","volumeDensity":"float","volumeHill":"vec4","volumeGround":"float","volumeDaylight":"float","volumeFogColor":"vec3","volumeEye":"vec3","volumeSunColor":"vec3","volumeSunDirection":"vec3","volumeInverseProjection":"mat4","volumeCameraWorld":"mat4"});

	const nativeClip = createNativeClip();

	const nativeScreen = /*@__PURE__*/ Fn( ( [ clip ] ) => {

		return vec2( clip.x.div( clip.w ).mul( .5 ).add( .5 ), sub( .5, clip.y.div( clip.w ).mul( .5 ) ) );

	}, { clip: 'vec4', return: 'vec2' } );

	const applySoftOcclusion = createSoftOcclusion({aoStrength,aoSize,tAO});

	const applyWetReflection = createWetReflection({reflectionEnabled,reflectionSize,tDepth,near,far,tReflection});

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

		const c2 = (float( reflectorCos * reflectorCos )).toVar();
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
			const distance = (max( length( q ), .001 )).toVar(), cone = (dippedBeam( dot( q, axis ).div( distance ), dot( q, beamUp ).div( distance ) )).toVar();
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

	const thinSurfaceFog = createThinSurfaceFog({volumeInverseProjection,nativeClip,tDepth,volumeCameraWorld,volumeEye,volumeGround,volumeDensity,volumeHill,volumeSunDirection,volumeFogColor,volumeDaylight,volumeSunColor});

	const applyVolume = createVolumeComposite({volumeEnabled,volumeSize,tDepth,near,far,tVolume,thinSurfaceFog});

	const nativeStage = /*@__PURE__*/ Fn( ( [ frameUV ] ) => {

		const result = (vec4( 0. )).toVar();
		const center = (tDiffuse.sample( frameUV ).level(0)).toVar();
		const depth = (tDepth.sample( frameUV ).level(0).x).toVar();
		const distance = (near.mul( far ).div( max( .00001, far.sub( depth.mul( far.sub( near ) ) ) ) )).toVar();
		const color = (applyWetReflection( center.rgb, frameUV, distance )).toVar();

		// Camera reprojection, only on scenery beyond the car. Three bounded taps
		// imitate a short shutter without history buffers or temporal ghost trails.

		// At the sides let the near verge carry the strongest sense of speed.
		// Keep the centre deep enough for the far bumper in a moving orbit.
		const edge = smoothstep(.22,.39,abs(frameUV.x.sub(.5))).mul(chase);
		const start = mix(10.,8.8,chase).sub(edge.mul(6.3));

		If( motionAmount.greaterThan( 0. ).and( distance.greaterThan( start ) ).and( depth.lessThan( .9999999 ) ), () => {

			const world = (inverseViewProjection.mul( nativeClip( frameUV, depth ) )).toVar();
			world.divAssign( world.w );
			const prior = (previousViewProjection.mul( world )).toVar();

			If( prior.w.greaterThan( 0. ), () => {

				const motion = (frameUV.sub( nativeScreen( prior ) ).mul( resolution ).mul( mix(.46,.72,chase) )).toVar();
				motion.mulAssign( min( 1., div( mix(4.2,8.,chase), max( length( motion ), .0001 ) ) ) );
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

				color.assign( mix( color, trail.div( total ), motionAmount.mul( smoothstep( start, mix(22.,14.,chase).sub(edge.mul(8.)), distance ) ) ) );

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
			color.addAssign( vec3( 1., .78, .48 ).mul( glow ).mul( .005 ).mul( beamStrength ) );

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
 return nativeStage(vUv);
}
