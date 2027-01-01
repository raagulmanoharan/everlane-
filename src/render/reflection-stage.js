// Native TSL version of the existing bounded reflection pass. WebGPU depth is 0..1.
import {uniformTexture,sub,vec3,vec4,Fn,vec2,fract,dot,floor,mul,mix,smoothstep,add,abs,max,min,step,exp,lessThan,any,greaterThan,If,float,Loop,div,select,cross,normalize,reflect,clamp,length,int,Break,Continue} from 'three/tsl';
import {noise2 as wetNoise,pooledWater,roadGrain} from './surface-nodes.js';
import {stageBindings} from './stage.js';
export function reflectionStage(uniforms){
 // The county mask and the legacy road profile start out sharing a
 // placeholder. A mergeable binding would silently reuse the 129x1 profile.
 const roadMask=uniformTexture(uniforms.roadMask.value).onRenderUpdate(function(){this.value=uniforms.roadMask.value;});
 roadMask.onReference(function(){return this;});
 const {vUv,tDepth,tColor,roadProfile,inverseProjection,projection,cameraWorld,viewMatrixSSR,sourceSize,profileRange,wetness,snow,airDensity,steps,roadMaskRange,useRoadMask}=stageBindings(uniforms,{"tDepth":"sampler2D","tColor":"sampler2D","roadProfile":"sampler2D","inverseProjection":"mat4","projection":"mat4","cameraWorld":"mat4","viewMatrixSSR":"mat4","sourceSize":"vec2","profileRange":"vec2","wetness":"float","snow":"float","airDensity":"float","steps":"float","roadMaskRange":"vec4","useRoadMask":"float"});

	const nativeClip = /*@__PURE__*/ Fn( ( [ q, depth ] ) => {

		return vec4( q.x.mul( 2. ).sub( 1. ), sub( 1., q.y.mul( 2. ) ), depth, 1. );

	}, { q: 'vec2', depth: 'float', return: 'vec4' } );

	const nativeScreen = /*@__PURE__*/ Fn( ( [ clip ] ) => {

		return vec2( clip.x.div( clip.w ).mul( .5 ).add( .5 ), sub( .5, clip.y.div( clip.w ).mul( .5 ) ) );

	}, { clip: 'vec4', return: 'vec2' } );

	// The road mask already contains the two exact slopes used to lay the
	// asphalt. Interpolate four planes on *one* deck. Differencing adjacent
	// depth pixels at grazing angles produces a flickering reflected horizon.
    const pavement = Fn(([world,cell,layer])=>{
      const uv=cell.add(.5).div(256).toVar();
      const plane=roadMask.sample(vec2(uv.x,uv.y.add(layer).mul(.5))).level(0).toVar();
      const center=roadMaskRange.xy.add(cell.add(.5).mul(roadMaskRange.w));
      const y=plane.x.add(dot(plane.yz,world.xz.sub(center)));
      return vec3(plane.yz,plane.w.mul(sub(1,step(.13,abs(world.y.sub(y))))));
    },{world:'vec3',cell:'vec2',layer:'float',return:'vec3'});

    const countyReflectionSurface=Fn(([world])=>{
      const grid=world.xz.sub(roadMaskRange.xy).div(roadMaskRange.w).sub(.5).toVar();
      const cell=floor(grid).toVar(),f=fract(grid).toVar();
      If(any(lessThan(cell,vec2(0))).or(any(greaterThan(cell,vec2(254)))),()=>{return vec3(0);});
      Loop({start:0,end:2,name:'layer'},({layer})=>{
        const k=float(layer);
        const a=pavement(world,cell,k).toVar(),b=pavement(world,cell.add(vec2(1,0)),k).toVar();
        const c=pavement(world,cell.add(vec2(0,1)),k).toVar(),d=pavement(world,cell.add(1),k).toVar();
        If(a.z.mul(b.z).mul(c.z).mul(d.z).greaterThan(.5),()=>{
          return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
        });
      });
      return vec3(0);
    },{world:'vec3',return:'vec3'});

	const positionAt = /*@__PURE__*/ Fn( ( [ uv ] ) => {

		const p = (inverseProjection.mul( nativeClip( uv, tDepth.sample( uv ).level(0).r ) )).toVar();

		return p.xyz.div( p.w );

	}, { uv: 'vec2', return: 'vec3' } );

	const projectAt = /*@__PURE__*/ Fn( ( [ p ] ) => {

		const clip = (projection.mul( vec4( p, 1. ) )).toVar();

		return nativeScreen( clip );

	}, { p: 'vec3', return: 'vec2' } );

	const nativeStage = /*@__PURE__*/ Fn( ( [ frameUV ] ) => {

		const result = (vec4( 0. )).toVar();
		result.assign( vec4( 0. ) );
		const p = (positionAt( frameUV )).toVar();
		const z = (p.z.negate()).toVar();

		If( z.lessThan( 1. ).or( z.greaterThan( 100. ) ).or( wetness.lessThan( .30 ) ).or( snow.greaterThan( .8 ) ), () => {

			return result;

		} );

		const world = (cameraWorld.mul( vec4( p, 1. ) ).xyz).toVar();

		const wn=vec3(0,1,0).toVar();
        const pixel=div(1.,sourceSize).toVar();
        If( useRoadMask.greaterThan( .5 ), () => {

			const plane=countyReflectionSurface(world).toVar();
            wn.xz.assign(plane.xy.negate());
            If( plane.z.lessThan( .5 ), () => {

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

			wn.assign(normalize(cameraWorld.mul(vec4(n,0.)).xyz));
		} );

        const water=pooledWater(world.xz,wetness,snow,roadGrain(world.xz),length(p)).toVar();
        const film=smoothstep(.30,.95,wetness).mul(sub(1.,snow)).toVar();
        If(film.lessThan(.22).and(water.lessThan(.025)),()=>{return result;});
        wn.xz.addAssign( vec2( wetNoise( world.xz.mul( 3.7 ) ), wetNoise( world.xz.mul( 3.7 ).add( 19. ) ) ).sub( .5 ).mul(mix(.023,.006,water)) );
		const n=( normalize( viewMatrixSSR.mul( vec4( normalize( wn ), 0. ) ).xyz ) ).toVar();
		const incident = (normalize( p )).toVar(), ray = (reflect( incident, n )).toVar(), origin = (p.add( n.mul( .09 ) )).toVar();
        // Adapted from Strada src/surface.js (Leonxlnx, MIT). Separate the
        // broad, weak film from the smooth meniscus. Weight local hits more
        // than distant radiance already represented by the environment map.
        const grazing=sub(1.,dot(incident.negate(),n).clamp()).pow(3.16).toVar();
        const reflectivity=film.mul(grazing.mul(.212).add(.023))
          .add(water.mul(grazing.mul(.34).add(.235))).mul(sub(1.,smoothstep(62,99,z))).toVar();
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

				const blur=pixel.mul(mix(3.25,.74,water)).toVar();
				const reflected = (tColor.sample( uv.add( vec2( blur.x, 0. ) ) ).level(0).rgb.add( tColor.sample( uv.sub( vec2( blur.x, 0. ) ) ).level(0).rgb ).add( tColor.sample( uv.add( vec2( 0., blur.y ) ) ).level(0).rgb ).add( tColor.sample( uv.sub( vec2( 0., blur.y ) ) ).level(0).rgb ).mul( .25 )).toVar();
				confidence.mulAssign( exp( airDensity.negate().mul( hi ).mul( .55 ) ) );
				result.assign( vec4( reflected, confidence.mul(reflectivity).clamp(0.,.60) ) );

				return result;

			} );

			lastT.assign( t );

		} );

        // A finite trace misses the horizon even on a perfectly flat road.
        // Project the reflected direction to infinity only for a miss.
        // The depth threshold rejects the cabin, car and other nearby
        // occluders. Offscreen rays retain the existing environment lighting.
        If(ray.z.lessThan(-.15).and(reflectivity.greaterThan(.014)),()=>{
          const skyUV=projectAt(ray).toVar();
          const edge=min(min(skyUV.x,skyUV.y),min(sub(1.,skyUV.x),sub(1.,skyUV.y)));
          If(edge.greaterThan(.001),()=>{
            const depth=positionAt(skyUV).z.negate();
            const distant=smoothstep(z.add(span.mul(.70)),z.add(span.mul(1.50)),depth);
            const valid=smoothstep(.002,.065,edge).mul(distant);
            const horizon=tColor.sample(skyUV).level(0).rgb;
            // Gentle highlight rolloff on the open sky. Direct sun and
            // point lights already have separate specular lobes.
            const radiance=horizon.div(horizon.mul(1.4).add(1.));
            result.assign(vec4(radiance,reflectivity.mul(valid).mul(.50)));
          });
        });
		return result;

	}, {frameUV:'vec2',return:'vec4'} );
 return nativeStage(vUv);
}
