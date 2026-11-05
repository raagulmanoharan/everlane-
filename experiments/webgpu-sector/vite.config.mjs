import {defineConfig} from '../../node_modules/vite/dist/node/index.js';
import path from 'node:path';
const here=path.dirname(new URL(import.meta.url).pathname),repo=path.resolve(here,'../..');
export default defineConfig({root:here,publicDir:path.join(repo,'public'),resolve:{alias:[{find:'three/addons',replacement:path.join(here,'node_modules/three/examples/jsm')},{find:'three/webgpu',replacement:path.join(here,'node_modules/three/build/three.webgpu.js')},{find:'three/tsl',replacement:path.join(here,'node_modules/three/build/three.tsl.js')},{find:/^three$/,replacement:path.join(here,'node_modules/three/build/three.module.js')}]},server:{host:'0.0.0.0',port:5261,fs:{allow:[repo]}},build:{copyPublicDir:false,outDir:path.join(repo,'artifacts/webgpu-sector/dist'),emptyOutDir:true}});
