'use strict'
// Independent copies of the same offline model. Never start a worker
// in the mobile website or when resources are limited. Errors use the
// existing in-tab CPU session, including for the request that failed.
const ScenePool16=(()=>{
 const pool=[]
 let starting
 function lane(url){
  const w=new Worker(url)
  const slot={w,ok:false,busy:false}
  function close(){
   slot.ok=false
   w.terminate()
   slot.finish?.(null)
  }
  w.onerror=e=>{e.preventDefault();close()}
  w.onmessageerror=close
  w.onmessage=e=>e.data?slot.finish?.(e.data):close()
  slot.send=(data,timeout)=>new Promise(resolve=>{
   slot.busy=true
   const timer=setTimeout(close,timeout)
   slot.finish=result=>{
    clearTimeout(timer)
    slot.finish=null
    slot.busy=false
    resolve(result)
   }
   try{w.postMessage(data)}catch{close()}
  })
  slot.close=close
  return slot
 }
 async function start(model,paths){
  if(location.protocol!=='file:'||!window.Worker||!Detector.accelerated||
      (navigator.deviceMemory||0)<8||(navigator.hardwareConcurrency||0)<6)return
  let url
  try{
   url=URL.createObjectURL(new Blob([__SCENE_WORKER16__],{type:'text/javascript'}))
   // Handle four large foreground subjects together only on a capable
   // desktop. Browsers with a capped or unknown memory report keep the
   // original path. Never allocate a worker per person or per frame.
   const lanes=navigator.deviceMemory>=16&&navigator.hardwareConcurrency>=12?4:2
   for(let i=0;i<lanes;i++)pool.push(lane(url))
   await Promise.all(pool.map(async a=>{
    a.ok=!!await a.send({kind:'init',model,paths},20000)
   }))
  }catch{for(const a of pool)a.close()}
  finally{if(url)URL.revokeObjectURL(url)}
 }
 function init(bytes,paths){
  return starting??=start(bytes,paths)
 }
 // A burst of crops should not spill onto the UI thread when the first
 // workers are busy. Nothing is retained after completion. A failed lane
 // returns its work to the caller's normal in-tab fallback.
 const queue=[]
 function pump(){
  while(queue.length){
   const a=pool.find(k=>k.ok&&!k.busy)
   if(!a){
    if(!pool.some(k=>k.ok))for(const item of queue.splice(0))item.done(null)
    return
   }
   const {arr,done}=queue.shift()
   a.send(arr,8000).then(result=>{
    done(Array.isArray(result)&&result.length===512&&result.every(Number.isFinite)?result:null)
    pump()
   },()=>{a.close();done(null);pump()})
  }
 }
 async function run(arr){
  if(queue.length>=20)return null
  return new Promise(done=>{queue.push({arr,done});pump()})
 }
 addEventListener('pagehide',event=>{if(!event.persisted)for(const a of pool)a.close()})
 return {init,run,get count(){return pool.filter(a=>a.ok).length},
   get ready(){return pool.length>=2&&pool.every(a=>a.ok)}}
})()
