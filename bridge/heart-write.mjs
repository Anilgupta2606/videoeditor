export async function heartWrite(task,input,signal,publicSource=false){
  const response=await fetch('http://127.0.0.1:8899/studio/write',{
    method:'POST',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(320000)]),
    headers:{'content-type':'application/json','x-studio-request':'1'},body:JSON.stringify({task,input,publicSource})
  }).catch(error=>{
    signal.throwIfAborted();
    throw Error('HEART AI did not respond. Check the HEART helper and configured providers, then retry.');
  });
  if(!response.ok)throw Error('HEART AI could not complete this request. No local writer was used.');
  return response.json();
}
