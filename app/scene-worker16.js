'use strict'
// Offline renderer only. This worker receives one pre-processed 224px
// crop at a time. No filename, session, metadata, network, or disk access.
let clip16
self.onmessage=async({data})=>{
 try{
  if(data.kind==='init'){
   ort.env.wasm.numThreads=1
   // A local file and its worker have distinct opaque origins. The
   // binary and module are therefore resolved inside this worker.
   const mjs=URL.createObjectURL(new Blob([data.paths.m],{type:'text/javascript'}))
   const wasm=URL.createObjectURL(new Blob([data.paths.bin],{type:'application/wasm'}))
   ort.env.wasm.wasmPaths={mjs,wasm}
   ort.env.wasm.initTimeout=30000
   try{
    clip16=await ort.InferenceSession.create(data.model,{executionProviders:['wasm'],graphOptimizationLevel:'all'})
   }finally{URL.revokeObjectURL(mjs);URL.revokeObjectURL(wasm)}
   self.postMessage(true)
   return
  }
  const input=new ort.Tensor('float32',data,[1,3,224,224])
  let y
  try{
   y=(await clip16.run({pixel_values:input})).image_embeds
   const den=Math.hypot(...y.data)||1
   self.postMessage(Array.from(y.data,x=>Math.round(x/den*10000)))
  }finally{input.dispose();y?.dispose();data.fill(0)}
 }catch{self.postMessage(false)}
}
