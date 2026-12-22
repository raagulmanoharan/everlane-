import {Fn,If,Discard,vec2,vec3,vec4,float,attribute,varying,positionGeometry,uv,cameraPosition,screenCoordinate,normalize,distance,sin,atan,fract,floor,mix,smoothstep,dot,max,texture,select,uniform} from 'three/tsl';
import {live,foliageReflectance} from './surface-nodes.js';
import {vegetationHash as grain} from './vegetation-nodes.js';

export function configureForestCards(material,u,mobile=false){
  // Per-render camera state, never a mutation of the shared readiness buffers.
  const proxyView=uniform(0).onRenderUpdate(({camera})=>camera.userData.foliageProxy?1:0);
  const root=attribute('treeRoot','vec3'),shape=attribute('treeShape','vec4'),ready=attribute('treeReady','float'),born=attribute('treeBorn','vec2'),tint=attribute('treeTint','float'),tier=attribute('treeTier','float'),transition=attribute('treeTransition','float');
  const facing=normalize(cameraPosition.xz.sub(root.xz).add(.0001)),angle=atan(facing.x,facing.y).sub(shape.w),viewAngle=varying(angle.div(Math.PI*2).mul(4).add(8).mod(4));
  const dist=distance(root.xz,live(u.vegAnchor,'vec3').xz);
  material.positionNode=Fn(()=>{
    const right=vec3(facing.y,0,facing.x.negate()),stretch=shape.y,scale=shape.x.div(10);
    // Compress only the dense, distant stand. Use each tree's original
    // orientation for stable variation, shared across the tier crossfade.
    // The trunk foot and the close match to the mesh stay fixed.
    const stand=smoothstep(115,340,dist);
    const width=float(1).sub(stand.mul(fract(shape.w.mul(3.17)).mul(.18).add(.065)));
    const leader=float(1).add(stand.mul(fract(shape.w.mul(1.37)).sub(.5)).mul(.21));
    const p=root.add(right.mul(positionGeometry.x).mul(12).mul(scale).mul(stretch).mul(width)).toVar();
    const elevation=positionGeometry.y.mul(12).add(5).mul(scale).mul(leader);
    p.y.addAssign(elevation);
    // The nearest integer is still the distance tier. Its fractional
    // residual carries the leader's wind lean with no extra buffer.
    const lean=tier.sub(floor(tier.add(.5)));
    p.xz.addAssign(vec2(1,.39).mul(lean).mul(elevation));
    const flex=max(0,positionGeometry.y.add(.5)).pow(2),wave=sin(live(u.vegTime).mul(.92).add(root.x.mul(.037)).add(root.z.mul(.029)));
    p.xz.addAssign(vec2(.92,.39).mul(wave).mul(flex).mul(live(u.vegWind)).mul(.4));
    if(mobile){
      // Collapse fully covered quads before rasterization. The card used
      // to shade the pixels behind its own tree and discard them later.
      // Mirrors and the paint probe can require the proxy even nearby.
      const native=ready.greaterThan(1.5).and(live(u.vegRevealTime).sub(born.y).greaterThanEqual(.65))
        .and(dist.lessThanEqual(live(u.vegFadeRange,'vec2').x)).and(proxyView.lessThan(.5));
      const invisible=select(tier.greaterThan(.5),dist.lessThanEqual(560).or(dist.greaterThanEqual(1750)),dist.greaterThanEqual(650).or(native));
      const retired=transition.greaterThanEqual(-1.5).and(transition.lessThan(-.5));
      return select(retired.or(invisible),root,p);
    }
    return p;
  })();
  material.maskNode=transition.lessThan(-1.5).or(transition.greaterThanEqual(-.5));
  // Vary the live-crown floor within each atlas family. Keep the foot and
  // tip pinned, and use the exact same coordinates for colour and snow.
  const h=uv().y.sub(1/12).mul(1.2).clamp();
  const middle=h.mul(float(1).sub(h));
  const lift=fract(tint.mul(31)).sub(.5);
  const canopyY=uv().y.add(middle.mul(lift).mul(.57));
  const taper=h.sub(.52).mul(fract(tint.mul(23)).sub(.5)).mul(.91);
  const canopyX=uv().x.sub(.5).mul(taper.add(1)).add(.5);
  // The 192px cells have 16px of clear margin. Reject the outer 12px
  // before a coarse mip can borrow the next crown or root. View selection
  // is constant across a card, even at the four-view wrap.
  const cell=vec2(canopyX,canopyY),edge=cell.sub(.5).abs();
  const atlasUV=cell.clamp(.0625,.9375);
  const treeUv=view=>{
    const base=floor(shape.z.add(.5)),row=floor(base.div(2)),variant=base.mod(2);
    return vec2(variant.mul(4).add(view.mod(4)),float(11).sub(row)).add(atlasUV).div(vec2(8,12));
  };
  material.colorNode=Fn(()=>{
    const blend=live(u.forestBlend),pixel=grain(screenCoordinate.xy),rangePixel=grain(screenCoordinate.yx.add(vec2(33,17)));
    If(blend.lessThan(1),()=>{
      const transitionPixel=grain(screenCoordinate.xy.add(vec2(79,23)));
      If(transition.greaterThan(.5).and(transitionPixel.greaterThanEqual(blend)).or(transition.lessThan(-1.5).and(transitionPixel.lessThan(blend))),()=>Discard());
    });
    const lod=live(u.vegLodRange,'vec2'),fade=live(u.vegFadeRange,'vec2'),nearWeight=float(1).sub(smoothstep(lod.x,lod.y,dist));
    const full=ready.mod(2).greaterThan(.5),medium=ready.greaterThan(1.5),clock=live(u.vegRevealTime);
    const fullReveal=clock.sub(born.x).div(.65).clamp(),farReveal=clock.sub(born.y).div(.65).clamp();
    const revealPixel=select(fullReveal.greaterThanEqual(1).and(farReveal.greaterThanEqual(1)),0,grain(screenCoordinate.xy.add(vec2(11.7,53.3))));
    const geometryVisible=full.and(pixel.lessThan(nearWeight)).and(revealPixel.lessThan(fullReveal))
      .or(medium.and(revealPixel.lessThan(farReveal)))
      .and(rangePixel.lessThan(float(1).sub(smoothstep(fade.x,fade.y,dist)))).and(proxyView.lessThan(.5));
    const band=smoothstep(560,650,dist),coverage=select(tier.greaterThan(.5),band.mul(float(1).sub(smoothstep(1550,1750,dist))),float(1).sub(band));
    If(tier.lessThan(.5).and(geometryVisible).or(grain(screenCoordinate.xy.add(19)).greaterThanEqual(coverage)),()=>Discard());
    If(max(edge.x,edge.y).greaterThan(.4375),()=>Discard());
    const aUv=treeUv(floor(viewAngle)),bUv=treeUv(floor(viewAngle).add(1));
    const a=texture(u.atlas.value,aUv),b=texture(u.atlas.value,bUv),viewBlend=fract(viewAngle),alpha=mix(a.a,b.a,viewBlend);
    // Adjacent view blends used to fill gaps wherever either view covered
    // a pixel. Keep the edge close to half coverage as two crowns overlap.
    // Use a continuous threshold, anchored to the tree, not a screen dither.
    const overlap=viewBlend.mul(float(1).sub(viewBlend));
    const coverageCut=mix(.29,float(.35).add(overlap.mul(.42)),smoothstep(60,145,dist));
    If(alpha.lessThan(coverageCut),()=>Discard());
    const traitA=texture(u.forestTraits.value,aUv),traitB=texture(u.forestTraits.value,bUv);
    const color=mix(a.rgb.mul(a.a),b.rgb.mul(b.a),viewBlend).div(max(alpha,.001)).toVar();
    const traits=mix(traitA.rgb.mul(a.a),traitB.rgb.mul(b.a),viewBlend).div(max(alpha,.001)),evergreen=shape.z.greaterThan(17.5);
    const exposure=smoothstep(.12,.94,uv().y).mul(.63).add(traits.b.mul(.37)).clamp();
    const leafColor=foliageReflectance(color).mul(mix(vec3(.73,.84,.89),vec3(1.40,1.31,.83),exposure));
    color.assign(mix(color.mul(vec3(.46,.36,.275)),leafColor,traits.g));
    If(evergreen.not().and(traits.g.greaterThan(.5)).and(grain(floor(uv().mul(vec2(31,43))).add(tint.mul(71))).greaterThan(live(u.vegRetention))),()=>Discard());
    const luma=dot(color,vec3(.2126,.7152,.0722));
    If(evergreen.not(),()=>color.assign(mix(color,luma.mul(vec3(1.35,.7,.22)),live(u.vegAutumn).mul(.85).mul(traits.g))));
    const snow=live(u.vegSnow);color.mulAssign(float(1).sub(live(u.vegWetness).mul(mix(.20,.18,traits.g)).mul(float(1).sub(snow))));
    color.assign(mix(color,vec3(.96,1,1.04).mul(traits.b),snow.mul(traits.r)));
    color.mulAssign(tint.mul(live(u.vegDaylight).mul(.965).add(.035)));
    return vec4(color,1);
  })();
  material.userData.surfaceFamily='ez-tree-impostor';
}
