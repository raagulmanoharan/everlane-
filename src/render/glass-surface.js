import {atan, length, smoothstep, sub, mul, clamp, asin, min, mix, Fn, If, vec2, dot, sin, fract, floor, add, pow, abs, step, dFdx, dFdy, max, vec3, struct, normalize, cross, sign} from 'three/tsl';
import {maxSweep,blades} from '../wiper-drive.js';
import {stageBindings} from './stage.js';
export function glassSurfaceGraph(uniforms){
const {glassMin,glassMax,glassTime,glassRain,glassWetness,glassRunoff,glassSourceDust,glassWiperOrigin,glassWiperU,glassWiperV,glassWiperNormal,glassWiperPivotA,glassWiperPivotB,glassWiperSize,glassWiperRadii,glassWiperBase,glassSweep}=stageBindings(uniforms,{"glassMin":"vec3","glassMax":"vec3","glassTime":"float","glassRain":"float","glassWetness":"float","glassRunoff":"float","glassSourceDust":"float","glassWiperOrigin":"vec3","glassWiperU":"vec3","glassWiperV":"vec3","glassWiperNormal":"vec3","glassWiperPivotA":"vec2","glassWiperPivotB":"vec2","glassWiperSize":"vec2","glassWiperRadii":"vec2","glassWiperBase":"vec2","glassSweep":"sampler2D"});

	const sweptGlass = /*@__PURE__*/ Fn( ( [ p, pivot, base, radius ] ) => {

		const d = (p.sub( pivot )).toVar();
        // The rubber is offset from its rotating spindle. Find the actual
        // angle at which the blade crosses this point, including its heel.
        const r=length(d).max(.001).toVar();
        const a=atan(d.y,d.x).sub(base).sub(asin(clamp(r.reciprocal().mul(blades[0].offset),0,1))).toVar();
        const inside=smoothstep(blades[0].inner-.003,blades[0].inner+.003,r)
          .mul(sub(1,smoothstep(radius.sub(.003),radius.add(.003),r)))
          .mul(smoothstep(-.009,.002,a)).mul(sub(1,smoothstep(maxSweep-.002,maxSweep+.009,a)));
        const water=glassSweep.sample(vec2(a.div(maxSweep).clamp(),.5)).r.toVar();
        // Thin radial streaks remain on a newly wiped pane.
        const film=sin(r.mul(589)).mul(.5).add(.5).pow(12).mul(.042);
        return mix(1.,water.add(film.mul(sub(1.,water))),inside);

	}, { p: 'vec2', pivot: 'vec2', base: 'float', radius: 'float', return: 'float' } );

	const glassHash = /*@__PURE__*/ Fn( ( [ p ] ) => {

		return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ).mul( 43758.5453 ) );

	}, { p: 'vec2', return: 'float' } );

	const glassNoise = /*@__PURE__*/ Fn( ( [ p ] ) => {

		const i = (floor( p )).toVar(), f = (fract( p )).toVar();
		f.assign( f.mul( f ).mul( sub( 3., mul( 2., f ) ) ) );

		return mix( mix( glassHash( i ), glassHash( i.add( vec2( 1, 0 ) ) ), f.x ), mix( glassHash( i.add( vec2( 0, 1 ) ) ), glassHash( i.add( vec2( 1, 1 ) ) ), f.x ), f.y );

	}, { p: 'vec2', return: 'float' } );

	// A small persistent bead field, plus gravity-driven larger drops. The
	// amount fades in with precipitation, not merely with overcast skies.

	const glassDrops = /*@__PURE__*/ Fn( ( [ uv, moving, scale, population ] ) => {

		// Jittered, mostly empty cells at unrelated scales avoid a wallpaper
		// pattern. A long-tailed size distribution leaves a few large beads.

		const grid = (uv.mul( vec2( scale, scale.mul( .81 ) ) )).toVar();
		// Independent drainage channels. A drop sticks and runs faster than
        // its neighbour, with the same continuous trajectory under braking.
        const lane=glassHash(vec2(floor(grid.x),scale));
        const flow=glassRunoff.mul(mix(.6,2.4,lane));
        grid.y.addAssign(moving.mul(flow.add(sin(flow.mul(2.8)).mul(.21))));
		const cell = (floor( grid )).toVar(), f = (fract( grid ).sub( .5 )).toVar();
		const seed = (glassHash( cell.add( scale ) )).toVar();
		const centre = (vec2( glassHash( cell.add( 17.3 ) ), glassHash( cell.add( 41.9 ) ) ).sub( .5 )).toVar();
		centre.mulAssign( .73 );
		const d = (f.sub( centre )).toVar();
		const variance = (glassHash( cell.add( 81.2 ) )).toVar();
		d.x.mulAssign( mix( .8, 1.22, variance ) );
        d.x.addAssign(sin(d.y.mul(12).add(variance.mul(11))).mul(.014).mul(moving));
		d.y.mulAssign( mix( .86, 1.15, seed ).mul( sub( 1., moving.mul( .28 ) ) ) );

		// The small narrowing towards the top breaks perfectly oval beads.

		d.x.mulAssign( add( 1., clamp( d.y.mul( 2. ), - .3, .3 ) ) );
		const life=fract(glassTime.mul(.23).add(variance).add(seed));
        const growth=smoothstep(0,.09,life).mul(sub(1,smoothstep(.78,1,life)));
        const radius = add(.049,pow(seed,2.4).mul(.146)).mul(mix(.44,1,growth)).toVar();
		const dist = (length( d )).toVar();
		const bead = (sub( 1., smoothstep( radius.mul( .15 ), radius, dist ) )).toVar();
		const rim = (sub( 1., smoothstep( radius.mul( .72 ), radius.mul( 1.03 ), dist ) ).mul( sub( 1., bead ) )).toVar();
		const trail = (sub( 1., smoothstep( .009, .029, abs( d.x ) ) ).mul( sub( 1., smoothstep( .045, .37, d.y ) ) ).mul( step( 0., d.y ) ).mul( moving ).mul( .38 )).toVar();
		const exists = (step( sub( 1., population ), glassHash( cell.add( 127.1 ) ) )).toVar();
		const footprint = (max( length( dFdx( grid ) ), length( dFdy( grid ) ) )).toVar();

		return vec3( bead, rim, trail ).mul( exists ).mul( sub( 1., smoothstep( .3, 1., footprint ) ) );

	}, { uv: 'vec2', moving: 'float', scale: 'float', population: 'float', return: 'vec3' } );

	const GlassState = struct( {
		color: 'vec4',
		normal: 'vec3',
		roughness: 'float',
		height: 'float',
		coating: 'float',
		fresnel: 'float'
	}, 'GlassState' );

	const glassSurface = /*@__PURE__*/ Fn( ( [ baseColor, baseNormal, baseRoughness, opacity, vGlassPosition, vGlassSurfaceNormal, vViewPosition ] ) => {

		const diffuseColor = (baseColor).toVar();
		const uploadedDust = diffuseColor.a.mul( glassSourceDust ).toVar();
		const normal = (baseNormal).toVar();
		const roughnessFactor = (baseRoughness).toVar();
		const glassExtent = (max( glassMax.sub( glassMin ), vec3( .01 ) )).toVar();
		const glassSide = (step( abs( vGlassSurfaceNormal.z ), abs( vGlassSurfaceNormal.x ) )).toVar();
		const glassUV = (mix( vGlassPosition.xy, vGlassPosition.zy, glassSide )).toVar();
		const glassY = (vGlassPosition.y.sub( glassMin.y ).div( glassExtent.y )).toVar();
		const glassEdge = (pow( sub( 1., smoothstep( .025, .22, glassY ) ), 2. ).mul( .85 ).add( pow( smoothstep( .83, .99, glassY ), 2. ).mul( .35 ) )).toVar();
		const glassMottle = (glassNoise( glassUV.mul( 27. ) ).mul( glassNoise( glassUV.mul( 6.1 ).add( 19. ) ) )).toVar();
		const glassDirt = (clamp( glassEdge.mul( add( .4, glassMottle.mul( .7 ) ) ), 0., 1. )).toVar();

		// Tiny isolated mineral specks, deliberately sparse across the clear area.

		const glassSpeck = (smoothstep( .88, .98, glassNoise( glassUV.mul( 320. ) ) ).mul( .025 )).toVar();
		const glassLocal = (vGlassPosition.sub( glassWiperOrigin )).toVar();
		const glassPlane = (vec2( dot( glassLocal, glassWiperU ), dot( glassLocal, glassWiperV ) )).toVar();
		const glassOnWindshield = (sub( 1., smoothstep( .05, .085, abs( dot( glassLocal, glassWiperNormal ) ) ) ).mul( smoothstep( .55, .75, abs( dot( normalize( vGlassSurfaceNormal ), glassWiperNormal ) ) ) )).toVar();
		glassOnWindshield.mulAssign( sub( 1., smoothstep( glassWiperSize.x.mul( .5 ), glassWiperSize.x.mul( .5 ).add( .02 ), abs( glassPlane.x ) ) ) );
		glassOnWindshield.mulAssign( sub( 1., smoothstep( glassWiperSize.y.mul( .5 ), glassWiperSize.y.mul( .5 ).add( .02 ), abs( glassPlane.y ) ) ) );
		// Edge deposits follow the actual windshield frame, including its sides.

		const frameEdge = (pow( clamp( max( abs( glassPlane.x ).div( glassWiperSize.x.mul( .5 ) ), abs( glassPlane.y ).div( glassWiperSize.y.mul( .5 ) ) ), 0., 1. ), 9. )).toVar();
		glassDirt.assign( clamp( glassDirt.add( glassOnWindshield.mul( frameEdge ).mul( add( .25, glassMottle.mul( .5 ) ) ) ), 0., 1. ) );
		// Skip all three bead fields and the swept arcs on a dry window.
		const glassBeads = vec3( 0. ).toVar(), glassMoving = vec3( 0. ).toVar();
		If( glassWetness.greaterThan( 0. ).or( glassRain.greaterThan( 0. ) ), () => {
			const glassCleared = (min( sweptGlass( glassPlane, glassWiperPivotA, glassWiperBase.x, glassWiperRadii.x ), sweptGlass( glassPlane, glassWiperPivotB, glassWiperBase.y, glassWiperRadii.y ) )).toVar();
			const glassWipeMask = (mix( 1., glassCleared, glassOnWindshield )).toVar();

			// Use metres along the raked glass rather than squashing drops in world Y.
            const wetUV=mix(glassUV,glassPlane,glassOnWindshield).toVar();
            // New droplets accumulate at different times after each pass.
            // A common gain across the arc made all beads reappear together.
            const arrival=glassHash(floor(wetUV.mul(34.))).mul(.46);
            const fresh=smoothstep(arrival,arrival.add(.52),glassWipeMask);
            const residual=mix(glassWipeMask,fresh,.78);
            glassBeads.assign( glassDrops( wetUV, 0., 34., .68 ).add( glassDrops( wetUV.add( vec2( 1.7, 6.4 ) ), 0., 81., .53 ).mul( .55 ) ).mul( glassWetness ).mul( residual ) );
			glassMoving.assign( glassDrops( wetUV.add( vec2( 3.6, 2.1 ) ), 1., 22., .31 ).mul( glassRain ).mul( glassWipeMask ) );
		} );
		const glassHeight = (glassBeads.x.add( glassMoving.x ).mul( .00068 ).add( glassBeads.z.add( glassMoving.z ).mul( .00019 ) )).toVar();
		const glassRim = (glassBeads.y.add( glassMoving.y )).toVar();
		diffuseColor.rgb.assign( mix( diffuseColor.rgb, vec3( .23, .25, .19 ), glassDirt.mul( .40 ) ) );
		// The source atlas includes opaque texels. Let these catch light along
		// the seals without laying an opaque film across the driver's view.
		const coating = glassDirt.mul( uploadedDust.mul( .025 ).add( .05 ) )
			.add( glassSpeck ).add( glassRim.mul( .055 ) ).clamp( 0., .10 ).toVar();
		roughnessFactor.assign( clamp( roughnessFactor.add( glassDirt.mul( .12 ) ), .025, .20 ) );
		const glassQx = (dFdx( vViewPosition.negate() )).toVar(), glassQy = (dFdy( vViewPosition.negate() )).toVar();
		const glassRx = (cross( glassQy, normal )).toVar(), glassRy = (cross( normal, glassQx )).toVar();
		const glassDet = (dot( glassQx, glassRx )).toVar();
		const glassGradient = (sign( glassDet ).mul( dFdx( glassHeight ).mul( glassRx ).add( dFdy( glassHeight ).mul( glassRy ) ) )).toVar();
		normal.assign( normalize( max( abs( glassDet ), 1.e-10 ).mul( normal ).sub( glassGradient ) ) );

		// Grazing angles catch the sky while straight-ahead vision stays clear.

		const glassFresnel = sub( 1., abs( dot( normal, normalize( vViewPosition ) ) ) ).clamp().pow( 5. ).toVar();
		diffuseColor.a.assign( opacity.add( coating ).add( glassFresnel.mul( .13 ) ) );

		return GlassState( diffuseColor, normal, roughnessFactor, glassHeight, coating, glassFresnel );

	});
return glassSurface;
}
