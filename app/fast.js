'use strict'
// Only the web preview loads this transport. The standalone edition omits it.
const StreetVision=(()=>{
 const localChoice='street03-device-v1'
 function defaultMode(){
  if(location.hash==='#fall-local')return false
  try{return localStorage.getItem(localChoice)!=='1'}catch{return true}
 }
 let server=defaultMode(),active
 function change(value){
  server=value
  if(location.hash==='#fall-local'||location.hash==='#fall')history.replaceState(null,'',location.pathname+(server?'#fall':'#fall-local'))
  try{if(server)localStorage.removeItem(localChoice);else localStorage.setItem(localChoice,'1')}catch{}
 }
 function cancel(){active?.abort()}
 window.addEventListener('pagehide',cancel)
 async function photo(cv,maxSide=960,quality=.91){
  // Canvas re-encoding separates the pixels from the original name and metadata.
  const pic=document.createElement('canvas'),scale=Math.min(1,maxSide/Math.max(cv.width,cv.height))
  pic.width=Math.round(cv.width*scale);pic.height=Math.round(cv.height*scale)
  if(Math.min(pic.width,pic.height)<16)throw Error('请选普通比例的照片')
  const g=pic.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(cv,0,0,pic.width,pic.height)
  try{
   const type=Math.max(pic.width,pic.height)<=384?'image/png':'image/jpeg'
   const body=await new Promise(resolve=>pic.toBlob(resolve,type,quality))
   if(!body||body.size>1500*1024)throw Error('无法压缩，请换张图')
   return body
  }finally{pic.width=pic.height=1}
 }
 async function inspect(cv){
  if(!server)throw Error('已切换本机')
  const body=await photo(cv),ctl=new AbortController()
  const timer=setTimeout(()=>ctl.abort(),13000)
  active=ctl
  try{
   const result=await fetch('api/fall',{method:'POST',credentials:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':body.type,'X-Street':'still-v1'},body,signal:ctl.signal})
   if([400,413,422].includes(result.status))throw Error('图片不符合要求，请换一张')
   if([403,404].includes(result.status))throw Error('请从专属链接重新打开')
   if(!result.ok)throw Error('识别繁忙，请重试或改用本机')
   const row=await result.json()
   const vector=a=>Array.isArray(a)&&a.length===512&&a.every(n=>Number.isInteger(n)&&Math.abs(n)<=10000)
   if(!vector(row.vec)||row.part&&!vector(row.part)||!Array.isArray(row.boxes)||row.boxes.length>100||row.boxes.some(b=>b.cls!==0||!['x','y','l','t','r','b','score'].every(k=>Number.isFinite(b[k])&&b[k]>=0&&b[k]<=1)))throw Error('识别结果异常，请重试')
   return row
  }catch(err){
   if(err instanceof TypeError||err.name==='AbortError'||err.name==='SyntaxError')throw Error('连接失败，请重试或改用本机')
   throw err
  }finally{clearTimeout(timer);active=null}
 }
 return {get server(){return server},change,inspect,cancel,photo}
})()
