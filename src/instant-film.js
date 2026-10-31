// Developed once per shutter release. No film work is added to driving frames.
export async function developInstantFilm(blob,{createdAt=Date.now(),seed=1}={}){
  const bitmap=await createImageBitmap(blob),width=bitmap.width,height=bitmap.height;
  const image=document.createElement('canvas');image.width=width;image.height=height;
  const ctx=image.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0);bitmap.close();
  const pixels=ctx.getImageData(0,0,width,height),data=pixels.data;
  let noise=(Number(seed)||createdAt)>>>0;
  const random=()=>{noise=(Math.imul(noise,1664525)+1013904223)>>>0;return noise/4294967296;};
  for(let y=0;y<height;y++){
    const dy=(y/height-.5)*2;
    for(let x=0;x<width;x++){
      const i=(y*width+x)*4,r=data[i],g=data[i+1],b=data[i+2],l=.299*r+.587*g+.114*b;
      const dx=(x/width-.5)*2,edge=1-.045*(dx*dx+dy*dy),grain=(random()+random()-1)*3.2;
      // Slightly compressed dye response, cream highlights and cooler shadows.
      data[i]=6+(.90*(l+(r-l)*.90)+3*(l/255))*edge+grain;
      data[i+1]=7+.91*(l+(g-l)*.90)*edge+grain;
      data[i+2]=9+(.87*(l+(b-l)*.90)+2*(1-l/255))*edge+grain;
    }
    if(y%512===511)await new Promise(resolve=>setTimeout(resolve,0));
  }
  ctx.putImageData(pixels,0,0);
  const border=Math.round(width*.045),bottom=Math.round(width*.12),print=document.createElement('canvas');
  print.width=width+2*border;print.height=height+border+bottom;
  const paper=print.getContext('2d'),tile=document.createElement('canvas');tile.width=tile.height=128;
  const t=tile.getContext('2d'),texture=t.createImageData(128,128);
  for(let i=0;i<texture.data.length;i+=4){const n=Math.round((random()-.5)*6);texture.data.set([236+n,231+n,217+n,255],i);}
  t.putImageData(texture,0,0);paper.fillStyle=paper.createPattern(tile,'repeat');paper.fillRect(0,0,print.width,print.height);
  paper.drawImage(image,border,border);
  paper.strokeStyle='rgba(54,49,40,.24)';paper.lineWidth=Math.max(1,width/2000);paper.strokeRect(border+.5,border+.5,width-1,height-1);
  const date=new Date(createdAt),label=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join(' . ');
  paper.fillStyle='#5b5b53';paper.font=`italic ${Math.round(width*.015)}px Georgia, serif`;paper.textAlign='right';paper.fillText(label,print.width-border,print.height-bottom*.4);
  const thumb=document.createElement('canvas');thumb.width=420;thumb.height=Math.round(420*print.height/print.width);thumb.getContext('2d').drawImage(print,0,0,thumb.width,thumb.height);
  const thumbnail=thumb.toDataURL('image/jpeg',.80);
  const developed=await new Promise((resolve,reject)=>print.toBlob(result=>result?resolve(result):reject(Error('Unable to develop photograph')),'image/jpeg',.93));
  // Release the temporary full-size pixel buffers before returning to the world.
  const dimensions={width:print.width,height:print.height,sensorWidth:width,sensorHeight:height};image.width=image.height=print.width=print.height=1;
  return{blob:developed,thumbnail,...dimensions};
}
