// Native TSL version of the existing bounded photo pass. WebGPU depth is 0..1.
import {sub,vec4,Fn,vec2,If,float,select,abs,add,Loop,max,smoothstep,clamp,mix,mul,dot,pow,sqrt,cos,sin,vec3} from 'three/tsl';
import {stageBindings} from './stage.js';
import {createNativeClip,createSoftOcclusion,createWetReflection,createThinSurfaceFog,createVolumeComposite} from './optical-compositors.js';
export function photoStage(uniforms){
 const {vUv,gl_FragCoord,tDiffuse,tDepth,near,far,focusDistance,focalLength,fStop,finder,frame,tAO,aoSize,aoStrength,tReflection,reflectionSize,reflectionEnabled,tVolume,volumeSize,volumeEnabled,volumeDensity,volumeHill,volumeGround,volumeDaylight,volumeFogColor,volumeEye,volumeSunColor,volumeSunDirection,volumeInverseProjection,volumeCameraWorld}=stageBindings(uniforms,{"tDiffuse":"sampler2D","tDepth":"sampler2D","near":"float","far":"float","focusDistance":"float","focalLength":"float","fStop":"float","finder":"float","frame":"vec4","tAO":"sampler2D","aoSize":"vec2","aoStrength":"float","tReflection":"sampler2D","reflectionSize":"vec2","reflectionEnabled":"float","tVolume":"sampler2D","volumeSize":"vec2","volumeEnabled":"float","volumeDensity":"float","volumeHill":"vec4","volumeGround":"float","volumeDaylight":"float","volumeFogColor":"vec3","volumeEye":"vec3","volumeSunColor":"vec3","volumeSunDirection":"vec3","volumeInverseProjection":"mat4","volumeCameraWorld":"mat4"});

	const nativeClip = createNativeClip();


	const applySoftOcclusion = createSoftOcclusion({aoStrength,aoSize,tAO});

	const applyWetReflection = createWetReflection({reflectionEnabled,reflectionSize,tDepth,near,far,tReflection});

	const thinSurfaceFog = createThinSurfaceFog({volumeInverseProjection,nativeClip,tDepth,volumeCameraWorld,volumeEye,volumeGround,volumeDensity,volumeHill,volumeSunDirection,volumeFogColor,volumeDaylight,volumeSunColor});

	const applyVolume = createVolumeComposite({volumeEnabled,volumeSize,tDepth,near,far,tVolume,thinSurfaceFog});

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
