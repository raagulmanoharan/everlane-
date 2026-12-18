import initJolt from 'jolt-physics/wasm';

// Keep the same Jolt package/version, but let browsers fetch/cache/compile the binary
// directly instead of parsing a multi-megabyte base64 string in the game JS.
export default async function loadJolt(){
 if(typeof window==='undefined')return initJolt();
 // Let Vite rewrite the URL directly. No extra JS request (or interpreting
 // the binary as an ES module when serving a linked dependency).
 const url=new URL('jolt-physics/jolt-physics.wasm.wasm',import.meta.url).href;
 return initJolt({locateFile:()=>url});
}
