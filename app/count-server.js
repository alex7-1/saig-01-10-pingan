'use strict'
const CounterHost=(()=>{
 const key='street01-device-v1'
 let online=location.hash!=='#count-local',active,epoch=0
 try{if(localStorage.getItem(key))online=false}catch{}
 function toggle(){
  cancel();online=!online
  try{if(online)localStorage.removeItem(key);else localStorage.setItem(key,'1')}catch{}
  if(/^#count(-local)?$/.test(location.hash))history.replaceState(null,'',location.pathname+(online?'#count':'#count-local'))
 }
 function cancel(){epoch++;active?.abort()}
 window.addEventListener('pagehide',cancel)
 async function run(cv,signals=false,validFrame=()=>true,outfit=false){
  const versionAtStart=epoch
  if(!online)throw Error('已改用本机')
  const payload=await StreetVision.photo(cv,1024,.88)
  canCount()
  if(versionAtStart!==epoch||!online||!validFrame())throw Error('已取消')
  const ctl=active=new AbortController(),timer=setTimeout(()=>ctl.abort(),12000)
  try{
   const r=await fetch('api/count',{method:'POST',mode:'same-origin',redirect:'error',credentials:'same-origin',referrerPolicy:'no-referrer',cache:'no-store',signal:ctl.signal,headers:{'Content-Type':payload.type,'X-Street':'count-v1','X-Street-View':signals&&outfit?'detail-items-v1':'detail-v1',...(signals?{'X-Street-Mode':'signals-v1','X-Street-Regions':'wide-v1'}:{})},body:payload})
   if(r.status===403||r.status===404)throw Error('请从专属入口重开')
   if([400,413,422].includes(r.status))throw Error('请换一张清晰的静态照片')
   if(!r.ok)throw Error('计数服务忙，请重试或改用本机')
   const {scene,version,boxes,heads,computeMs,fine,focus16=null,tiles=[],top=null,density,strips=[],stripY=null}=await r.json()
   const valid=x=>Number.isFinite(x)&&x>=0&&x<=1
   if(version!==1||!(Number.isInteger(computeMs)&&computeMs>=0)||!Array.isArray(boxes)||!Array.isArray(heads)||boxes.length>300||heads.length>300||
    !Array.isArray(tiles)||!((tiles.length===0&&top===null)||((tiles.length===2||tiles.length===3)&&valid(top)&&top<=(tiles.length===2?.38:.61)))||!tiles.every(t=>Array.isArray(t)&&t.length<=300)||
    !Array.isArray(strips)||!(strips.length===0||strips.length===4&&valid(stripY)&&stripY<=.71)||!strips.every(t=>Array.isArray(t)&&t.length<=300)||
    ![boxes,...tiles,...strips].flat().every(b=>b&&b.cls===0&&[b.x,b.y,b.l,b.r,b.t,b.b,b.score].every(valid))||!heads.every(h=>Array.isArray(h)&&h.length===5&&h.every(valid)))throw Error('识别返回异常，请重试')
   if(signals){
    const vector=a=>Array.isArray(a)&&a.length===512&&a.every(x=>Number.isInteger(x)&&Math.abs(x)<=10000)
    const regions=xs=>Array.isArray(xs)&&xs.length<=6&&xs.every(x=>Array.isArray(x)&&x.length===2&&
     Array.isArray(x[0])&&x[0].length===4&&x[0].every(valid)&&x[0][0]<x[0][2]&&x[0][1]<x[0][3]&&
     Array.isArray(x[1])&&[41,43,46].includes(x[1].length)&&x[1].every(s=>Number.isInteger(s)&&Math.abs(s)<=101000))
    const marks=x=>Array.isArray(x)&&x.every(s=>Number.isInteger(s)&&Math.abs(s)<=101000)
    const extras=x=>Array.isArray(x)&&x.length<=6&&x.length===scene.areas?.length&&x.every(s=>marks(s)&&s.length===12)
    const parts=x=>Array.isArray(x)&&x.length<=6&&x.every(row=>Array.isArray(row)&&row.length===5&&
     row.slice(0,2).every(r=>Array.isArray(r)&&r.length===4&&r.every(valid)&&r[0]<r[2]&&r[1]<r[3])&&marks(row.slice(2)))
    if(scene?.version!==1||scene.areas&&!regions(scene.areas)||scene.items16&&!extras(scene.items16)||scene.arms16&&!parts(scene.arms16)||!Array.isArray(scene.extra)||scene.extra.length>300||!scene.extra.every(b=>b&&Number.isInteger(b.cls)&&b.cls>=0&&b.cls<80&&b.l<b.r&&b.t<b.b&&[b.l,b.t,b.r,b.b,b.x,b.y,b.score].every(valid))||!vector(scene.vec)||scene.part&&!vector(scene.part)||scene.crops&&(!Array.isArray(scene.crops)||scene.crops.length!==2||!scene.crops.every(vector))||!Array.isArray(scene.objects)||scene.objects.length>160||
       !scene.objects.every(x=>x&&Number.isInteger(x.cls)&&x.cls>0&&x.cls<80&&x.l<x.r&&x.t<x.b&&[x.l,x.t,x.r,x.b,x.x,x.y,x.score].every(valid)))throw Error('综合识别未就绪，请用本机')
   }
   const result=JoinPeople.extend(JoinPeople.combine(boxes,heads,tiles,top),boxes,strips,stripY)
   const joined=(signals||fine!=null)&&density===null?result:CrowdMap.apply(result,density,heads)
   const baseline=Lens13.finish(joined,boxes,heads)
   const result15=typeof Precision15!=='undefined'?Precision15.apply(baseline,fine,false,heads,focus16):baseline
   return {...(signals?{scene:{...scene,raw:boxes.concat(scene.objects)},roads:scene.extra}:{}),...result15,computeMs}
  }catch(e){
   if(e instanceof TypeError||e.name==='AbortError'||e.name==='SyntaxError')throw Error('连接失败，请重试或改用本机')
   throw e
  }finally{clearTimeout(timer);if(active===ctl)active=null}
 }
 return {get online(){return online},toggle,cancel,run}
})()
