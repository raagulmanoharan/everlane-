// Compatibility entry point for the maintained native WebGPU component gate.
// The old WebGL shader-string probe is retired; historical output stays intact.
const path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const result=spawnSync(process.execPath,[path.join(root,'tools/webgpu/material-smoke.cjs')],{
 cwd:root,stdio:'inherit',env:{...process.env,GATE_FIXTURE:'component-fixture.js',GATE_ONLY:'components',CAPTURE_OUTPUT:process.env.CAPTURE_OUTPUT||'artifacts/webgpu-port/component-gate'},
});
if(result.error)throw result.error;
process.exitCode=result.status??1;
