// Test-only candidate atlas selection. Never writes the released game pointer.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
module.exports=function(root){
 if(!root)return {plugin:null,provenance:null};
 root=fs.realpathSync(root);
 const files=Object.fromEntries(fs.readdirSync(root).sort().filter(name=>fs.statSync(path.join(root,name)).isFile()).map(name=>[name,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex')]));
 if(!files['manifest.json.gz'])throw Error('Candidate atlas manifest missing');
 return {provenance:{root,files},plugin:{name:'profile-candidate-atlas',enforce:'pre',transform(code,id){
  if(id.split('?')[0].endsWith('/src/county-release.js'))return 'export const COUNTY_ASSET_ROOT="/__profile-atlas";';
 },configureServer(server){server.middlewares.use((req,res,next)=>{
  const url=new URL(req.url,'http://localhost');if(!url.pathname.startsWith('/__profile-atlas/'))return next();
  const name=url.pathname.slice('/__profile-atlas/'.length);
  if(!Object.hasOwn(files,name)){res.statusCode=404;res.end();return;}
  res.setHeader('Content-Type',name.endsWith('.json')?'application/json':'application/octet-stream');
  res.setHeader('Cache-Control','no-store');fs.createReadStream(path.join(root,name)).pipe(res);
 });}}};
};
