// Read-only source audit. Reachability is not permission to delete a module:
// QA, workers, bake tools and browser fixtures can have independent roots.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseAst} from 'rollup/parseAst';

const functionTypes=new Set(['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression']);
function children(node,visit){
 for(const [key,value] of Object.entries(node)){
  if(Array.isArray(value)){for(const child of value)if(child?.type)visit(child,key);}
  else if(value?.type)visit(value,key);
 }
}

/** Resolve import references lexically, including shadowed parameters/blocks.
 * This reports unreferenced bindings only, not whether a used export is useful.
 */
export function auditImportBindings(code){
 const ast=parseAst(code),scopes=new WeakMap(),bindings=new WeakSet(),imports=[];
 const scope=(parent,isFunction=false)=>({parent,isFunction,names:new Map()});
 const top=scope(null,true);
 function bind(pattern,owner,kind='local'){
  if(!pattern)return;
  if(pattern.type==='Identifier'){
   bindings.add(pattern);
   let record=owner.names.get(pattern.name);
   if(!record){record={name:pattern.name,kind,used:false};owner.names.set(pattern.name,record);}
   return record;
  }
  if(pattern.type==='RestElement')return bind(pattern.argument,owner,kind);
  if(pattern.type==='AssignmentPattern')return bind(pattern.left,owner,kind);
  if(pattern.type==='ArrayPattern')for(const part of pattern.elements)bind(part,owner,kind);
  if(pattern.type==='ObjectPattern')for(const part of pattern.properties)bind(part.type==='RestElement'?part.argument:part.value,owner,kind);
 }
 function declare(node,current,parent,key){
  // The discriminant runs before the case block's shared lexical scope exists.
  if(node.type==='SwitchStatement'){
   scopes.set(node,current);declare(node.discriminant,current,node,'discriminant');
   const cases=scope(current);for(const item of node.cases)declare(item,cases,node,'cases');
   return;
  }
  if(node.type==='FunctionDeclaration'&&node.id)bind(node.id,current);
  if(node.type==='ClassDeclaration'&&node.id)bind(node.id,current);
  if(functionTypes.has(node.type)){
   current=scope(current,true);
   if(node.type==='FunctionExpression'&&node.id)bind(node.id,current);
   for(const parameter of node.params)bind(parameter,current);
  }else if(node.type==='CatchClause'){
   current=scope(current);bind(node.param,current);
  }else if(node.type==='StaticBlock')current=scope(current,true);
  // Body declarations cannot shadow references in default parameter values.
  // Giving bodies a var scope also models non-simple parameter environments.
  else if(node.type==='BlockStatement')current=scope(current,functionTypes.has(parent?.type)&&key==='body');
  else if(['ForStatement','ForInStatement','ForOfStatement'].includes(node.type))current=scope(current);
  else if(node.type==='ClassExpression'&&node.id){current=scope(current);bind(node.id,current);}
  scopes.set(node,current);
  if(node.type==='ImportDeclaration')for(const specifier of node.specifiers){
   const record=bind(specifier.local,current,'import');record.source=node.source.value;record.start=node.start;imports.push(record);
  }
  if(node.type==='VariableDeclaration'){
   let owner=current;if(node.kind==='var')while(!owner.isFunction)owner=owner.parent;
   for(const declaration of node.declarations)bind(declaration.id,owner);
  }
  children(node,(child,childKey)=>declare(child,current,node,childKey));
 }
 declare(ast,top);
 function references(node,parent,key){
  if(node.type==='ImportDeclaration')return;
  if(['ExportNamedDeclaration','ExportAllDeclaration'].includes(node.type)&&node.source)return;
  if(node.type==='Identifier'&&!bindings.has(node)){
   const property=(parent?.type==='MemberExpression'&&key==='property')||(['Property','MethodDefinition','PropertyDefinition'].includes(parent?.type)&&key==='key');
   if(!(property&&!parent.computed)&&key!=='label'&&!(parent?.type==='ExportSpecifier'&&key==='exported')&&parent?.type!=='MetaProperty'){
    for(let owner=scopes.get(node);owner;owner=owner.parent){const record=owner.names.get(node.name);if(record){record.used=true;break;}}
   }
  }
  children(node,(child,childKey)=>references(child,node,childKey));
 }
 references(ast);
 return {ast,unused:imports.filter(record=>!record.used).map(({name,source,start})=>({name,source,line:code.slice(0,start).split('\n').length}))};
}

function sourceFiles(root){
 const result=[];
 function walk(dir){for(const item of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const file=path.join(dir,item.name);if(item.isDirectory())walk(file);else if(/\.js$/.test(item.name))result.push(file);}}
 walk(path.join(root,'src'));return result;
}
export function auditSourceReachability(root){
 root=path.resolve(root);
 const modules=new Map(),unusedImports=[],unsupported=[];
 for(const file of sourceFiles(root)){
  const code=fs.readFileSync(file,'utf8'),{ast,unused}=auditImportBindings(code),dependencies=[];
  unusedImports.push(...unused.map(record=>({file:path.relative(root,file),...record})));
  function collect(node){
   if(['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration'].includes(node.type)&&node.source)dependencies.push(node.source.value);
   if(node.type==='ImportExpression'){
    if(typeof node.source?.value==='string')dependencies.push(node.source.value);
    else unsupported.push({file:path.relative(root,file),kind:'nonliteral dynamic import'});
   }
   if(node.type==='CallExpression'&&node.callee?.type==='MemberExpression'&&node.callee.property?.name==='addModule'&&typeof node.arguments[0]?.value==='string')dependencies.push(node.arguments[0].value);
   if(node.type==='NewExpression'&&node.callee?.name==='Worker'&&typeof node.arguments[0]?.value==='string')dependencies.push(node.arguments[0].value);
   if(node.type==='NewExpression'&&node.callee?.name==='URL'&&typeof node.arguments[0]?.value==='string'&&node.arguments[1]?.type==='MemberExpression'&&node.arguments[1].object?.type==='MetaProperty')dependencies.push(node.arguments[0].value);
   children(node,collect);
  }
  collect(ast);modules.set(file,dependencies);
 }
 // Current Vite inputs are resolve('index.html') and resolve('controller.html').
 // Derive them from the actual config AST and then inspect their module scripts.
 const htmlInputs=[];
 function inputs(node){if(node.type==='CallExpression'&&node.callee?.name==='resolve'&&node.arguments.length===1&&typeof node.arguments[0]?.value==='string'&&node.arguments[0].value.endsWith('.html'))htmlInputs.push(path.resolve(root,node.arguments[0].value));children(node,inputs);}
 inputs(parseAst(fs.readFileSync(path.join(root,'vite.config.js'),'utf8')));
 const roots=[];
 for(const file of htmlInputs)for(const match of fs.readFileSync(file,'utf8').matchAll(/<script\b(?=[^>]*\btype=["']module["'])[^>]*\bsrc=["']([^"']+)["']/g))roots.push(match[1].startsWith('/')?path.join(root,match[1]):path.resolve(path.dirname(file),match[1]));
 if(!roots.length)throw new Error('No statically resolved Vite HTML module roots; inspect config before using this report.');
 function resolve(from,specifier){
  if(!specifier.startsWith('.')&&!specifier.startsWith('/src/'))return null;
  const candidate=specifier.startsWith('/src/')?path.join(root,specifier):path.resolve(path.dirname(from),specifier.split('?')[0]);
  for(const file of [candidate,candidate+'.js',path.join(candidate,'index.js')])if(modules.has(file))return file;
  return null;
 }
 const reached=new Set(),pending=[...roots];
 while(pending.length){const file=pending.pop();if(reached.has(file))continue;reached.add(file);for(const specifier of modules.get(file)||[]){const next=resolve(file,specifier);if(next)pending.push(next);}}
 const candidates=[...modules.keys()].filter(file=>!reached.has(file)),outsideReferences={};
 const needles=candidates.map(file=>{
  const relative=path.relative(root,file),name=path.basename(file);
  outsideReferences[relative]=[];
  return {relative,needle:name==='index.js'?relative:name};
 });
 // Read each review or test once even when many modules have separate roots.
 function collectReviews(dir){
  if(!fs.existsSync(dir))return;
  for(const item of fs.readdirSync(dir,{withFileTypes:true})){
   const file=path.join(dir,item.name);
   if(item.isDirectory()){collectReviews(file);continue;}
   if(!/\.(?:js|mjs|cjs|html|md)$/.test(item.name))continue;
   const code=fs.readFileSync(file,'utf8');
   for(const {relative,needle} of needles)if(code.includes(needle))outsideReferences[relative].push(path.relative(root,file));
  }
 }
 if(needles.length)for(const dir of ['tests','tools','public','experiments','docs'])collectReviews(path.join(root,dir));
 return {kind:'Static lexical-import and production module reachability audit; not a performance benchmark or automatic deletion list',htmlInputs:htmlInputs.map(file=>path.relative(root,file)),entryRoots:roots.map(file=>path.relative(root,file)),sourceModuleCount:modules.size,productionReachable:reached.size,unreachableFromProduction:[...modules.keys()].filter(file=>!reached.has(file)).map(file=>path.relative(root,file)),outsideReferences,unusedImports,unsupported,limits:['Independent tests, tools, review pages and bake roots are intentionally not production entry roots.','Reference searches and side-effect review are required before deleting a candidate.','Only local literal imports/re-exports and import.meta URL modules are followed; package resolution is left to the production build.']};
}

function selfTest(){
 const fixtures=[
  ["import {foo} from 'x'; function f(foo){return foo;}",['foo']],
  ["import {foo} from 'x'; function f(bar){return foo+bar;}",[]],
  ["import {foo} from 'x'; {let foo=1; console.log(foo);} foo();",[]],
  ["import {foo} from 'x'; for(let foo of [])console.log(foo);",['foo']],
  ["import {foo} from 'x'; function f(){console.log(foo);var foo=2;}",['foo']],
  ["import {foo} from 'x'; export {foo};",[]],
  ["import {foo} from 'x'; class C { [foo](){return true;} }",[]],
  ["import {foo} from 'x'; function f({foo}){return foo;}",['foo']],
  ["import {foo} from 'x'; const f=({bar:foo})=>foo;",['foo']],
  ["import {foo} from 'x'; try{}catch(foo){console.log(foo);}",['foo']],
  ["import {foo} from 'x'; class C {static {var foo=1;console.log(foo);}}",['foo']],
  ["import {foo} from 'x'; const value={foo};",[]],
  ["import {foo} from 'x'; function f(x=foo){return x;}",[]],
  ["import {foo} from 'x'; function f(foo){return ()=>foo;} foo();",[]],
  ["import {foo} from 'x'; function f(x=foo){let foo=1;return x;}",[]],
  ["import {foo} from 'x'; function f(x=foo){var foo=1;return x;}",[]],
  ["import {foo} from 'x'; function f(x=foo){function foo(){}return x;}",[]],
  ["import {foo} from 'x'; switch(foo){case 1:let foo=2;console.log(foo);}",[]],
  ["import {foo} from 'x'; switch(1){case foo:let foo=2;console.log(foo);}",['foo']],
  ["import {foo} from 'x'; export {foo as bar} from 'y';",['foo']],
 ];
 for(const [code,wanted]of fixtures){
  const actual=auditImportBindings(code).unused.map(record=>record.name);
  if(JSON.stringify(actual)!==JSON.stringify(wanted))throw new Error('Lexical import fixture failed: '+code);
 }
 return {passed:true,lexicalScopeFixtures:fixtures.length};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),usage='Usage: node tools/audit-source-reachability.mjs [--root=checkout] [--output=report.json] | --self-test | --help';
 if(args.length===1&&args[0]==='--help'){console.log(usage);process.exit(0);}
 if(args.length===1&&args[0]==='--self-test'){console.log(JSON.stringify(selfTest()));process.exit(0);}
 const seen=new Set();
 for(const argument of args){const match=/^--(root|output)=(.+)$/.exec(argument);if(!match||seen.has(match[1]))throw new Error(usage);seen.add(match[1]);}
 const root=args.find(value=>value.startsWith('--root='))?.slice(7)||fileURLToPath(new URL('..',import.meta.url));
 const result=auditSourceReachability(root),output=args.find(value=>value.startsWith('--output='))?.slice(9);
 if(output){fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');}
 console.log(JSON.stringify(result,null,2));
}
