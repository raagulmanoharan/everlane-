// Native port of the existing metre-scaled surface model. Geometry/collision unchanged.
import {Fn, vec2, vec3, float, fract, floor, exp, pow, dot, abs, max, min, length, normalize, mix, smoothstep, step, select, add, sub, mul, clamp, dFdx, dFdy, If, Discard, property, struct, texture, attribute, screenCoordinate, uv, positionWorld, positionView, normalWorldGeometry} from 'three/tsl';
import {live,noise2 as wetNoise,pooledWater,roadRepair,rainRipple,reliefNormal,projectedNormal,footprint} from './surface-nodes.js';
import {geometryAttribute, asphaltCoordinates, asphaltRead} from './terrain-sampling.js';
const SurfaceResult=struct({color:'vec4',normal:'vec3',roughness:'float',clearcoat:'float',clearcoatRoughness:'float',clearcoatNormal:'vec3'});
const Coat=struct({clearcoat:'float',clearcoatRoughness:'float'});
const terrainRelief=(n,eye,h)=>reliefNormal(n,h);
const nativeRoadNormal=n=>projectedNormal(normalize(n).mul(.5).add(.5),positionWorld,normalWorldGeometry,1);

export function roadSurface(u,baseColor,baseNormal,baseRoughness,nonPerturbedNormal,viewMatrix,normalScale,cameraPosition){
 const vSurfaceWorld=positionWorld;
 const vViewPosition=positionView.negate();
 const vSurfaceRoad=geometryAttribute('surfaceRoad','vec2',vec2(0));
 const vMapUv=uv();
 const uShoulder=u.uShoulder.value;
 const uRoadCenters=u.uRoadCenters.value;
 const uRoadRange=live(u.uRoadRange,'vec2');
 const surfaceTime=live(u.surfaceTime,'float');
 const surfaceRain=live(u.surfaceRain,'float');
 const roadColor=u.roadColor.value;
 const roadNormal=u.roadNormal.value;
 const roadSurface=u.roadSurface.value;
 const surfaceWetness=live(u.surfaceWetness,'float');
 const surfaceSnow=live(u.surfaceSnow,'float');
 return Fn(([],builder)=>{
		const diffuseColor = (baseColor).toVar();
		const normal = (baseNormal).toVar();
		const roughnessFactor = (baseRoughness).toVar();
		const clearcoatNormal = (baseNormal).toVar();
		const material = (Coat( 0., .2 )).toVar();
		const p = (vSurfaceWorld.xz).toVar(), roadA = (property( 'vec2' )).toVar(), roadB = (property( 'vec2' )).toVar();
		const roadBlend = (property( 'float' )).toVar();
		const roadCoords=asphaltCoordinates(p);roadA.assign(roadCoords.a);roadB.assign(roadCoords.b);roadBlend.assign(roadCoords.blend);
		const roadDx = (dFdx( p.div( 3. ) )).toVar(), roadDy = (dFdy( p.div( 3. ) )).toVar();
		const roadData = (asphaltRead( roadSurface, roadA, roadB, roadBlend, roadDx, roadDy )).toVar();

		// Millimetre-scale offset parallax uses the admitted height channel. It fades
		// before the horizon and never displaces the driving/collision mesh.

		const reliefFade = (sub( 1., smoothstep( 8., 28., length( vViewPosition ) ) )).toVar();

		If( reliefFade.greaterThan( .001 ), () => {

			const viewWorld = (normalize( cameraPosition.sub( vSurfaceWorld ) )).toVar();
			const shift = (clamp( viewWorld.xz.div( max( abs( viewWorld.y ), .25 ) ), vec2( - 3. ), vec2( 3. ) ).mul( roadData.r.sub( .55 ) ).mul( .004 ).mul( reliefFade )).toVar();
			roadA.subAssign( shift );
			roadB.subAssign( shift );
			roadData.assign( asphaltRead( roadSurface, roadA, roadB, roadBlend, roadDx, roadDy ) );

		} );

		const road = (asphaltRead( roadColor, roadA, roadB, roadBlend, roadDx, roadDy )).toVar();
		const across = (abs( select( vSurfaceRoad.y.greaterThan( 0. ), vSurfaceRoad.x, vMapUv.x.mul( 3.8 ) ) )).toVar();
		const rw = (vSurfaceRoad.y).toVar();

		If( rw.lessThanEqual( 0. ), () => {

			const ri = (clamp( p.y.sub( uRoadRange.x ).div( uRoadRange.y ), 0., 512. )).toVar();
			rw.assign( texture(uRoadCenters, vec2( floor( ri ).add( .5 ).div( 513. ), .5 ) ).a );

		} );

		const edgeAcross = (select( rw.greaterThan( 0. ), across.sub( rw ).add( 8.1 ), across )).toVar();
		const worn = (select( rw.greaterThan( 0. ), max( smoothstep( 7.65, 8.36, edgeAcross.add( wetNoise( p.mul( 1.7 ) ).mul( .32 ) ) ).mul( add( .38, wetNoise( p.mul( 3.9 ) ).mul( .62 ) ) ), smoothstep( 8.03, 8.34, edgeAcross.add( wetNoise( p.mul( 2.7 ) ).mul( .07 ) ) ) ), 0. )).toVar();
		const grit = (texture(uShoulder, p.mul( 2.7 ) ).rgb).toVar();
		const gritLuma = (dot( grit, vec3( .2126, .7152, .0722 ) )).toVar();
		grit.assign( mix( grit, vec3( gritLuma ).mul( vec3( .94, .99, 1.03 ) ), .84 ).mul( add( 1.1, wetNoise( p.mul( .83 ).add( 17. ) ).mul( .12 ) ) ) );
		const irregular = (wetNoise( p.mul( 1.7 ) )).toVar(), age = (wetNoise( p.mul( .045 ) )).toVar();
		const repair = (roadRepair( p )).toVar(), repairEdge = (mul( 4., repair ).mul( sub( 1., repair ) )).toVar();

		// Dark bitumen stays dark under a bright overcast environment. Local repairs
		// and exposed aggregate remain differentiated; no global exposure adjustment.

		// Fresh scars, lighter exposed stone and bitumen patches have
        // different values even in flat overcast light. Reuse the PBR
        // samples that drive the wet film for the same wear in reflection.
        const stone = smoothstep(.32,.77,roadData.r.mul(.70).add(gritLuma.mul(.3)));
        road.mulAssign( mix( .49, .84, age ).mul(mix(.78,1.27,stone)) );
		road.mulAssign( sub( 1., repair.mul( .34 ) ).sub( repairEdge.mul( .31 ) ) );
		road.assign( mix( road, grit, worn ) );
		const laneWidth = (select( rw.greaterThan( 0. ), rw.div( select( rw.greaterThan( 6.5 ), 2., 1. ) ), 3.7 )).toVar();

		// Widened junction aprons and shoulders are not extra lanes. Do not repeat
		// tracks periodically outside the retained physical lane footprint.

		const laneCenter = (min( floor( across.div( laneWidth ) ), select( rw.greaterThan( 6.5 ), 1., 0. ) ).add( .5 ).mul( laneWidth )).toVar();
		// A broad wandering wheel path and its intermittent darker centre share
        // the lane chart. Use the existing weathering samples for worn edges.
        const wheelOffset=across.sub(laneCenter).add(age.sub(.5).mul(.43)).add(irregular.sub(.5).mul(.09));
        const trackWidth=irregular.mul(.20).add(.27);
        const tyre = (exp( pow( abs( abs( wheelOffset ).sub( .81 ) ).div( trackWidth ), 2. ).negate() ).mul( step( .001, rw ) ).mul( sub( 1., smoothstep( rw.sub( .18 ), rw.add( .18 ), across ) ) )).toVar();
		// Densely polished wheel paths shed water differently from the crown.
		// Break them with the same aggregate and repairs as the asphalt.
		const polish = tyre.mul( irregular.mul( .36 ).add( .64 ) ).mul(stone.mul(.42).add(.74)).mul( sub( 1., repair.mul( .72 ) ) ).toVar();
		road.mulAssign( sub( 1., polish.mul( surfaceWetness.mul( .21 ).add( .19 ) ) ) );
        // A rough silt line retreats under the tyre tracks. Reuse aggregate
        // and wetness detail for broken cracks instead of sampling a decal.
        const shoulder=smoothstep(5.68,7.9,edgeAcross.add(irregular.mul(.83))).mul(step(.01,rw));
        const debris=shoulder.mul(smoothstep(.16,.68,gritLuma.mul(.32).add(irregular.mul(.68))));
        const gritShift=wetNoise(p.mul(13.9)).sub(.5).mul(.007);
        const seam=dot(p,vec2(.16,-.122)).add(age.mul(.91)).add(irregular.mul(.087))
          .add(wetNoise(p.mul(.83)).mul(.17)).add(roadData.r.mul(.027)).add(gritShift);
        // Broken tar lines follow the repair boundary and change width with
        // aggregate exposure. Fade fine fractures before they start aliasing.
        const fracture=sub(1.,smoothstep(.001,stone.mul(.006).add(.004),abs(fract(seam).sub(.5))))
          .mul(smoothstep(.21,.51,age)).mul(shoulder.mul(.42).add(.51));
        const split=max(fracture,repairEdge.mul(.59)).mul(reliefFade);
        road.assign(mix(road,grit.mul(vec3(.33,.22,.094)),debris.mul(.82)));
        road.mulAssign(sub(1.,split.mul(.97)));
		const roadWater = (pooledWater( p, surfaceWetness, surfaceSnow ).mul( sub( 1., worn ) )).toVar();

		// Water enters low parts of the actual scanned aggregate first. Soft edges and
		// continuous dampness avoid pale, opaque camouflage-like puddle decals.

		roadWater.mulAssign( sub( 1., smoothstep( .67, .86, roadData.r ) ) );


        // Greywater road film. Port of Leonxlnx/Strada src/surface.js (MIT).
        // Use the lane chart, native aggregate height and existing noise taps.
        // The crossfall sheds water at the crown and collects it at the edge.
        let filmRoughness=null;
        if(u.coastal){
          const fine=irregular.sub(.5).mul(.8).add(roadData.r.sub(.5).mul(.58));
          const water=age.mul(.95).add(roadWater.mul(.39)).add(fine.mul(.074))
            .add(shoulder.mul(.083)).sub(polish.mul(.053)).toVar();
          const wet=surfaceWetness.mul(float(1).sub(surfaceSnow)).mul(float(1).sub(worn)).toVar();
          const puddle=smoothstep(.643,.783,water.add(surfaceRain.mul(.029))).mul(wet);
          const moisture=wet.mul(water.mul(.56).add(.28).add(fine.mul(.06)).add(polish.mul(.035)).clamp()).toVar();
          roadWater.assign(mix(roadWater,puddle,.54));
          filmRoughness=float(.643).sub(moisture.mul(.31)).sub(roadWater.mul(.321)).clamp(.14,.72);
          road.mulAssign(float(1).sub(moisture.mul(.19)).sub(roadWater.mul(.16)).sub(polish.mul(.091)));
        }

		// Absorption darkens wet bitumen; the water's reflection is added by the PBR
		// lobes, not by lifting the diffuse colour into a grey puddle decal.

		road.mulAssign( sub( 1., surfaceWetness.mul( mix( .60, .28, worn ) ) ).sub( roadWater.mul( .08 ) ) );
		// Wind shears the water film. Daylight catches scattered impact
		// crowns even at angles where a specular lobe would miss the eye.
		const run=p.mul(vec2(2.8,8.4)).add(vec2(surfaceTime.mul(.83),surfaceTime.mul(-.43)));
		const spatter=smoothstep(.72,.91,wetNoise(run)).mul(surfaceRain).mul(roadWater).mul(reliefFade);
		road.addAssign(vec3(.014,.017,.019).mul(spatter));
		road.mulAssign( mix( mix( .78, 1., smoothstep( .24, .72, roadData.r ) ), 1., worn ) );
		const drift = (wetNoise( p.mul( vec2( .23, .065 ) ) ).mul( .65 ).add( wetNoise( p.mul( vec2( .75, .28 ) ) ).mul( .35 ) )).toVar();
		const brokenSurface = (smoothstep( .52, .79, wetNoise( p.mul( .61 ).add( 23. ) ).mul( .65 ).add( wetNoise( p.mul( 2.8 ).add( 9. ) ).mul( .35 ) ) )).toVar();
		const vergeSnow = (smoothstep( add( 3.8, drift.mul( 1.1 ) ), 7.75, edgeAcross ).mul( add( .68, mul( .32, drift ) ) )).toVar();
		const blown = (smoothstep( .60, .78, drift ).mul( smoothstep( 2.5, 7.6, edgeAcross ) ).mul( .42 )).toVar();
		const slush = (surfaceSnow.mul( clamp( vergeSnow.add( blown ), 0., .92 ) ).mul( sub( 1., clamp( tyre, 0., 1. ).mul( .76 ) ) )).toVar();

		// Uneven dirty ice follows broken aggregate and depressions rather than
		// becoming an immaculate parallel white band over the worn road.

		slush.mulAssign( mix( .48, 1., smoothstep( .18, .76, irregular.mul( .55 ).add( roadData.r.mul( .45 ) ) ) ) );
		const dirtySlush = (mix( vec3( .31, .33, .33 ), vec3( .72, .75, .74 ), smoothstep( .24, .82, drift ) )).toVar();
		road.assign( mix( road, dirtySlush.mul( add( .78, mul( .22, irregular ) ) ), slush ) );
		road.mulAssign( sub( 1., brokenSurface.mul( .12 ).mul( sub( 1., slush ) ) ) );
        let finishMud=null;
        if(builder.geometry.hasAttribute('roadFinish')){
          const finish=attribute('roadFinish','vec2'),mud=finish.x.clamp(),coverage=finish.y.clamp();
          finishMud=smoothstep(0,1,mud.add(wetNoise(p.mul(2.4)).sub(.5).mul(.6).mul(mud).mul(float(1).sub(mud))));
          const visible=smoothstep(0,1,coverage.add(wetNoise(p.mul(3.1).add(71)).sub(.5).mul(1.4).mul(coverage).mul(float(1).sub(coverage)))),pixel=fract(fract(dot(screenCoordinate.xy,vec2(.06711056,.00583715))).mul(52.9829189));
          If(visible.lessThanEqual(pixel),()=>Discard());
          const soil=grit.mul(vec3(.55,.52,.46)).mul(wetNoise(p.mul(.72)).mul(.28).add(.72)).mul(float(1).sub(surfaceWetness.mul(.32)));
          road.assign(mix(road,mix(soil,vec3(.76,.80,.80),slush.mul(.75)),finishMud));
        }
		diffuseColor.rgb.mulAssign( road );
		roughnessFactor.assign( clamp( roadData.g.mul( .98 ), .48, .98 ) );
		roughnessFactor.assign( mix( roughnessFactor, add( .26, roadData.g.mul( .29 ) ).sub( polish.mul( .07 ) ), surfaceWetness ) );
		roughnessFactor.assign( mix( roughnessFactor, roughnessFactor.mul( .78 ), repair ) );
		roughnessFactor.assign( max( .12, mix( roughnessFactor, add( .12, roadData.g.mul( .10 ) ), roadWater ) ) );
        if(filmRoughness)roughnessFactor.assign(mix(roughnessFactor,filmRoughness,surfaceWetness.mul(.68)));
		roughnessFactor.assign( mix( roughnessFactor, .92, max(worn,max(split,debris)) ) );
		roughnessFactor.assign( mix( roughnessFactor, min( .88, roughnessFactor.add( .21 ) ), brokenSurface.mul( sub( 1., roadWater ) ) ) );
		roughnessFactor.assign( mix( roughnessFactor, .95, slush ) );
        if(finishMud)roughnessFactor.assign(mix(roughnessFactor,float(.87).sub(surfaceWetness.mul(.42)).add(wetNoise(p.mul(4.3)).mul(.08)),finishMud.mul(float(1).sub(slush))));
		const unresolved = smoothstep(.025, .16, footprint(p));
		roughnessFactor.assign(max(roughnessFactor, mix(.12, .36, unresolved).mul(sub(1., roadWater.mul(.30)))));
		const stoneNormal = (asphaltRead( roadNormal, roadA, roadB, roadBlend, roadDx, roadDy ).mul( 2. ).sub( 1. )).toVar();
		stoneNormal.xy.mulAssign( normalScale.mul( mix( 1., .22, roadWater ) ).mul( sub( 1., slush.mul( .52 ) ) ) );
		normal.assign( nativeRoadNormal( stoneNormal ) );
        const rippleHeight=spatter.mul(.0015).toVar();
        if(u.coastal){
          const metres=length(vViewPosition);
          If(metres.lessThan(24).and(surfaceRain.greaterThan(.025)).and(roadWater.greaterThan(.02)),()=>{
            rippleHeight.addAssign(rainRipple(p,surfaceTime).mul(roadWater).mul(surfaceRain).mul(sub(1.,smoothstep(6,24,metres))));
          });
        }else rippleHeight.addAssign(rainRipple(p,surfaceTime).mul(roadWater).mul(surfaceRain).mul(reliefFade));

		// Broad wear stays around a centimetre: the former 35 mm noise bent the
		// reflected sky into soft grey waves. Scanned aggregate disappears into mips
		// farther ahead. Restrained weathering gives the middle ground relief
		// without enlarging the stones or adding displacement to the driving surface.

		const weatheredRelief = (wetNoise( p.mul( 1.3 ) ).mul( .010 ).add( wetNoise( p.mul( 3.9 ).add( 41. ) ).mul( .0045 ) ).sub( repairEdge.mul( .004 ) ).sub( brokenSurface.mul( .006 ) ).mul( sub( 1., roadWater.mul( .88 ) ) ).mul( sub( 1., slush.mul( .52 ) ) ).mul( sub( 1., smoothstep( 45., 120., length( vViewPosition ) ) ) )).toVar();
		normal.assign( terrainRelief( normal, vViewPosition.negate(), weatheredRelief.add( rippleHeight ).add( wetNoise( p.mul( 18. ) ).sub( .5 ).mul( .009 ).mul( worn ).mul( sub( 1., smoothstep( 10., 35., length( vViewPosition ) ) ) ) ) ) );

		// The wet film follows the stones instead of varnishing a smooth road plane.

		clearcoatNormal.assign( normalize( mix( normal, nonPerturbedNormal, roadWater.mul( .57 ).add( polish.mul( .16 ) ) ) ) );
		material.get('clearcoat').assign( surfaceWetness.mul( mix( .08, .40, roadWater ).add( polish.mul( .06 ) ) ).mul( sub( 1., surfaceSnow ) ).mul( sub( 1., worn.mul( .8 ) ) ) );
		material.get('clearcoatRoughness').assign( clamp( mix( add( .24, roadData.g.mul( .13 ) ), add( .065, roadData.g.mul( .08 ) ), roadWater ).sub( polish.mul( .033 ) ), .10, .50 ) );

		return SurfaceResult( diffuseColor, normal, roughnessFactor, material.get('clearcoat'), material.get('clearcoatRoughness'), clearcoatNormal );

 })();
}
