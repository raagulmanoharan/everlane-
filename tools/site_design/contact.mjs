// Geometry review using game templates and streamed meshes. This intentionally
// omits the driving renderer, world dressing, terrain shading and film grade.
import {build} from 'esbuild';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {resolve,sep} from 'node:path';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';

const root=resolve('public'),out='artifacts/sites/contact';
mkdirSync(out,{recursive:true});
const bundle=await build({entryPoints:['tools/site_design/contact-page.js'],bundle:true,
  format:'esm',write:false,define:{__STORY_QA__:'false','import.meta.env.DEV':'false'}});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader','--disable-gpu-watchdog','--use-angle=swiftshader']});
try{
  const page=await browser.newPage();
  const server=createServer((req,res)=>{
    const path=new URL(req.url,'http://localhost/').pathname;
    if(path==='/favicon.ico')return res.writeHead(204).end();
    if(path==='/')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><script type=module src="/review.js"></script>');
    if(path==='/review.js')return res.writeHead(200,{'Content-Type':'application/javascript'}).end(bundle.outputFiles[0].contents);
    const file=resolve(root,'.'+path);
    if(!file.startsWith(root+sep))return res.writeHead(400).end();
    createReadStream(file).on('error',()=>res.writeHead(404).end()).pipe(res);
  });
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  server.unref();
  page.setDefaultTimeout(120000);
  page.on('pageerror',e=>console.error(e.stack));
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('unavailable'))console.error(m.text().slice(0,250));});
  await page.goto('http://127.0.0.1:'+server.address().port);
  const requests=process.argv.slice(2);
  const names=Object.keys(JSON.parse(readFileSync('docs/art-direction/site-design/measurements.json')));
  for(const id of requests.length?requests:names){
    const image=await page.evaluate(name=>window.inspect(name),id);
    writeFileSync(out+'/'+id+'.jpg',Buffer.from(image.split(',')[1],'base64'));
    console.log(id);
  }
}finally{await browser.close();}
