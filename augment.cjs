const fs=require('fs')
module.exports=function({read,once,cut,write}){
 let d=read('original/detector.js')
 // A distant person may be completely inside a near person's bounding
 // rectangle. Only suppress comparable boxes on a shared top edge.
 d=once(d,'area>.72*Math.min(ab,ac)&&Math.abs(b.t-c.t)', 'area>.72*Math.min(ab,ac)&&(b.cls!==0||Math.min(ab,ac)>.09*Math.max(ab,ac))&&Math.abs(b.t-c.t)')
 d=cut(d,'  async function init(){','  // Detections remain')
 d=once(d,'  // Detections remain',`  let preparing,visionReady
  async function prepare(){
    if(net)return accelerated
    const [m,w,model]=await Promise.all([resource('MOD'),resource('WASM'),resource('MODEL')])
    const url=URL.createObjectURL(new Blob([m],{type:'text/javascript'}))
    const wasm=URL.createObjectURL(new Blob([w],{type:'application/wasm'}))
    ort.env.wasm.numThreads=1
    ort.env.wasm.wasmPaths={mjs:url,wasm}
    ort.env.wasm.initTimeout=60000
    $('#job').textContent='启动本机识别';$('#phase').textContent='照片留在本机'
    let adapter
    try{adapter=await navigator.gpu?.requestAdapter()}catch{}
    if(adapter&&!adapter.info?.isFallbackAdapter){
      try{net=await ort.InferenceSession.create(model,{executionProviders:['webgpu'],graphOptimizationLevel:'all'});accelerated=true}catch{}
    }
    if(!net)net=await ort.InferenceSession.create(model,{executionProviders:['wasm'],graphOptimizationLevel:'all'})
    return accelerated
  }
  async function init(onlyPeople=false){
    if(!preparing){beginWeights(false);preparing=prepare().catch(e=>{preparing=null;throw e})}
    await preparing
    if(!onlyPeople&&!vision&&webData.sizes.VIS){
       if(!visionReady){
         beginWeights(true)
         visionReady=(async()=>{vision=await ort.InferenceSession.create(await resource('VIS'),{executionProviders:['wasm'],graphOptimizationLevel:'all'})})().catch(e=>{visionReady=null;throw e})
       }
       await visionReady
    }
    return accelerated
  }
  // Detections remain`)
 d=once(d,'  function pixels(',`  async function countDense(image,notify){
    if(!net)throw Error('请先加载识别组件')
    const peopleOnly=async(...args)=>(await scan(...args)).filter(x=>x.cls===0)
    const main=await peopleOnly(image)
    const seed=nms(main,.20,.46)
    const hits=nms(main,.12,.55)
    const mirror=document.createElement('canvas')
    mirror.width=image.width;mirror.height=image.height
    const g=mirror.getContext('2d');g.translate(image.width,0);g.scale(-1,1);g.drawImage(image,0,0)
    const tasks=[]
    for(const [a,b,flip] of [[2,2,false],[3,2,false],[4,3,false],[5,4,false],[3,2,true]]){
      const [cols,rows]=image.width>=image.height?[a,b]:[b,a]
      const tw=1.3/cols,th=1.35/rows
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
        const x=(1-tw)*i/(cols-1),y=(1-th)*j/(rows-1)
        if(a>=4||flip){
          const near=seed.filter(p=>p.r>=x-.04&&p.l<=x+tw+.04&&p.b>=y-.04&&p.t<=y+th+.04)
          if(near.length<(a===4?1:2))continue
        }
        tasks.push({flip,i,j,cols,rows,x,y,tw,th})
      }
    }
    try{
     for(let idx=0;idx<tasks.length;idx++){
      const {flip,i,j,cols,rows,x,y,tw,th}=tasks[idx]
      await notify(idx+1,tasks.length)
      const tile=await peopleOnly(flip?mirror:image,[flip?1-x-tw:x,y,tw,th],.13)
      for(const box of nms(tile,.13,.55)){
        if(flip){const l=box.l;box.l=1-box.r;box.r=1-l;box.x=1-box.x}
        if(i&&box.l<x+.01||j&&box.t<y+.01||i<cols-1&&box.r>x+tw-.01||j<rows-1&&box.b>y+th-.01)continue
        hits.push(box)
      }
     }
     return nms(hits,.15,.46)
    }finally{mirror.width=mirror.height=1}
  }
  function pixels(`)
 d=once(d,'return {init,scan,nms,run,','return {init,countDense,get ready(){return !!net},scan,nms,run,')
 write('app/detector.js',d)
 let net=read('original/network.js')
 net=once(net,'let downloaded=0;',`let downloaded=0,weightSize=0,weightLabel=''
function beginWeights(extra){
 downloaded=0
 weightSize=(extra?['VIS']:['WASM','MOD','MODEL']).reduce((s,k)=>s+webData.sizes[k].size,0)
 weightLabel=extra?'扩展识别组件':'人数识别组件'
}`)
 net=once(net,'const size=Object.values(webData.sizes).reduce((n,v)=>n+v.size,0);','const size=weightSize;')
 net=once(net,"progress('加载识别组件',pct,100);","progress(weightLabel,pct,100);")
 net=once(net,"pct+'% · 初次下载约 108 兆，请保持页面打开'","pct+'% · 照片留在本机，请保持页面打开'")
 write('app/network.js',net)
 write('app/draw.js',once(read('original/draw.js'),'[(i-counts.length+1)*seconds/60,v]','[series.times?.[i]??(i-counts.length+1)*seconds/60,v]'))
}
