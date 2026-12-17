import {loadCountyAtlas} from '/src/county-atlas.js';
import {createCountyRoute} from '/src/county-route.js';
import {World} from '/src/world.js';
import {createAuthoredDiscoveryRenderer} from '/src/authored-discovery-renderer.js';
import {oldGrowthPlanting} from '/src/old-growth-grove.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {MeshStandardMaterial} from 'three';
const county=await loadCountyAtlas();
const world=Object.assign(Object.create(World.prototype),{county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county)});
const renderer=createAuthoredDiscoveryRenderer(world);
window.sites=world.authored().all().filter(s=>!s.headland).map(s=>s.id);
window.exportSite=async id=>{
  const plan=world.authored().plan(id),root=renderer.build(plan);
  root.position.set(0,0,0);root.rotation.y=0;
  root.traverse(o=>{
    o.userData={};
    if(!o.isMesh)return;
    o.material=new MeshStandardMaterial({color:o.material.color||0x687473,roughness:.72,side:2});
  });
  const bytes=new Uint8Array(await new GLTFExporter().parseAsync(root,{binary:true}));
  const chunks=[];
  for(let k=0;k<bytes.length;k+=8192)chunks.push(String.fromCharCode(...bytes.subarray(k,k+8192)));
  return {encoded:btoa(chunks.join('')),trees:id==='hollow_grove'?oldGrowthPlanting(plan,world.seed):null};
};
