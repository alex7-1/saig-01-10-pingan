'use strict'
// tinylens/head-detector-small. Outputs anonymous rectangles only.
const HeadNet=(()=>{
 const checksum='e9e89a5620b6e1eef42eaf8379580b8c97ede0f965b77896194010fc1a2d12db'
 let net,loading,accelerated=false
 const cpu=bytes=>ort.InferenceSession.create(bytes,{executionProviders:['wasm'],graphOptimizationLevel:'all'})
 function valid(out){
  const s=out.scores.data,b=out.boxes.data
  return s.length>0&&b.length===4*s.length&&s.every(Number.isFinite)&&b.every(Number.isFinite)
 }
 async function init(){
  if(net)return
  if(!loading)loading=(async()=>{
   await Detector.init(true)
   webData.sizes.HEAD={sha:checksum,size:7103728}
   if(!window.HEAD){downloaded=0;weightSize=7103728;weightLabel='头部检测组件'}
   const bytes=await resource('HEAD')
   $('#job').textContent='准备双模型'
   // The offline package contains the float32-compatible position tables.
   // Keep the original web-only model on its known CPU execution path.
   if(typeof disk15!=='undefined'&&Detector.accelerated){
    try{
     net=await ort.InferenceSession.create(bytes,{executionProviders:['webgpu'],graphOptimizationLevel:'all'})
     accelerated=true
    }catch{net=null}
   }
   if(!net)net=await cpu(bytes)
  })().catch(e=>{loading=null;throw e})
  return loading
 }
 async function scan(im){
  const cv=document.createElement('canvas'),n=640*640
  cv.width=cv.height=640
  const g=cv.getContext('2d',{willReadFrequently:true})
  g.imageSmoothingQuality='high';g.drawImage(im,0,0,640,640)
  const pixels=g.getImageData(0,0,640,640).data,planes=new Float32Array(n*3)
  for(let i=0,j=0;i<n;i++,j+=4){
   planes[i]=pixels[j]/255;planes[n+i]=pixels[j+1]/255;planes[2*n+i]=pixels[j+2]/255
  }
  const x=new ort.Tensor('float32',planes,[1,3,640,640]),hits=[]
  let out
  try{
   try{
    out=await net.run({pixel_values:x})
    if(!valid(out))throw Error('头部检测异常')
   }catch(e){
    if(!accelerated)throw e
    for(const v of Object.values(out||{}))v.dispose()
    out=null
    const prior=net,other=await cpu(await resource('HEAD'))
    net=other;accelerated=false
    try{await prior.release()}catch{}
    out=await net.run({pixel_values:x})
    if(!valid(out))throw Error('头部检测异常')
   }
   const s=out.scores.data,b=out.boxes.data
   for(let i=0;i<s.length;i++){
    if(s[i]<.14)continue
    const cx=b[i*4],cy=b[i*4+1],dx=b[i*4+2]/2,dy=b[i*4+3]/2
    hits.push([cx,cy,dx,dy,s[i]])
   }
  }finally{x.dispose();if(out)for(const t of Object.values(out))t.dispose()}
  return hits
 }
 return {init,scan,get ready(){return !!net},get gpu(){return accelerated}}
})()
