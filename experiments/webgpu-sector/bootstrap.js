(new URLSearchParams(location.search).get('scene')==='coast'?import('./coastal.js'):import('./main.js')).catch(error=>{
 console.error(error);
 document.querySelector('#status').textContent='This experiment needs a desktop browser with WebGPU enabled.';
 const detail=document.createElement('pre');detail.id='error';detail.textContent='The WebGPU renderer could not start.\n'+error.message;document.body.append(detail);
});
