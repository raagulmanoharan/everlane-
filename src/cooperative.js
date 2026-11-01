// Complete an incremental generator when synchronous work is explicitly
// required (for example preload or disposal of a partially staged resource).
export function finishBuild(task){
  let result;
  do{result=task.next();}while(!result.done);
  return result.value;
}
