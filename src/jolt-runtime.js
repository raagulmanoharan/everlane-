import initJolt from 'jolt-physics/wasm';

// Keep the same Jolt package/version, but let browsers fetch/cache/compile the binary
// directly instead of parsing a multi-megabyte base64 string in the game JS.
export default async function loadJolt(){
 if(typeof window==='undefined')return initJolt();
 const {default:url}=await import('jolt-physics/jolt-physics.wasm.wasm?url');
 return initJolt({locateFile:()=>url});
}
