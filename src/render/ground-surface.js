// Native port of the existing metre-scaled surface model. Geometry/collision unchanged.
import {Fn, vec2, vec3, float, mat3, sin, dot, abs, max, min, length, distance, normalize, mix, smoothstep, add, sub, mul, clamp, property, struct, positionWorld, positionView, normalWorldGeometry} from 'three/tsl';
import {live, reliefNormal, projectedNormal, foliageReflectance} from './surface-nodes.js';
import {geometryAttribute, surfaceNoise, terrainSample, weatheredRock, ecologyFields} from './terrain-sampling.js';
const SurfaceResult=struct({color:'vec4',normal:'vec3',roughness:'float',clearcoat:'float',clearcoatRoughness:'float',clearcoatNormal:'vec3'});
const Coat=struct({clearcoat:'float',clearcoatRoughness:'float'});
const terrainRelief=(n,eye,h)=>reliefNormal(n,h),weatheredReliefNormal=terrainRelief;

export function groundSurface(u,baseColor,baseNormal,baseRoughness,nonPerturbedNormal,viewMatrix){
 const vSurfaceWorld=positionWorld;
 const vSurfaceNormal=normalWorldGeometry;
 const vViewPosition=positionView.negate();
 const vSurfaceRoad=geometryAttribute('surfaceRoad','vec2',vec2(0));
 const vTreeCover=geometryAttribute('treeCover','float',float(0));
 const vFieldMask=geometryAttribute('fieldMask','float',float(0));
 const vAridity=geometryAttribute('aridity','float',float(0));
 const uGroundGrass=u.uGroundGrass.value;
 const uGroundRock=u.uGroundRock.value;
 const uGroundSoil=u.uGroundSoil.value;
 const uGroundGravel=u.uGroundGravel.value;
 const cemeteryCenter=live(u.cemeteryCenter,'vec2');
 const scouredSnowRegion=live(u.scouredSnowRegion,'vec4');
 const scouredSnowFrame=live(u.scouredSnowFrame,'vec2');
 const ecologySeed=live(u.ecologySeed,'float');
 const rockWeathering=u.rockWeathering.value;
 const surfaceWetness=live(u.surfaceWetness,'float');
 const surfaceAutumn=live(u.surfaceAutumn,'float');
 const surfaceSnow=live(u.surfaceSnow,'float');
 const surfaceSummer=live(u.surfaceSummer,'float');
 const {meadowPatch,ecologyWeights}=ecologyFields(ecologySeed);
 return Fn(()=>{
		const diffuseColor = (baseColor).toVar();
		const normal = (baseNormal).toVar();
		const roughnessFactor = (baseRoughness).toVar();
		const clearcoatNormal = (baseNormal).toVar();
		const material = (Coat( 0., .2 )).toVar();
		const p = (vSurfaceWorld.xz).toVar();
		const broad = (surfaceNoise( p.mul( .027 ) )).toVar(), fine = (surfaceNoise( p.mul( .61 ) )).toVar();
		const grass = (terrainSample( uGroundGrass, p.mul( .38 ) )).toVar();
		grass.assign(foliageReflectance(grass));
		grass.mulAssign( mix( vec3( .82, .96, .72 ), vec3( 1.04, 1.08, .87 ), smoothstep( .24, .76, broad ) ) );
		const meadow = (ecologyWeights( p )).toVar();
		grass.assign( mix( grass, grass.mul( vec3( 1.22, 1.02, .70 ) ), meadow.x.mul( .56 ) ) );
		grass.assign( mix( grass, grass.mul( vec3( .88, .81, .88 ) ), meadow.y.mul( .42 ) ) );
		grass.assign( mix( grass, grass.mul( vec3( .82, .95, .77 ) ), meadow.z.mul( .36 ) ) );
		grass.assign( mix( grass, grass.mul( vec3( 1.14, .96, .72 ) ), surfaceSummer.mul( .15 ).add( surfaceAutumn.mul( .55 ) ) ) );
		const soil = (terrainSample( uGroundSoil, p.mul( .5 ) )).toVar();
		const grit = (terrainSample( uGroundGravel, p.mul( .64 ) ).mul( vec3( .79, .83, .77 ) )).toVar();
		grit.assign( mix( grit, vec3( dot( grit, vec3( .2126, .7152, .0722 ) ) ).mul( vec3( .94, .99, 1.03 ) ), .72 ) );
		const dist = (vSurfaceRoad.x).toVar();
		const regionalMountain = (vSurfaceRoad.y).toVar();
		const ragged = (surfaceNoise( p.mul( 2.1 ) ).mul( .13 ).add( surfaceNoise( p.mul( .31 ) ).mul( .28 ) )).toVar();
		const shoulderNoise = (surfaceNoise( p.mul( .83 ).add( 17. ) )).toVar();
		const gravelBand = (sub( 1., smoothstep( add( 8.00, ragged ), add( 8.70, ragged ).add( shoulderNoise.mul( .35 ) ), dist ) )).toVar();
		const earthBand = (sub( 1., smoothstep( add( 8.6, ragged ), add( 9.9, ragged ).add( shoulderNoise.mul( .5 ) ), dist ) ).mul( add( .5, shoulderNoise.mul( .45 ) ) )).toVar();
		const undergrowth = (smoothstep( .08, .42, vTreeCover ).mul( smoothstep( 8.55, 12.05, dist ) ).mul( add( .58, surfaceAutumn.mul( .16 ) ) )).toVar();

		// Old cultivation survives only as broken furrows beneath recolonising plants.

		const furrows = (add( .96, mul( .04, sin( p.x.mul( 1.15 ).add( surfaceNoise( p.mul( .08 ) ).mul( 2. ) ) ) ) )).toVar();
		const farmSoil = (soil.mul( vec3( .86, .81, .72 ) ).mul( furrows )).toVar();
		const soilWarp = (vec2( surfaceNoise( p.mul( .031 ) ), surfaceNoise( p.mul( .027 ).add( 31. ) ) ).mul( 18. )).toVar();
		const exposedEarth = (smoothstep( .50, .74, surfaceNoise( p.add( soilWarp ).mul( .12 ) ).mul( .6 ).add( surfaceNoise( p.mul( .49 ) ).mul( .4 ) ) )).toVar();
		const patchSoil = (max( sub( 1., smoothstep( .08, .32, meadowPatch( p ) ) ).mul( .24 ), exposedEarth.mul( .20 ) ).mul( smoothstep( 8.55, 10., dist ) )).toVar();
		const ground = (mix( grass, soil, max( patchSoil, max( earthBand, undergrowth ) ) )).toVar();
		ground.assign( mix( ground, farmSoil, max( 0., vFieldMask ).mul( add( .10, exposedEarth.mul( .32 ) ) ) ) );
		ground.assign( mix( ground, grit, gravelBand ) );

		// Blend the two side projections over a narrow normal interval. The
		// albedo and bedding follow continuous coordinates around buttresses.

		const terrainNormal = (abs( normalize( vSurfaceNormal ) )).toVar();
		const slope = (sub( 1., terrainNormal.y )).toVar();
		const flank=smoothstep(-.34,.34,terrainNormal.x.sub(terrainNormal.z)).toVar();
		const cliffUV=vec2(vSurfaceWorld.x.mul(.64).add(vSurfaceWorld.z.mul(.77)),vSurfaceWorld.y).toVar();

		// World-anchored, non-periodic offsets and rotated scales break the stone
		// tile grid. Implicit texture derivatives retain mip filtering across the smooth warp.

		const stoneWarp = (vec2( surfaceNoise( p.mul( .019 ) ), surfaceNoise( p.mul( .023 ).add( vec2( 31., 17. ) ) ) ).mul( 5. )).toVar();
		const stoneUV = (p.mul( .24 ).add( stoneWarp )).toVar();
        // Anchor strata to elevation on steep faces instead of stretching
        // the horizontal soil projection over the sides of a road cutting.
        const bedY=vSurfaceWorld.y.mul(.119).add(stoneWarp.y.mul(.28)).toVar();
        const faceUV=vec2(vSurfaceWorld.x.mul(.088).add(stoneWarp.x.mul(.14)),bedY);
        const sideUV=vec2(vSurfaceWorld.z.mul(.088).add(stoneWarp.x.mul(.14)),bedY);
		const rockTop = (terrainSample( uGroundRock, stoneUV )).toVar(), rockFace = mix(terrainSample(uGroundRock,faceUV),terrainSample(uGroundRock,sideUV),flank).toVar();
		rockTop.mulAssign( add( .87, mul( .19, surfaceNoise( p.mul( .011 ) ) ) ) );
		rockFace.mulAssign( add( .87, mul( .19, surfaceNoise( vec2( cliffUV.x.mul( .013 ), cliffUV.y.mul( .021 ) ) ) ) ) );
		const rock = (mix( rockTop, rockFace, smoothstep( .045, .26, slope ) )).toVar();
		const stoneLuma = (dot( rock, vec3( .2126, .7152, .0722 ) )).toVar();
		rock.assign( mix( rock, vec3( stoneLuma ), .48 ).mul( vec3( .84, .88, .94 ) ) );
		const mappedRockNormal = (property( 'vec3' )).toVar();
		const mappedRockHeight = (property( 'float' )).toVar(), mappedRockRoughness = (property( 'float' )).toVar();
		const rockSample=weatheredRock(rockWeathering,vSurfaceWorld,vSurfaceNormal);mappedRockNormal.assign(rockSample.normal);mappedRockHeight.assign(rockSample.height);mappedRockRoughness.assign(rockSample.roughness);
		// Dark fractures, warmer freshly exposed stone and broken moss on
        // ledges. The cliff albedo uses a larger scale across the valley.
        const seams=smoothstep(.45,.66,mappedRockHeight);
        // On a distant face the normal map still describes light-catching
        // shelves. Recesses receive less skylight than the raised stone.
        const shelves=smoothstep(-.19,.78,mappedRockNormal.y.add(mappedRockNormal.x.mul(.34)));
        const ledges=smoothstep(.18,.45,slope).mul(smoothstep(60,176,dist));
        rock.mulAssign(mix(float(1),shelves.mul(1.89).add(.61),ledges));
        rock.mulAssign(mix(vec3(.34,.38,.40),vec3(1.89,1.76,1.54),seams));
		const moss = (smoothstep( .48, .72, surfaceNoise( p.mul( .065 ).add( vSurfaceWorld.y.mul( .018 ) ) ) ).mul( .32 )).toVar();
		rock.assign( mix( rock, grass.mul( vec3( .70, .78, .61 ) ), moss.mul(smoothstep(.32,.85,terrainNormal.y)) ) );
		ground.assign( mix( ground, rock, max( 0., vFieldMask.negate() ).mul( add( .28, exposedEarth.mul( .38 ) ) ) ) );
		const exposed = (smoothstep( .10, .36, slope.add( surfaceNoise( p.mul( .08 ) ).mul( .10 ) ) )).toVar();
		const mountainRock = (regionalMountain.mul( smoothstep( 9., 35., dist ) ).mul( add( .45, surfaceNoise( p.mul( .037 ) ).mul( .42 ) ) )).toVar();
		const uplandRock = (smoothstep( 200., 700., dist ).mul( smoothstep( .035, .25, slope ) )).toVar();
		const rockCoverage = (min( .98, max( uplandRock, exposed.mul( .95 ).add( mountainRock ) ) )).toVar();
		ground.assign( mix( ground, rock, rockCoverage ) );
		const badlands = (mix( soil.mul( vec3( 1.05, .94, .80 ) ), rock.mul( vec3( 1.16, 1.04, .87 ) ), add( .48, exposedEarth.mul( .35 ) ) )).toVar();
		ground.assign( mix( ground, badlands, vAridity.mul( .95 ).mul(sub(1.,smoothstep(.1,.4,slope).mul(.82))) ) );
		const mottling = (surfaceNoise( p.add( soilWarp ).mul( .045 ) ).mul( .68 ).add( surfaceNoise( p.mul( .42 ) ).mul( .32 ) )).toVar();
		ground.mulAssign( mix( .94, 1.04, smoothstep( .22, .78, mottling ) ) );
		const weatheredStrata = (sin( vSurfaceWorld.y.mul( .64 ).add( surfaceNoise( cliffUV.mul( .07 ) ).mul( 7. ) ) ).mul( .5 ).add( .5 )).toVar();
		const drainage = smoothstep(.35,.64,mottling.add(seams.mul(.15)));
        const stain = mix(vec3(.51,.59,.57),vec3(1.18,1.12,1.06),drainage);
        ground.mulAssign(mix(vec3(1),stain.mul(sub(1.,weatheredStrata.mul(.20))),rockCoverage));
        // A distant forest floor should still have crown-scale occlusion
        // in gaps between the geometry and the final stand of tree cards.
        const duff=vTreeCover.mul(float(1).sub(rockCoverage)).clamp();
        ground.mulAssign(mix(vec3(1),vec3(.52,.71,.46).mul(broad.mul(.66).add(.60)),duff));

		// Local short limestone-valley turf: weathered soil between clumps rather than
		// enormous photographed blades stretched over the entire grave field.

		const cemeteryTurf = (sub( 1., smoothstep( 150., 190., distance( p, cemeteryCenter ) ) )).toVar();
		const cemeterySoil = (mix( soil.mul( vec3( .88, .87, .78 ) ), grass.mul( vec3( .65, .74, .55 ) ), add( .30, surfaceNoise( p.mul( .23 ) ).mul( .20 ) ) )).toVar();
		ground.assign( mix( ground, cemeterySoil, cemeteryTurf ) );

		// Rain darkens porous earth and forest litter; raised vegetation keeps its
		// own leaf response. Avoid a luminous green substrate between the blades.

		ground.mulAssign( sub( 1., surfaceWetness.mul( add( .28, patchSoil.mul( .12 ) ).add( undergrowth.mul( .10 ) ) ) ) );
		const snowMask = (surfaceSnow.mul( smoothstep( .32, .83, abs( vSurfaceNormal.y ) ) ).mul( add( .87, mul( .13, fine ) ) ).mul( smoothstep( 8.25, 9.65, dist ) )).toVar();

		// The named Black Fell slopes share the terrain envelope. Wind strips raised,
		// windward ribs while snow collects on sheltered flatter ground. This cannot
		// lower snow globally or alter a village/road simply because it is in winter.

		const snowDelta = (p.sub( scouredSnowRegion.xy )).toVar();
		const snowLocal = (vec2( dot( snowDelta, scouredSnowFrame ), dot( snowDelta, vec2( scouredSnowFrame.y.negate(), scouredSnowFrame.x ) ) )).toVar();
		const snowRegionWeight = (mul( 1., sub( 1., smoothstep( .75, 1., length( snowLocal.div( scouredSnowRegion.zw ) ) ) ) ).mul( sub( 1., smoothstep( 450., 650., vSurfaceWorld.y ) ) ).mul( smoothstep( 2., 20., vSurfaceWorld.y ) )).toVar();
		const snowTreatment = (snowRegionWeight.mul( smoothstep( .025, .20, slope ) ).mul( smoothstep( 12., 45., dist ) )).toVar();
		const windwardSnow = (smoothstep( - .12, .55, dot( normalize( vSurfaceNormal ).xz, vec2( .92, .39 ) ) )).toVar();
		const snowScour = (snowTreatment.mul( add( .30, mul( .55, windwardSnow ) ) ).mul( smoothstep( .25, .72, mappedRockHeight ) )).toVar();
		snowMask.mulAssign( sub( 1., snowScour ) );
		// A rock wall cannot inherit the deep turf tint and AO of the
        // underlying forest tile. Keep the large mineral bands in shadow.
        const mineralTint=mix(diffuseColor.rgb,vec3(.78,.80,.83),rockCoverage.mul(.84));
        const exposedGround = (mineralTint.mul( ground )).toVar();
		ground.assign( mix( ground, vec3( .85, .88, .87 ).mul( add( .96, mul( .04, fine ) ) ), snowMask ) );
		diffuseColor.rgb.assign( exposedGround );

		// Snow covers the colored grass material too; otherwise its green base tint
		// turns the entire winter landscape pale green instead of snow.

		diffuseColor.rgb.assign( mix( diffuseColor.rgb, vec3( .78, .82, .82 ).mul( add( .92, mul( .08, fine ) ) ), snowMask.mul( .82 ) ) );

		// On the exposed ribs use one neutral snow layer. Double mixing would cover
		// the newly exposed rock again and recreate the smooth white shelf.

		diffuseColor.rgb.assign( mix( diffuseColor.rgb, mix( exposedGround, vec3( .78, .82, .82 ).mul( add( .92, mul( .08, fine ) ) ), snowMask ), snowTreatment ) );

		// Fresnel reflection belongs to the PBR specular lobe, not diffuse albedo.
		// Adding a grey grazing-angle wash here made the entire verge look milky.

		roughnessFactor.assign( clamp( mix( add( .88, surfaceNoise( vSurfaceWorld.xz.mul( .61 ) ).mul( .12 ) ), mappedRockRoughness, rockCoverage ).sub( surfaceWetness.mul( patchSoil ).mul( .16 ) ), .55, 1. ) );
        // Reuse the admitted soil normal in the same world scale as its colour.
        // The old mesh-UV input stretched/changed phase between terrain tiles.
        if(u.uGroundSoilNormal?.value){
          const soilNormal=projectedNormal(terrainSample(u.uGroundSoilNormal.value,p.mul(.5)),vSurfaceWorld,vSurfaceNormal,.65);
          normal.assign(normalize(mix(normal,soilNormal,sub(1.,rockCoverage).mul(sub(1.,snowMask)))));
        }
		const groundRelief = (surfaceNoise( vSurfaceWorld.xz.mul( 3.1 ) ).mul( .34 ).add( surfaceNoise( vSurfaceWorld.xz.mul( .73 ) ).mul( .66 ) ).mul( add( .018, mul( .085, slope ) ) )).toVar();
		normal.assign( terrainRelief( normal, vViewPosition.negate(), groundRelief.mul( sub( 1., snowMask.mul( .7 ) ) ) ) );
		const snowRockRelief = (sub( 1., snowMask.mul( sub( 1., snowTreatment.mul( .38 ) ) ) )).toVar();
		normal.assign( normalize( mix( normal, mat3( viewMatrix ).mul( mappedRockNormal ), rockCoverage.mul( snowRockRelief ).mul( .85 ) ) ) );
		normal.assign( weatheredReliefNormal( normal, vViewPosition.negate(), mappedRockHeight.mul( 1.2 ).mul( rockCoverage ).mul( snowRockRelief ) ) );

		return SurfaceResult( diffuseColor, normal, roughnessFactor, material.get('clearcoat'), material.get('clearcoatRoughness'), clearcoatNormal );

 })();
}
