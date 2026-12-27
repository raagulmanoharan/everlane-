// Assemble blind X/Y plates with the same random order for all views of a
// subject. Put only the output directory in front of a reviewer. The key is
// private, outside it. Additional captures can be added incrementally.
// node tools/narrative/characters/screen-pairs.mjs <captures> <review output>
// <captures>/{before,after}{,-entry,-line}{,-motion} are the respective
// screen.mjs outputs with no flags, --handoff or --performance, optionally --motion.
import {execFileSync} from 'node:child_process';
import {randomInt} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,relative,resolve} from 'node:path';

const [base,out]=process.argv.slice(2);
if(!base||!out||!relative(out,base).startsWith('..'))throw Error('Use separate capture and review directories');
mkdirSync(out,{recursive:true});
const keyPath=resolve(base,'key.json');
const key=existsSync(keyPath)?JSON.parse(readFileSync(keyPath,'utf8')):{};
function plate(files,name,tile,size){
  execFileSync('montage',[...files,'-geometry',size+'+1+1','-tile',tile,'-strip','-quality','95',join(out,name+'.jpg')]);
}
for(const subject of ['1','2']){
  const order=randomInt(2)?['before','after']:['after','before'];
  for(const [i,letter] of ['X','Y'].entries())key[subject+letter]??=order[i];
  for(const suffix of ['','-entry','-line']){
    const folders=['X','Y'].map(letter=>resolve(base,key[subject+letter]+suffix));
    if(folders.every(path=>Array.from({length:6},(_,i)=>join(path,subject+'-'+(i+1)+'.jpg')).every(existsSync)))
      for(const [i,folder] of folders.entries())plate(Array.from({length:6},(_,j)=>join(folder,subject+'-'+(j+1)+'.jpg')),
       subject+'XY'[i]+suffix,'2x3','510x287');
    const clips=folders.map(path=>path+'-motion');
    if(!clips.every(path=>existsSync(join(path,'manifest.json'))&&existsSync(join(path,subject+'.mp4'))))continue;
    const ticks=suffix==='-line'?[2,7,9,11,14,17,19,22,26,31,34,37,42,47,51,56]:
      suffix?[2,12,20,26,36,43,50,57,59,62,65,68,72,76,80,87]:[2,12,22,34,38,43,47,50,56,62,67,76,84,86,90,97];
    for(const [i,clip] of clips.entries())plate(ticks.map(t=>join(clip,subject,String(t).padStart(4,'0')+'.jpg')),
       subject+'XY'[i]+suffix+'-motion','4x4','340x191');
    execFileSync('ffmpeg',['-loglevel','error',...clips.flatMap(path=>['-i',join(path,subject+'.mp4')]),
      '-filter_complex','hstack=inputs=2[xy]','-map','[xy]','-map','0:a?','-c:a','copy','-c:v','libx264','-threads','2','-crf','18','-pix_fmt','yuv420p',
      '-movflags','+faststart','-y',join(out,subject+suffix+'-XY.mp4')]);
  }
}
writeFileSync(keyPath,JSON.stringify(key));
console.log('Pair order saved separately in',keyPath);
