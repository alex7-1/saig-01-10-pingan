'use strict';
// DM-Count, an independent map of person mass. Only localized proposals may
// add a mark. A large disagreement is presented for human review.
const CrowdMap=(()=>{
 const size=352,len=size*size,side=44
 let net,pending,gpu=false
 async function init(){
  if(net)return
  if(!pending)pending=(async()=>{
   await HeadNet.init()
   webData.sizes.CROWD={size:21591658,sha:'1609fe3dd36374854ec43bad027d54bf8e46369ce6fdcc618bb07c575902b94c'}
   if(!window.CROWD){downloaded=0;weightSize=21591658;weightLabel='客流密度模型'}
   const bytes=await resource('CROWD')
   if(Detector.accelerated)try{
    net=await ort.InferenceSession.create(bytes,{executionProviders:['webgpu']})
    gpu=true
   }catch{}
   if(!net)net=await ort.InferenceSession.create(bytes,{executionProviders:['wasm']})
  })().catch(e=>{pending=null;throw e})
  return pending
 }
 async function scan(im){
  const cv=document.createElement('canvas')
  cv.width=cv.height=size
  const g=cv.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(im,0,0,size,size)
  const data=g.getImageData(0,0,size,size).data,planes=new Float32Array(len*3)
  for(let i=0,j=0;i<len;i++,j+=4){
   planes[i]=(data[j]/255-.485)/.229
   planes[i+len]=(data[j+1]/255-.456)/.224
   planes[i+len*2]=(data[j+2]/255-.406)/.225
  }
  const input=new ort.Tensor('float32',planes,[1,3,size,size]);let out
  try{
   out=await net.run({[net.inputNames[0]]:input})
   return Array.from(out[net.outputNames[0]].data,x=>Math.round(Math.max(0,x)*100000)/100000)
  }finally{input.dispose();if(out)for(const v of Object.values(out))v.dispose()}
 }
 function mass(map,rect=[0,0,1,1]){
  const [x,y,w,h]=rect
  let sum=0
  for(let j=0;j<side;j++){
   const dy=Math.max(0,Math.min(j+1,(y+h)*side)-Math.max(j,y*side))
   if(!dy)continue
   for(let i=0;i<side;i++){
    const dx=Math.max(0,Math.min(i+1,(x+w)*side)-Math.max(i,x*side))
    sum+=dx*dy*map[j*side+i]
   }
  }
  return sum
 }
 function apply(joint,map,heads){
  if(!Array.isArray(map)||map.length!==side*side||map.some(x=>!Number.isFinite(x)||x<0||x>1000))throw Error('密度结果无效，请重拍')
  const boxes=joint.boxes,base=boxes.length,estimate=mass(map)
  // Check a head against a nearby torso and its local density before
  // retaining a possible duplicate. A high local mass can mean two rows.
  const people=boxes.filter(q=>q.source!=='head')
  const heights=people.map(b=>b.b-b.t).sort((a,b)=>a-b),median=heights[heights.length>>1]||0
  if(people.length>=4&&estimate>1){
   for(let i=boxes.length-1;i>=0;i--){
    const a=boxes[i]
    if(a.source!=='head')continue
    const y=(a.t+a.b)/2
    const peak=mass(map,[a.x-.035,y-.035,.07,.07])
    if(peak>2||a.score>=.5&&peak>.08)continue
    const distance=Math.min(...people.map(b=>Math.hypot((a.x-b.x)/(b.r-b.l),(y-b.t-.12*(b.b-b.t))/(.4*(b.b-b.t)))))
    if(distance<(peak<.1?.30:.27))boxes.splice(i,1)
   }
  }
  const before=boxes.length
  // Require a localized density response independent of the head proposal.
  // On tiny rows many adjacent points can share a peak, so restrict additions.
  const row=median<=.14&&joint.body>0&&heads.filter(a=>a[4]>=.3).length>before*1.15&&heads.filter(a=>a[4]>=.3).length<before*1.5
  if(before>=5&&(median>.14||row)&&estimate>=before*.5&&estimate<before*1.4&&joint.passes&&joint.cutoff>=.4){
   const budget=Math.max(1,Math.floor(before*.14))
   for(const [x,y,w,h,score] of heads.slice().sort((a,b)=>b[4]-a[4])){
    if(boxes.length-before>=budget||score<(before>=10?.30:.35))break
    if(x<=0||y<=0||x>=1||y>=1||w<=0||h<=0)continue
    if(boxes.some(b=>x>=b.l-w*.4&&x<=b.r+w*.4&&y>=b.t-h*.7&&y<=b.t+(b.b-b.t)*.53+h))continue
    const r=Math.min(.055,Math.max(.037,1.2*h))
    if(mass(map,[x-r,y-r,2*r,2*r])<.28)continue
    boxes.push({x,y:Math.min(1,y+h),l:Math.max(0,x-w),t:Math.max(0,y-h),r:Math.min(1,x+w),b:Math.min(1,y+h),score,cls:0,source:'head',crowd:true})
   }
  }
  // Compare a weak head-only box to the actual head already linked to
  // each body. A shoulder-width test alone loses people in the second row.
  let suppressed=0
  if(estimate<=boxes.length*1.8)for(let i=boxes.length-1;i>=0;i--){
   const q=boxes[i]
   if(q.source!=='head'||q.score>=.34)continue
   if(people.some(b=>b.cap&&Math.hypot((b.cap.x-q.x)/(.5*(q.r-q.l)+b.cap.w),(b.cap.y-(q.t+q.b)/2)/(.5*(q.b-q.t)+b.cap.h))<.7)){
    boxes.splice(i,1);suppressed++
   }
  }
  const remaining=boxes.length
  if(remaining>=4&&median>=.12&&estimate>=remaining*.5&&estimate<remaining*1.3){
   const budget=Math.max(1,Math.floor(remaining*.12))
   for(const [x,y,w,h,score] of heads.slice().sort((a,b)=>b[4]-a[4])){
    if(score<.29||boxes.length-remaining>=budget)break
    if(w<=0||h<=0||x<=0||x>=1||y<=0||y>=1)continue
    if(boxes.some(b=>x>=b.l-w*.32&&x<=b.r+w*.32&&y>=b.t-h*.5&&y<=b.t+.55*(b.b-b.t)+h))continue
    if(mass(map,[x-.038,y-.038,.076,.076])<.3)continue
    boxes.push({x,y:Math.min(1,y+h),l:Math.max(0,x-w),t:Math.max(0,y-h),r:Math.min(1,x+w),b:Math.min(1,y+h),score,cls:0,source:'head',crowd:true})
   }
  }
  joint.uncertain=joint.uncertain||suppressed>0||Math.abs(estimate-boxes.length)>Math.max(2,boxes.length*.25)
  joint.extra+=boxes.length-base
  joint.density={map,base,added:boxes.filter(b=>b.crowd).length,removed:base-before+suppressed}
  return joint
 }
 const inZone=(map,[x,y,r,b])=>mass(map,[x,y,r-x,b-y])
 return {init,scan,apply,mass,inZone,get ready(){return !!net},get gpu(){return gpu}}
})()
