import {reference, atan, length, smoothstep, sub, mul, clamp, acos, mod, min, mix, Fn, vec2, dot, sin, fract, floor, add, pow, abs, step, dFdx, dFdy, max, vec3, struct, diffuseColor, normalize, cross, sign} from 'three/tsl';
import {stageBindings} from './stage.js';
export function glassSurfaceGraph(uniforms){
const {glassMin,glassMax,glassTime,glassRain,glassWetness,glassSpeed,glassSourceDust,glassWiperOrigin,glassWiperU,glassWiperV,glassWiperNormal,glassWiperPivotA,glassWiperPivotB,glassWiperSize,glassWiperRadii,glassWiperBase,glassWiperPhase,glassWiperEnabled}=stageBindings(uniforms,{"glassMin":"vec3","glassMax":"vec3","glassTime":"float","glassRain":"float","glassWetness":"float","glassSpeed":"float","glassSourceDust":"float","glassWiperOrigin":"vec3","glassWiperU":"vec3","glassWiperV":"vec3","glassWiperNormal":"vec3","glassWiperPivotA":"vec2","glassWiperPivotB":"vec2","glassWiperSize":"vec2","glassWiperRadii":"vec2","glassWiperBase":"vec2","glassWiperPhase":"float","glassWiperEnabled":"float"});









	const sweptGlass = /*@__PURE__*/ Fn( ( [ p, pivot, base, radius ] ) => {

		const d = (p.sub( pivot )).toVar();
		const a = (atan( d.y, d.x ).sub( base )).toVar(), r = (length( d )).toVar();
		const region = (smoothstep( .28, .32, r ).mul( sub( 1., smoothstep( radius.sub( .025 ), radius, r ) ) ).mul( smoothstep( - .02, .035, a ) ).mul( sub( 1., smoothstep( 1.15, 1.2, a ) ) )).toVar();
		const crossing = (acos( clamp( sub( 1., mul( 2., a ).div( 1.1868 ) ), - 1., 1. ) )).toVar();
		const age = (min( mod( glassWiperPhase.sub( crossing ).add( 6.283185 ), 6.283185 ), mod( glassWiperPhase.sub( sub( 6.283185, crossing ) ).add( 6.283185 ), 6.283185 ) )).toVar();
		const regrowth = (smoothstep( .12, 2.4, age )).toVar();

		return mix( 1., mix( .08, .8, regrowth ), region );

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
		grid.y.addAssign( glassTime.mul( moving ).mul( add( .10, glassSpeed.mul( .0007 ) ) ) );
		const cell = (floor( grid )).toVar(), f = (fract( grid ).sub( .5 )).toVar();
		const seed = (glassHash( cell.add( scale ) )).toVar();
		const centre = (vec2( glassHash( cell.add( 17.3 ) ), glassHash( cell.add( 41.9 ) ) ).sub( .5 )).toVar();
		centre.mulAssign( .73 );
		const d = (f.sub( centre )).toVar();
		const variance = (glassHash( cell.add( 81.2 ) )).toVar();
		d.x.mulAssign( mix( .8, 1.22, variance ) );
		d.y.mulAssign( mix( .86, 1.15, seed ).mul( sub( 1., moving.mul( .28 ) ) ) );

		// The small narrowing towards the top breaks perfectly oval beads.

		d.x.mulAssign( add( 1., clamp( d.y.mul( 2. ), - .3, .3 ) ) );
		const radius = (add( .028, pow( seed, 3. ).mul( .16 ) )).toVar();
		const dist = (length( d )).toVar();
		const bead = (sub( 1., smoothstep( radius.mul( .15 ), radius, dist ) )).toVar();
		const rim = (sub( 1., smoothstep( radius.mul( .72 ), radius.mul( 1.03 ), dist ) ).mul( sub( 1., bead ) )).toVar();
		const trail = (sub( 1., smoothstep( .004, .014, abs( d.x ) ) ).mul( sub( 1., smoothstep( .025, .25, d.y ) ) ).mul( step( 0., d.y ) ).mul( moving ).mul( .13 )).toVar();
		const exists = (step( sub( 1., population ), glassHash( cell.add( 127.1 ) ) )).toVar();
		const footprint = (max( length( dFdx( grid ) ), length( dFdy( grid ) ) )).toVar();

		return vec3( bead, rim, trail ).mul( exists ).mul( sub( 1., smoothstep( .3, 1., footprint ) ) );

	}, { uv: 'vec2', moving: 'float', scale: 'float', population: 'float', return: 'vec3' } );

	const GlassState = struct( {
		color: 'vec4',
		normal: 'vec3',
		roughness: 'float',
		height: 'float',
		edge: 'float',
		coords: 'vec2',
		dirt: 'float',
		dust: 'float',
		rim: 'float',
		speck: 'float'
	}, 'GlassState' );

	const glassSurface = /*@__PURE__*/ Fn( ( [ baseColor, baseNormal, baseRoughness, opacity, vGlassPosition, vGlassSurfaceNormal, vViewPosition ] ) => {

		const diffuseColor = (baseColor).toVar();
		diffuseColor.a.mulAssign( opacity );
		const normal = (baseNormal).toVar();
		const roughnessFactor = (baseRoughness).toVar();
		const uploadedDust = (clamp( diffuseColor.a.div( max( opacity, .001 ) ), 0., 1. ).mul( glassSourceDust )).toVar();
		const glassExtent = (max( glassMax.sub( glassMin ), vec3( .01 ) )).toVar();
		const glassSide = (step( abs( vGlassSurfaceNormal.z ), abs( vGlassSurfaceNormal.x ) )).toVar();
		const glassUV = (mix( vGlassPosition.xy, vGlassPosition.zy, glassSide )).toVar();
		const glassY = (vGlassPosition.y.sub( glassMin.y ).div( glassExtent.y )).toVar();
		const glassEdge = (pow( sub( 1., smoothstep( .025, .22, glassY ) ), 2. ).mul( .85 ).add( pow( smoothstep( .83, .99, glassY ), 2. ).mul( .35 ) )).toVar();
		const glassMottle = (glassNoise( glassUV.mul( 27. ) ).mul( glassNoise( glassUV.mul( 6.1 ).add( 19. ) ) )).toVar();
		const glassSmudge = (pow( glassNoise( glassUV.mul( vec2( 6.2, 18.7 ) ).add( 5. ) ), 4. ).mul( .38 )).toVar();
		const glassDirt = (clamp( glassEdge.mul( add( .4, glassMottle.mul( .7 ) ) ).add( glassSmudge ), 0., 1. )).toVar();

		// Tiny isolated mineral specks, deliberately sparse across the clear area.

		const glassSpeck = (smoothstep( .88, .98, glassNoise( glassUV.mul( 320. ) ) ).mul( .14 )).toVar();
		const glassBeads = (glassDrops( glassUV, 0., 25., .38 ).add( glassDrops( glassUV.add( vec2( 1.7, 6.4 ) ), 0., 67., .19 ).mul( .38 ) ).mul( glassWetness )).toVar();
		const glassMoving = (glassDrops( glassUV.add( vec2( 3.6, 2.1 ) ), 1., 19., .23 ).mul( glassRain )).toVar();
		const glassLocal = (vGlassPosition.sub( glassWiperOrigin )).toVar();
		const glassPlane = (vec2( dot( glassLocal, glassWiperU ), dot( glassLocal, glassWiperV ) )).toVar();
		const glassOnWindshield = (sub( 1., smoothstep( .05, .085, abs( dot( glassLocal, glassWiperNormal ) ) ) ).mul( smoothstep( .55, .75, abs( dot( normalize( vGlassSurfaceNormal ), glassWiperNormal ) ) ) )).toVar();
		glassOnWindshield.mulAssign( sub( 1., smoothstep( glassWiperSize.x.mul( .5 ), glassWiperSize.x.mul( .5 ).add( .02 ), abs( glassPlane.x ) ) ) );
		glassOnWindshield.mulAssign( sub( 1., smoothstep( glassWiperSize.y.mul( .5 ), glassWiperSize.y.mul( .5 ).add( .02 ), abs( glassPlane.y ) ) ) );
		const glassCleared = (min( sweptGlass( glassPlane, glassWiperPivotA, glassWiperBase.x, glassWiperRadii.x ), sweptGlass( glassPlane, glassWiperPivotB, glassWiperBase.y, glassWiperRadii.y ) )).toVar();
		const glassWipeMask = (mix( 1., glassCleared, glassOnWindshield.mul( glassWiperEnabled ) )).toVar();

		// Edge deposits follow the actual windshield frame, including its sides.

		const frameEdge = (pow( clamp( max( abs( glassPlane.x ).div( glassWiperSize.x.mul( .5 ) ), abs( glassPlane.y ).div( glassWiperSize.y.mul( .5 ) ) ), 0., 1. ), 9. )).toVar();
		glassDirt.assign( clamp( glassDirt.add( glassOnWindshield.mul( frameEdge ).mul( add( .25, glassMottle.mul( .5 ) ) ) ), 0., 1. ) );
		glassBeads.mulAssign( glassWipeMask );
		glassMoving.mulAssign( glassWipeMask );
		const glassHeight = (glassBeads.x.add( glassMoving.x ).mul( .00028 ).add( glassBeads.z.add( glassMoving.z ).mul( .00006 ) )).toVar();
		const glassRim = (glassBeads.y.add( glassMoving.y )).toVar();
		diffuseColor.rgb.assign( mix( diffuseColor.rgb, vec3( .23, .25, .19 ), glassDirt.mul( .40 ) ) );
		diffuseColor.a.assign( clamp( opacity.add( uploadedDust.mul( .13 ) ).add( glassDirt.mul( .11 ) ).add( glassSpeck ).add( glassRim.mul( .065 ) ).add( glassMoving.z.mul( .055 ) ), .0, .5 ) );
		roughnessFactor.assign( clamp( roughnessFactor.add( glassDirt.mul( .20 ) ).add( glassSmudge.mul( .25 ) ), .025, .29 ) );
		const glassQx = (dFdx( vViewPosition.negate() )).toVar(), glassQy = (dFdy( vViewPosition.negate() )).toVar();
		const glassRx = (cross( glassQy, normal )).toVar(), glassRy = (cross( normal, glassQx )).toVar();
		const glassDet = (dot( glassQx, glassRx )).toVar();
		const glassGradient = (sign( glassDet ).mul( dFdx( glassHeight ).mul( glassRx ).add( dFdy( glassHeight ).mul( glassRy ) ) )).toVar();
		normal.assign( normalize( max( abs( glassDet ), 1.e-10 ).mul( normal ).sub( glassGradient ) ) );

		// Grazing angles catch the sky while straight-ahead vision stays clear.

		const glassFresnel = (pow( sub( 1., abs( dot( normal, normalize( vViewPosition ) ) ) ), 4. )).toVar();
		diffuseColor.a.assign( min( .57, diffuseColor.a.add( glassFresnel.mul( .13 ) ) ) );

		return GlassState( diffuseColor, normal, roughnessFactor, glassHeight, frameEdge, glassUV, glassDirt, uploadedDust, glassRim, glassSpeck );

	});
return glassSurface;
}
