// A single transparent film accumulates drops. The two rubber edges displace
// water in the same coordinates in which their arms are drawn, including the
// outward and return strokes. No full-frame pixel loops during animation.
const TAU = Math.PI*2;
const STROKE = 1.43;
const clamp = n => Math.max(0,Math.min(1,n));
const noise = () => Math.random();
const between = (a,b) => a+(b-a)*noise();
function surface(w,h) {
  const canvas = typeof OffscreenCanvas === 'function'
    ? new OffscreenCanvas(w,h) : document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  return canvas.getContext('2d',{willReadFrequently:true});
}

function glow(c,x,y,r,colour) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,colour);
  g.addColorStop(1,'transparent');
  c.fillStyle=g;
  c.fillRect(x-r,y-r,2*r,2*r);
}

// Precompute a little library of imperfect water lenses. Refraction inverts
// the road and sky inside each bead. The rim loses light to the dark cabin.
function dropletAtlas(plate) {
  const size=42,n=16;
  const stamps=surface(size*n,size);
  const env=surface(96,54);
  env.drawImage(plate,0,0,96,54);
  const scene=env.getImageData(0,0,96,54).data;
  const pixels=stamps.createImageData(size*n,size);
  const colour=pixels.data;
  for(let k=0;k<n;k++){
    const shape=between(-.15,.15),lean=between(-.13,.13),spin=between(0,TAU);
    const warm=k>=12;
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const y=(j-20.5)/18,x=(i-20.5)/18+y*lean;
      const angle=Math.atan2(y,x);
      const d=Math.hypot(x,y)*(1+shape*y+.033*Math.cos(angle*3+spin)+.018*Math.sin(angle*5+spin));
      if(d>1.05)continue;
      const normal=Math.sqrt(Math.max(0,1-d*d));
      const refraction=.46+.49*(1-normal);
      const u=clamp(.49-x*refraction+.05*Math.sin(spin)),v=clamp(.62-y*refraction);
      const index=4*(Math.floor(53*v)*96+Math.floor(95*u));
      const edge=clamp((1-d)*7);
      const highlight=Math.exp(-((x+.22)**2*44+(y-.69)**2*105));
      const pin=Math.exp(-((x-.36)**2*87+(y+.72)**2*120));
      const rim=Math.exp(-(((d-.91)*21)**2))*Math.max(0,y-.25);
      const out=4*(j*size*n+k*size+i);
      const light=highlight*218+pin*160+rim*101;
      for(let ch=0;ch<3;ch++){
        colour[out+ch]=scene[index+ch]*edge*(.57+.7*edge)+light*(warm?[1,.68,.35][ch]:[.88,.97,1][ch]);
      }
      colour[out+3]=Math.min(1,Math.max(.48,.86-.28*normal)+light/460)*255*clamp((1.05-d)*14);
    }
  }
  stamps.putImageData(pixels,0,0);
  return stamps.canvas;
}

export function bladePosition(w,h,side,amount) {
  const reach=Math.min(w*(side?.459:.432),h*(side?.875:.81));
  const x=w*(side?.914:.465),y=h*(side?.958:.973);
  const angle=Math.PI+(side?.117:.15)+amount*(side?1.59:1.4);
  const joint=reach*.594;
  const heading=angle-.041;
  const cx=x+joint*Math.cos(heading),cy=y+joint*Math.sin(heading);
  const dx=reach*.40*Math.cos(angle),dy=reach*.40*Math.sin(angle);
  return {x,y,cx,cy,angle,heading,joint,reach,rootX:cx-dx,rootY:cy-dy,tipX:cx+dx,tipY:cy+dy};
}

export function bladePhase(age) {
  const t=clamp(age/STROKE);
  return .5-.5*Math.cos(Math.PI*(t<.535?t/.535:1+(t-.535)/.465));
}

function stroke(c,points,colour,width){
  c.beginPath();
  c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.strokeStyle=colour;
  c.lineWidth=width;
  c.stroke();
}

function blade(c,b,h) {
  const scale=h/720;
  const half=b.reach*.40/scale;
  const length=b.joint/scale;
  // Draw a narrow bowed blade, its spring yoke, hinge and enamel arm.
  c.save();
  c.translate(b.cx,b.cy);
  c.rotate(b.angle);
  c.scale(scale,scale);
  c.lineCap='round';
  c.lineJoin='round';
  stroke(c,[-half,-4,-half*.55,-3,half*.55,-3,half,-4],'#090e11',6);
  stroke(c,[-half,-7,-half*.55,-6,half*.55,-6,half,-7],'#b1c2ce8a',.92);
  stroke(c,[-half*.87,-3,-half*.68,1,-half*.32,2,-14,6,14,6,half*.32,2,half*.68,1,half*.87,-3],'#04090c',5.5);
  stroke(c,[-half*.87,-1,-half*.68,3,-half*.32,4,-14,8,14,8,half*.32,4,half*.68,3,half*.87,-1],'#425055',1);
  for(const x of [-.68,-.32,.32,.68]){
    c.fillStyle='#060b0e';c.fillRect(x*half-2,-5,4.5,10);
    c.fillStyle='#66737a';c.fillRect(x*half-1,1,2,2);
  }
  c.rotate(b.heading-b.angle);
  const arm=c.createLinearGradient(0,-5,0,10);
  arm.addColorStop(0,'#020305');arm.addColorStop(.72,'#121b22');arm.addColorStop(.86,'#44525a');arm.addColorStop(1,'#080d10');
  stroke(c,[-length,0,-length*.76,-6,-length*.23,0,-12,6,2,6],'#03070b',10);
  stroke(c,[-length,0,-length*.76,-6,-length*.23,0,-12,6,2,6],arm,7);
  stroke(c,[-length,0,-length*.76,-6],'#06080a',16);
  stroke(c,[-12,4,10,4],'#080e14',14);
  stroke(c,[-12,10,10,10],'#586367',1.15);
  c.fillStyle='#364048';c.beginPath();c.arc(0,4,2.5,0,TAU);c.fill();
  c.fillStyle='#090c10';c.beginPath();c.arc(0,4,1.6,0,TAU);c.fill();
  c.restore();
}

function surround(c,w,h,lamp) {
  // Shadow under the rubber seal and a sliver of reflected sky on the dash.
  const shade=c.createRadialGradient(w*.51,h*.44,h*.22,w*.51,h*.44,Math.hypot(w,h)*.54);
  shade.addColorStop(0,'#00061200');shade.addColorStop(.76,'#02060c35');shade.addColorStop(1,'#010309d8');
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  c.beginPath();c.moveTo(0,h*.97);c.quadraticCurveTo(w*.52,h*.892,w,h*.961);
  c.lineTo(w,h);c.lineTo(0,h);c.closePath();
  c.save();c.clip();
  const dash=c.createLinearGradient(0,h*.93,0,h);
  for(const [at,tint] of [[0,'#020306'],[.21,'#080f15'],[.23,'#18212b'],[.31,'#080b10'],[.60,'#18212a'],[1,'#04060a']])dash.addColorStop(at,tint);
  c.fillStyle=dash;c.fill();
  c.translate(lamp,h*.969);c.scale(1,.20);
  glow(c,0,0,w*.07,'#dc955858');
  c.restore();
  c.fillStyle='#020509';
  for(let i=0;i<45;i++)c.fillRect(w*(.38+i*.005),h*.97,w*.0035,h*.009);
  c.beginPath();c.moveTo(0,h*.027);c.quadraticCurveTo(w*.5,-h*.02,w,h*.031);
  c.lineTo(w,0);c.lineTo(0,0);c.fill();
}

// A cloud-to-cloud discharge, partly lost in the brightest fold of the cloud.
// This buffer is only sampled during the brief pulse.
function stormLight(c,x,y,r) {
  glow(c,x,y,r*.84,'#9ebbe981');
  glow(c,x,y,r*.38,'#bccdf8ae');
  function branch(ax,ay,bx,by,weight,fork) {
    const count=35;
    const points=[ax,ay];
    for(let i=1;i<=count;i++){
      const u=i/count;
      const px=ax+(bx-ax)*u+between(-.012,.012)*r;
      const py=ay+(by-ay)*u+between(-.016,.016)*r;
      points.push(px,py);
      if(fork&&i%10===0)branch(px,py,px-between(.04,.13)*r,py+between(-.09,.09)*r,weight*.47,false);
    }
    stroke(c,points,'#b1c6fa46',weight*3.4);
    stroke(c,points,'#f4f6ffed',weight);
  }
  branch(x+r*.099,y-r*.11,x-r*.24,y+r*.13,r*.002,true);
}

export function createGlass(canvas,plate,emit) {
  // Keep the bitmap work on the worker's CPU surfaces. In particular, avoid
  // queuing thousands of sprite draws ahead of the game's GPU warmup.
  const c=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  const atlas=dropletAtlas(plate);
  const runs=[];
  let w,h,unit,glass,scene,frame,flash,haze,lamp,lampY,stormX,stormY,area;
  let age=0,lastWipe=-3,nextWipe=.32,nextFlash=1.17,lastFlash=-10,tip=0,cleared=0;
  function stamp(x,y,size,alpha=1){
    const sunlit=Math.abs(x-lamp)<.12*w&&y>lampY-h*.16;
    const stampIndex=(sunlit&&noise()<.7?12:0)+Math.floor(noise()*(sunlit?4:12));
    glass.globalAlpha=alpha;
    glass.drawImage(atlas,42*stampIndex,0,42,42,x-size*.5,y-size*.6,size,size*between(.96,1.28));
    glass.globalAlpha=1;
  }
  function sprinkle(count) {
    for(let i=0;i<count;i++){
      const size=unit*(1.55+Math.pow(noise(),7)*between(5,16));
      stamp(noise()*w,noise()*h,size,between(.55,1));
    }
  }
  function resize(width,height){
    canvas.width=w=width;canvas.height=h=height;
    tip=cleared=0;
    unit=h/780;area=w*h/(1280*720);
    const s=Math.max(w/plate.width,h/plate.height);
    const pw=plate.width*s,ph=plate.height*s,ox=(w-pw)*.56,oy=(h-ph)*.50;
    lamp=ox+pw*.625;lampY=oy+ph*.57;
    stormX=ox+pw*.824;stormY=Math.max(.11*h,oy+ph*.17);
    scene=surface(w,h);scene.drawImage(plate,ox,oy,pw,ph);
    scene.fillStyle='#07101e2a';scene.fillRect(0,0,w,h);
    glow(scene,lamp,lampY,h*.17,'#ffbf745c');
    // The displaced warm arc in the coating stays on the optical axis.
    const arc=scene.createRadialGradient(lamp,lampY,h*.263,lamp,lampY,h*.31);
    arc.addColorStop(0,'#ffcb7300');arc.addColorStop(.42,'#f1be6326');arc.addColorStop(.72,'#98b2cc0f');arc.addColorStop(1,'#c7ac6700');
    scene.fillStyle=arc;scene.beginPath();scene.moveTo(lamp,lampY);scene.arc(lamp,lampY,h*.31,2.58,4.38);scene.fill();
    const blur=surface(Math.ceil(w/10),Math.ceil(h/10));
    blur.drawImage(scene.canvas,0,0,blur.canvas.width,blur.canvas.height);
    haze=blur.canvas;
    frame=surface(w,h);surround(frame,w,h,lamp);
    flash=surface(w,h);stormLight(flash,stormX,stormY,h);
    glass=surface(w,h);
    const count=Math.round(4900*w/h);
    sprinkle(count);
    runs.length=0;
    for(let i=0;i<13;i++){
      const x=noise()*w,y=noise()*h;
      runs.push({x,y,r:between(4.5,10)*unit,v:between(26,111)*unit});
      stroke(glass,[x-3*unit,y-h*.16,x+unit,y-h*.08,x,y],'#10192643',unit*3);
    }
  }
  function flow(dt){
    // Attenuate old beads without repeatedly rounding the underlying sky
    // to 8-bit colour. Keep the image and the transparent water film separate.
    glass.globalCompositeOperation='destination-out';
    glass.fillStyle='#000';
    glass.globalAlpha=dt*.2;
    glass.fillRect(0,0,w,h);
    glass.globalAlpha=1;
    glass.globalCompositeOperation='source-over';
    sprinkle(Math.round(dt*(430+Math.min(area,1)*700)));
    if(runs.length<18&&noise()<dt*4)runs.push({x:noise()*w,y:noise()*.3*h,r:between(5,11)*unit,v:between(32,116)*unit});
    for(let i=runs.length-1;i>=0;i--){
      const drop=runs[i],x=drop.x,y=drop.y;
      if(y>h){runs.splice(i,1);continue;}
      drop.v=Math.max(18*unit,drop.v*between(.88,1.12));
      drop.x+=Math.sin(y*.058)*unit*dt*11;
      drop.y+=Math.min(unit*150,drop.v)*dt;
      // Drain down the same path. Leave thin glints at the meniscus.
      glass.globalCompositeOperation='destination-out';
      glass.lineCap='round';
      stroke(glass,[x,y,drop.x,drop.y],'#000',drop.r*.65);
      glass.globalCompositeOperation='source-over';
      glass.lineCap='butt';
      stroke(glass,[x,y,drop.x,drop.y],'#1423383b',drop.r*.56);
      stroke(glass,[x+drop.r*.29,y,drop.x+drop.r*.29,drop.y],'#e9f7ff45',unit*.76);
    }
  }
  function sweep(side,from,to){
    const n=Math.max(1,Math.ceil(22*Math.abs(to-from)));
    let a=bladePosition(w,h,side,from);
    for(let k=1;k<=n;k++){
      const b=bladePosition(w,h,side,from+(to-from)*k/n);
      glass.globalCompositeOperation='destination-out';
      glass.beginPath();glass.moveTo(a.rootX,a.rootY);glass.lineTo(b.rootX,b.rootY);
      glass.lineTo(b.tipX,b.tipY);glass.lineTo(a.tipX,a.tipY);glass.closePath();
      glass.fillStyle='#000';glass.fill();glass.lineWidth=1.7;glass.strokeStyle='#000';glass.stroke();
      glass.globalCompositeOperation='source-over';
      stroke(glass,[a.tipX,a.tipY,b.tipX,b.tipY],'#91a8b958',unit*1.8);
      for(let j=0;j<5;j++)stamp(b.tipX+between(-2,2)*unit,b.tipY+between(-2,2)*unit,unit*between(1.2,4));
      a=b;
    }
    // Long rivulets must not keep running across a freshly cleared patch.
    for(let i=runs.length-1;i>=0;i--){
      const x=runs[i].x-a.x,y=runs[i].y-a.y,d=Math.hypot(x,y);
      const u=(Math.atan2(-y,-x)-(side?.117:.15)+.025)/(side?1.59:1.4);
      if(d>.19*a.reach&&d<a.reach&&u>=Math.min(from,to)-.025&&u<=Math.max(from,to)+.025)runs.splice(i,1);
    }
  }
  function glazing() {
    c.drawImage(scene.canvas,0,0);
    c.globalAlpha=.63;
    c.drawImage(haze,0,0,w,h);
    c.globalAlpha=1;
    if(!cleared)return;
    // The tip and heel orbit the spindle at different radii. Restore the
    // sharp plate inside the union of the two swept sectors, then let the
    // mist gather again. Clip once so that the overlap never gets brighter.
    c.save();
    c.beginPath();
    for(let side=0;side<2;side++){
      const b=bladePosition(w,h,side,0);
      const delta=bladePosition(w,h,side,cleared).angle-b.angle;
      const tip=Math.atan2(b.tipY-b.y,b.tipX-b.x);
      const heel=Math.atan2(b.rootY-b.y,b.rootX-b.x);
      c.moveTo(b.tipX,b.tipY);
      c.arc(b.x,b.y,Math.hypot(b.tipX-b.x,b.tipY-b.y),tip,tip+delta);
      c.arc(b.x,b.y,Math.hypot(b.rootX-b.x,b.rootY-b.y),heel+delta,heel,true);
      c.closePath();
    }
    c.clip();
    c.globalAlpha=Math.exp(-.15*Math.max(0,age-lastWipe-STROKE));
    c.drawImage(scene.canvas,0,0);
    c.restore();
  }
  function draw(dt,reduced=false){
    if(!reduced){
      age+=dt;
      if(age>=nextWipe){lastWipe=age;nextWipe=age+between(3.15,4.38);emit('stroke');}
      if(age>=nextFlash){
        lastFlash=age;nextFlash=age+between(8,15);
        emit('thunder',between(1.08,2.7));
      }
      flow(dt);
    }
    const amount=reduced?0:bladePhase(age-lastWipe);
    if(tip!==amount){
      sweep(0,tip,amount);sweep(1,tip,amount);tip=amount;
    }
    cleared=Math.max(cleared,amount);
    glazing();
    const t=age-lastFlash;
    if(!reduced&&t<.92){
      const intensity=.74*Math.exp(-4.6*t)+.16*Math.exp(-(((t-.21)*13)**2));
      c.globalCompositeOperation='lighter';c.globalAlpha=intensity;
      c.drawImage(flash.canvas,0,0);
      c.globalAlpha=intensity*.17;c.drawImage(scene.canvas,0,0);
      c.globalAlpha=1;c.globalCompositeOperation='source-over';
    }
    c.drawImage(glass.canvas,0,0);
    // Render the moving head once, leaving just the thin stream on the glass.
    for(const {x,y,r} of runs){
      const sprite=Math.abs(x-lamp)<.12*w&&y>lampY-h*.16?13:3;
      c.drawImage(atlas,sprite*42,0,42,42,x-r*.7,y-r*.93,r*1.4,r*1.86);
    }
    for(let i=0;i<2;i++)blade(c,bladePosition(w,h,i,amount),h);
    c.drawImage(frame.canvas,0,0);
    return {sweeping:age-lastWipe<STROKE,flashing:t<.92};
  }
  return {resize,draw,rumble(){nextFlash=Math.min(nextFlash,age+.63);}};
}

// The worker stays responsive while the game compiles its initial scene.
// A non-worker client uses this same simulation with a lower frame ceiling.
export function startGlass(canvas,image,emit) {
  const glass=createGlass(canvas,image,emit);
  let timer,previous=0,width,height,paused=false,reduced=false,slow=false,loading=true;
  function tick() {
    const now=performance.now();
    const dt=previous?Math.min(.18,(now-previous)/1000):0;
    previous=now;
    const {sweeping,flashing}=glass.draw(dt,reduced);
    if(!reduced){
      const interval=sweeping||flashing?(slow?56:loading?42:32):(loading||slow?116:72);
      timer=setTimeout(tick,Math.max(8,interval-(performance.now()-now)));
    }
  }
  return {
    configure(message) {
      if(message.rumble){glass.rumble();return;}
      clearTimeout(timer);
      if(width!==message.width||height!==message.height){
        width=message.width;height=message.height;
        glass.resize(width,height);
      }
      paused=message.hidden;
      reduced=message.reduced;
      slow=message.slow;
      loading=message.loading;
      previous=0;
      if(!paused)tick();
    },
    dispose(){clearTimeout(timer);image.close?.();}
  };
}
