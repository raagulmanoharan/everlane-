// Static planning coverage. This does not establish runtime compatibility or dead code.
import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve, relative, extname} from 'node:path';
import {createHash} from 'node:crypto';

const dir=fileURLToPath(new URL('.',import.meta.url));
const root=resolve(dir,'../../..');
const read=p=>readFileSync(resolve(root,p));
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','inherit']}).trim();
const tracked=(...paths)=>git('ls-files','--',...paths).split('\n').filter(Boolean).sort();
const hash=b=>createHash('sha256').update(b).digest('hex');
const streams=JSON.parse(readFileSync(resolve(dir,'WORKSTREAMS.json')));
const backlog=JSON.parse(readFileSync(resolve(dir,'BACKLOG.json')));
const ids=new Set(backlog.tasks.map(t=>t.id));
if(ids.size!==backlog.tasks.length)throw Error('Duplicate task IDs');
const seen=new Set(),active=new Set();
function visit(id){
  if(!ids.has(id))throw Error(`Unknown dependency ${id}`);
  if(active.has(id))throw Error(`Dependency cycle at ${id}`);
  if(seen.has(id))return;
  active.add(id);
  for(const dep of backlog.tasks.find(t=>t.id===id).dependsOn)visit(dep);
  active.delete(id);seen.add(id);
}
for(const id of ids)visit(id);
for(const t of backlog.tasks){
  if(!t.deliverables.length||!t.acceptance.length||!t.validation.length)throw Error(`Incomplete task ${t.id}`);
}
const features={
  shaderHook:/\bonBeforeCompile\b/g,
  globalShaderChunk:/\bShaderChunk\b/g,
  customShaderMaterial:/\b(?:RawShaderMaterial|ShaderMaterial)\b/g,
  glslSource:/\b(?:vertexShader|fragmentShader)\b|\b[A-Z_]+GLSL\b|\/\*\s*glsl\s*\*\//g,
  webglTarget:/\bWebGL(?:Cube|3D|Array)?RenderTarget\b/g,
  legacyComposer:/\b(?:EffectComposer|ShaderPass|UnrealBloomPass|OutputPass)\b/g,
  rendererContext:/renderer\.getContext\s*\(/g,
  renderCallback:/\b(?:onBeforeRender|onAfterRender|customDepthMaterial|customDistanceMaterial)\b/g,
  batching:/\b(?:BatchedMesh|InstancedMesh|InstancedBufferGeometry)\b/g,
  canvas2D:/\.getContext\(\s*['"]2d['"]/g,
  textures:/\b(?:TextureLoader|CanvasTexture|DataTexture|Data3DTexture|CompressedTexture|CubeTexture|HDRLoader|GLTFLoader|Texture)\b/g,
  workers:/\bnew Worker\b/g,
};
function scan(text){
  const result={};
  for(const [feature,re]of Object.entries(features)){
    re.lastIndex=0;
    const lines=[...text.matchAll(re)].map(m=>text.slice(0,m.index).split('\n').length);
    if(lines.length)result[feature]=[...new Set(lines)];
  }
  return result;
}
const source=tracked('src').map(path=>{
  const short=path.slice(4),owners=streams.groups.filter(g=>(g.files||'').split(/\s+/).includes(short)||(g.prefixes||[]).some(p=>short.startsWith(p)));
  if(owners.length!==1)throw Error(`${path}: expected one owner; got ${owners.map(o=>o.task)}`);
  const owner=owners[0];if(!ids.has(owner.task))throw Error(`${path}: bad task`);
  const bytes=read(path),isText=['.js','.json','.css','.md',''].includes(extname(path));
  const text=isText?bytes.toString('utf8'):'';
  return {path,task:owner.task,disposition:owner.mode,sha256:hash(bytes),bytes:bytes.length,
    signals:extname(path)==='.js'?scan(text):{},
    materialTypes:[...new Set(text.match(/\b(?:Mesh\w*Material|ShaderMaterial|RawShaderMaterial|SpriteMaterial|PointsMaterial|Line\w*Material)\b/g)||[])].sort(),
    imports:[...new Set([...text.matchAll(/(?:from\s*|import\s*\()\s*['"]([^'"]+)['"]/g)].map(m=>m[1]))].sort(),
    runtimeStatus:'not-audited-in-this-planning-pass'};
});
for(const group of streams.groups)for(const file of (group.files||'').split(/\s+/).filter(Boolean)){
  if(!source.some(s=>s.path==='src/'+file))throw Error(`Stale workstream entry: ${file}`);
}
const assets=tracked('public/assets','public/world').map(path=>{
  const bytes=read(path);
  return {path,sha256:hash(bytes),bytes:bytes.length,task:path.startsWith('public/world/')?'WG24':'WG07',
    role:path.startsWith('public/world/')?'frozen-world-data':'asset-or-provenance',
    admission:'retain; inspect referenced material, color space, alpha, format, mips and licensing before conversion'};
});
const support=tracked('tools','tests','experiments/webgpu-sector').map(path=>({path,task:path.startsWith('tests/')?'WG33':path.startsWith('experiments/')?'WG34':path.startsWith('tools/world/')?'WG32':'WG34',sha256:hash(read(path)),disposition:'retain pending caller/build/runtime-evidence review'}));
const entrypoints=tracked().filter(p=>!p.includes('/')&&/\.(?:js|mjs|html|css|json)$/.test(p)).map(path=>({path,sha256:hash(read(path)),task:['package.json','package-lock.json'].includes(path)?'WG03':'WG32'}));
const signalFiles=Object.fromEntries(Object.keys(features).map(k=>[k,source.filter(s=>s.signals[k]).length]));
const current={schemaVersion:1,auditDate:'2026-11-06',evidenceKind:'fresh static source inventory; not a gameplay validation',baselineCommit:backlog.baselineCommit,mainCommit:backlog.mainCommit,scope:'all tracked src; public/assets; public/world; tools; tests; WebGPU experiment; root entry/build files',
  limitations:['Regex signals include comments and references; they are not counts of runtime materials.','Imports are candidate dependencies, not proof of reachability. Dynamic imports, workers, HTML entries, runtime factories and offline consumers require WG02/WG34 review.','Runtime-generated textures and material variants require the WG02 scene registry; public review galleries are evidence, not texture inventories.','No file is approved for removal by this inventory.'],
  summary:{sourceFiles:source.length,sourceJavaScript:source.filter(s=>s.path.endsWith('.js')).length,assetFiles:assets.length,supportFiles:support.length,entryFiles:entrypoints.length,signalFiles},source,assets,support,entrypoints};
const output=resolve(dir,'INVENTORY.json');
if(process.argv.includes('--write'))writeFileSync(output,JSON.stringify(current,null,2)+'\n');
else{
  if(!existsSync(output))throw Error('Missing inventory; run with --write');
  if(readFileSync(output,'utf8')!==JSON.stringify(current,null,2)+'\n')throw Error('Inventory drift: inspect changes, update owners, then regenerate');
}
for(const t of backlog.tasks)for(const p of t.referenceFiles||[])if(!existsSync(resolve(root,p)))throw Error(`Missing reference ${t.id}: ${p}`);
console.log(JSON.stringify({ok:true,inventory:relative(root,output),taskCount:ids.size,...current.summary},null,2));
