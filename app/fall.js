'use strict'
const soloFall=!!window.FALL_ONLY
const useServer=()=>!soloFall&&typeof StreetVision!=='undefined'&&StreetVision.server
const modeName=()=>useServer()?'服务器识别':'本机识别'
let fallMode=false,fallReady=false,fallRunning=false,fallCancel=false,fallStream=null
const newFall=()=>({cam:0,limit:D.prefs[0].down,spacing:6,imgs:[],cases:[],current:0,error:'',kind:''})
let fall=newFall()
function stopPhotos(){
 fallCancel=true
 if(fallStream&&useServer())StreetVision.cancel()
 if(fallStream){fallStream.getTracks().forEach(tr=>tr.stop());fallStream=null}
}
window.addEventListener('pagehide',stopPhotos)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&fallStream)stopPhotos()})
function clearFall(){stopPhotos();fall=newFall();fallMode=false}
const fallFmt=value=>String(Math.floor(value*1000)/1000)
const fpImage=async cv=>{
 const mini=document.createElement('canvas');mini.width=mini.height=96
 const ctx=mini.getContext('2d');ctx.drawImage(cv,0,0,96,96)
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',ctx.getImageData(0,0,96,96).data)),v=>v.toString(16).padStart(2,'0')).join('')
}
async function readyFall(){
 if(useServer())return
 await Detector.init(false)
 if(!window.WORDS.平躺||!webData.sizes.VIS)throw Error('姿势模型未就绪，请重新加载')
 fallReady=true
}
// A close view refines only the normal-action caption, never a warning.
async function focusAction(cv,f,remote){
 if(f.pose.down)return
 const area=b=>(b.b-b.t)*(b.r-b.l)
 const [b,next]=people(f).sort((a,b)=>area(b)-area(a))
 if(!b||area(b)<.06||next&&area(next)>.32*area(b))return
 const r=(b.r-b.l)*f.w/((b.b-b.t)*f.h)
 if((f.via&&r<.44)||r>1.35||!['蹲下拍照','蹲下','坐下','系鞋带','未见倒地','站立行走'].includes(f.pose.label))return
 const x=(b.l+b.r)/2,y=(b.t+b.b)/2,d=.61*Math.max((b.r-b.l)*f.w,(b.b-b.t)*f.h)
 const crop=[Math.max(0,x-d/f.w),Math.max(0,y-d/f.h),Math.min(1,x+d/f.w),Math.min(1,y+d/f.h)]
 if(remote&&!remote.part)return
 const part=Detector.meaning(remote?remote.part:await Detector.embed(cv,crop)),m=f.m
 const combo=k=>.4*m[k]+.6*part[k]
 const groups=[['蹲下拍照',combo('蹲拍')],['系鞋带',combo('系鞋带')],['蹲下',combo('蹲姿')],['坐下',Math.max(combo('坐姿'),combo('坐下'))],['站立行走',combo('站立')]]
 groups.sort((a,b)=>b[1]-a[1])
 let [label,score]=groups[0]
 if(r>.55&&label==='坐下'&&combo('蹲姿')>score-.7)label='蹲下'
 if(score>23.5)f.pose={down:false,label,box:b}
}
async function inspectStill(file){
 const start=performance.now()
 const cv=await photoPixels(file)
 try{
  const remote=useServer()?await StreetVision.inspect(cv):null
  const boxes=remote?remote.boxes:await Detector.run(cv,false),vec=remote?remote.vec:await Detector.embed(cv)
  if(!vec.length)throw Error('姿势模型没有返回结果')
  const f={w:cv.width,h:cv.height,boxes,m:Detector.meaning(vec),vec,fingerprint:await fpImage(cv)}
  f.pose=FallRules.classify(f)
  await focusAction(cv,f,remote)
  if(remote)f.computeMs=remote.computeMs
  f.src=cv.toDataURL('image/jpeg',.91)
  f.ms=Math.round(performance.now()-start)
  return f
 }finally{cv.width=cv.height=1}
}
window.FallVision=Object.freeze({
 async inspect(file){
  if(fallRunning||runTask)throw Error('正在处理')
  return waitFor(modeName(),async()=>{await readyFall();const {pose,ms,w,h}=await inspectStill(file);return {...pose,ms,w,h}})
 }
})
function fallIntro(){
 dialog('倒地核查',`<h3>仅处理静态图片</h3><p>拍照请取得本人同意，不使用真实监控图。${useServer()?'将照片缩小，去掉原文件名和定位信息后发至本站。服务器在内存中识别，不保存照片。切到本机识别后图片不上传。':'图片只在本机分析，使用前可先预载模型。'}单张只能提示姿势，不能判断受伤。</p><p>定时拍照会请求相机权限，约每 3 秒取一张静态图。拍照输入按浏览器收到图片的时间计算。两图间隔超过 6.5 秒、机位或姿势改变时重新计时。</p><p>连续图按文件名数字排序，使用你填写的等间隔与起始时间。只适合固定机位的连续抓拍。计时是图片时间差，并非实测响应速度。</p><p>超过设定时间才进入人工复核。遮挡、俯视、休息或多人同框可能导致漏报或误报。通知仅供模拟。</p>${btn('知道了','close','primary')}`)
}
function fallSettings(multi=false){
 dialog(multi?'连续图':'核查设置',`<div class="fallInputs">${select('拍摄点位','fCam',cams,fall.cam)}${field('持续秒数','fLimit',fall.limit,'number','min="1" max="120" step="1"')}</div>
 ${multi?`<div class="fallInputs">${field('间隔秒数','fGap',fall.spacing,'number','min="0.1" max="6.5" step="0.1"') }${field('首图时间 · 北京','fStart',new Date(Date.now()+288e5).toISOString().slice(0,19),'datetime-local','step="1"')}</div><small>同机位等间隔，按文件名数字排序，最多 30 张。请填写真实拍摄时间。</small>`:''}
 ${btn(multi?'选择图片':'保存设置','fallApply:'+(multi?'multi':'local'),'primary')}`)
 $('#fCam').onchange=()=>{$('#fLimit').value=D.prefs[+$('#fCam').value].down}
}
function fallUI(){
 if(soloFall)shell.innerHTML=`<header class="mast">${artwork()}<div class="mastbody">${brand()}<span class="mastRight"><span class="demoChip">离线核查</span>${window.SaigTheme?.button('mastBtn')??''}</span></div></header><div class="page"><main><div class="pagebar"><h1>第 03 题　倒地提示</h1>${btn('识别说明','fallHelp')}</div><section id="view"></section></main></div>`
 const xs=fall.imgs,f=xs[fall.current],ev=fall.cases.map(id=>soloFall?D.events.find(e=>e.id===id):Casebook.lookup(id)).filter(Boolean),mode=fall.kind
 const c=f?FallRules.chain(xs.slice(0,fall.current+1)):null,b=f?.pose.box
 const messages=ev.map(e=>`<div class="fallWarn ${e.state?'resolved':''}" role="alert"><div><b>${e.msg} · ${statuses[e.state]}</b><small>${esc(cams[e.cam])}　${day(e.t)} ${clock(e.t)}　${mode}</small></div>${btn('人工复核','fallReview:'+e.id,'primary')}${soloFall?'':btn('值班中心','choose:'+e.id)}</div>`).join('')
 const controls=`<div class="fallKeys">${btn(ic('camera',19)+(mode==='现场拍照'&&xs.length?' 继续拍':' 拍一张'),'fallPick:camera','primary')}${btn('换张图','fallPick:single')}${btn('连续图','fallMulti')}</div>`
 const pose=f?`<div class="fallImage"><div><img src="${f.src}" alt="核查图片">${b?`<i style="left:${b.l*100}%;top:${b.t*100}%;width:${(b.r-b.l)*100}%;height:${(b.b-b.t)*100}%"></i>`:''}</div></div>`:`<div class="fallBlank">${ic('camera',42)}<b>拍照或选择新图片</b><span>仅限授权照片 · 禁用监控图</span></div>`
 const status=f?`<div class="fallRead ${f.pose.down?'down':''}" role="status"><div><small>画面判断</small><b id="fPose">${f.pose.label}</b></div><div><small>连续时长</small><b id="fSeconds">${fallFmt(c.seconds)} 秒</b></div><div><small>${f.computeMs!=null?'识别总用时':'本机处理'}</small><b>${f.ms} 毫秒</b></div></div>
 <div class="fallStamp">${esc(cams[f.cam])}　${day(f.t)} ${clock(f.t)}　${mode}</div>
 <p class="fallWhy">${f.pose.down?FallRules.triggered(c,f.fallLimit)?'超过 '+f.fallLimit+' 秒，需人工核对。':(c.why==='等待续拍'?'':c.why+'。')+(mode==='单张换图'?'单张无法计时，请选连续图。':'须有后续图片，超过 '+fall.limit+' 秒才提示。'):'本张不计入持续倒地时间。'}</p>`:`<div class="fallNote"><b>超过 ${fall.limit} 秒提醒</b><span>单张只看姿势，连续图可复核。</span>${soloFall||useServer()?'':'<span>首次下载约 108 兆，建议用无线网。</span>'}</div>`
 const canTimed=!!(navigator.mediaDevices?.getUserMedia&&window.ImageCapture&&ImageCapture.prototype.takePhoto)
 $('#view').innerHTML=`<article class="card fallCard">
 <div class="fallHead"><span class="${useServer()||fallReady?'isReady':''}">${useServer()?'服务器识别':fallReady?'本机已就绪':'模型待加载'}</span>${btn(ic('pin',15)+esc(cams[fall.cam])+' · '+fall.limit+' 秒','fallSettings','flat tiny')}</div>
 ${messages}<div class="fallWork"><div>${pose}</div><div class="fallPanel">${status}
 ${soloFall?'':'<div class="fastChoice"><span>'+(useServer()?'缩小图发至本站，识别后不留图':'照片仅在本机处理')+'</span>'+btn(useServer()?'改用本机':'改用服务器','fallSwitch','flat tiny')+'</div>'}
 <div class="fail" id="fallError" role="alert">${esc(fall.error)}</div>${controls}
 <div class="fallMore">${useServer()||fallReady?'':btn('预载模型','fallWarm') }${canTimed?btn('定时拍照','fallTimed'):''}${xs.length?btn('新一组','fallReset'):''}${btn('识别说明','fallHelp','flat')}</div>
 <small>${useServer()?'只限授权照片　·　人工复核　·　不报警':'仅本机识别　·　人工复核　·　不对外发送'}</small></div></div>
 ${xs.length>1?`<div class="fallStrip">${xs.map((g,i)=>btn(`<img alt="第 ${i+1} 张" src="${g.src}"><b>${clock(g.t)}</b><small>${g.pose.label}</small>`,'fallAt:'+i,i===fall.current?'active':'')).join('')}</div>`:''}
 <input type="file" hidden id="fallCamera" accept="image/*" capture="environment"><input type="file" hidden id="fallLocal" accept="image/*"><input type="file" hidden id="fallFiles" accept="image/jpeg,image/png,image/webp" multiple>
 </article>`
 for(const [key,kind] of [['#fallCamera','现场拍照'],['#fallLocal','单张换图'],['#fallFiles','连续图']]){
  $(key).onchange=e=>{const files=[...e.target.files];e.target.value='';if(files.length)runFall(files,kind)}
 }
 const strip=$('.fallStrip')
 if(strip)strip.scrollLeft=Math.max(0,strip.querySelector('.active').offsetLeft-strip.offsetLeft-strip.clientWidth/2+42)
}
async function saveFall(frames,ids,mark){
 const f=frames.at(-1),c=FallRules.chain(frames)
 if(!FallRules.triggered(c,f.fallLimit))return false
 if(ids.some(id=>D.events.find(e=>e.id===id)?.refs[0]===c.refs[0]))return true
 const prev=[D.next,D.frames.length,D.events.length]
 try{
  const refs=new Set(c.refs)
  D.frames.push(...frames.filter(g=>refs.has(g.id)&&!byId(g.id)))
  record(3,f,'疑似倒地持续 '+fallFmt(c.seconds)+' 秒',c.refs,c.refs[0])
  const e=D.events[0]
  e.timing=mark;e.pointName=cams[f.cam]
  await persist();if(!soloFall)Casebook.show(f);ids.unshift(e.id)
  return true
 }catch(err){D.next=prev[0];D.frames.length=prev[1];D.events.splice(0,D.events.length-prev[2]);throw err}
}
async function runFall(files,mode){
 if(runTask||fallRunning)return
 const received=Date.now(),timed=mode==='定时拍照',series=mode==='连续图'
 const again=mode==='现场拍照'&&mode===fall.kind&&fall.imgs.length>0
 fallRunning=true;fallCancel=false;fall.error=''
 try{
  await waitFor(useServer()?'服务器识别':'准备本机模型',async()=>{
   if(!liveUnit(3))throw Error('本功能正在维护')
   if(series&&files.length<2)throw Error('连续图至少需要两张')
   if(files.length>30||again&&fall.imgs.length>=30)throw Error('每组最多 30 张，请另开一组')
   await readyFall()
   if(mode==='加载')return
   const xs=again?fall.imgs.slice():[],ids=again?fall.cases.slice():[],batch=xs[0]?.batch||uid()
   const {cam,limit,spacing,start}=fall
   const add=async(file,t)=>{
    const result=await inspectStill(file)
    if(timed&&fallCancel)return
    if(xs.some(x=>x.fingerprint===result.fingerprint))throw Error('发现重复图，已停止本组计时。')
    const previous=xs.at(-1)
    if(previous&&Math.abs(previous.w*result.h/(previous.h*result.w)-1)>.03)throw Error('图片比例改变，请重开一组。')
    xs.push({...result,id:uid(),cam,dt:previous?(t-previous.t)/1000:0,source:3,batch,t,fallLimit:limit,title:mode})
   }
   if(timed){
    $('#job').textContent='允许拍照后开始'
    fallStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
    const cap=new ImageCapture(fallStream.getVideoTracks()[0])
    const stop=document.createElement('button');stop.textContent='停止拍照';stop.id='fallStop';stop.onclick=stopPhotos;busy.append(stop)
    const base=performance.now()
    for(let i=0;i<Math.ceil(limit/3)+3&&!fallCancel;i++){
     while(performance.now()-base<i*3000&&!fallCancel)await new Promise(r=>setTimeout(r,80))
     if(fallCancel)break
     $('#job').textContent='正在拍第 '+(i+1)+' 张'
     const at=Date.now(),file=await cap.takePhoto()
     if(fallCancel)break
     await add(file,at)
     if(fallCancel)break
     const f=xs.at(-1),dur=FallRules.chain(xs).seconds
     progress(f.pose.label+' · '+fallFmt(dur)+' 秒',Math.min(limit,dur),limit)
     $('#phase').textContent='已拍 '+xs.length+' 张 · 拍照间隔约 3 秒'
     if(fallCancel||FallRules.triggered(FallRules.chain(xs),limit))break
    }
    stopPhotos()
    if(!xs.length)return
   }else{
    files.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN',{numeric:true}))
    for(const [i,file] of files.entries()){
     progress(modeName(),i+1,files.length)
     await new Promise(r=>requestAnimationFrame(r))
     await add(file,series?start+Math.round(i*spacing*1000):received)
    }
   }
   fall.imgs=xs;fall.kind=mode;fall.cases=ids;fall.current=xs.length-1
   for(let j=again?xs.length:1;j<=xs.length;j++)await saveFall(xs.slice(0,j),ids,mode)
   if(ids.length)fall.current=xs.findIndex(g=>g.id===D.events.find(e=>e.id===ids[0]).fid)
  })
 }catch(e){
  fall.error=timed&&fallCancel?'拍照已停止':({NotAllowedError:'未允许拍照，请用相册换图。',NotFoundError:'未找到相机，请用相册换图。',NotSupportedError:'此相机不支持定时拍照，请使用连续图。',NotReadableError:'无法使用相机，请检查相机占用。'})[e.name]||e.message||'识别失败，请重试'
  if(again){fall.kind='';fall.imgs=[];fall.cases=[];fall.current=0}
 }finally{
  if(timed)stopPhotos()
  $('#fallStop')?.remove();fallRunning=false
  if(fallMode&&tab===3)fallUI()
 }
}
Object.assign(handlers,{
 fallSwitch:()=>{
  if(soloFall||fallRunning||runTask)return
  const {cam,limit,spacing}=fall
  StreetVision.change(!useServer())
  fall={...newFall(),cam,limit,spacing}
  render()
 },
 fallDesk:async()=>{
  pop.close()
  if(!signedIn){
   if(person)await openAccount()
   else{D=fresh();activeName='体验席';locker=null;localMode=false}
   resetUI();signedIn=true;adoptDefaults();clearFall()
  }
  if(!liveUnit(3))return navigate(3)
  fallMode=true;tab=3;focusId=null;reportContext=null;drawMode='';render();scrollTo(0,0)
 },
 fallSettings:()=>fallSettings(),fallMulti:()=>fallSettings(true),
 fallApply:kind=>{
  const cam=+$('#fCam').value,limit=+$('#fLimit').value
  if(!Number.isInteger(limit)||limit<1||limit>120)throw Error('持续秒数填 1 到 120 的整数')
  const multi=kind==='multi',spacing=multi?Number($('#fGap').value):fall.spacing,start=multi?Date.parse($('#fStart').value+'+08:00'):0
  if(multi&&(!(spacing>=.1&&spacing<=6.5)||!Number.isFinite(start)))throw Error('请检查首图时间和间隔')
  if(cam!==fall.cam||limit!==fall.limit)fall=newFall()
  Object.assign(fall,{cam,limit,spacing,start})
  pop.close();fallUI();if(multi)$('#fallFiles').click()
 },
 fallReset:()=>{const {cam,limit,spacing}=fall;fall={...newFall(),cam,limit,spacing};fallUI()},
 fallAt:i=>{fall.current=Number(i);fallUI()},
 fallPick:key=>$(key==='camera'?'#fallCamera':'#fallLocal').click(),
 fallReview:id=>noticeWindow(id),fallWarm:()=>runFall([],'加载'),
 fallHelp:fallIntro,
 fallTimed:()=>dialog('定时拍照',`<p>${esc(cams[fall.cam])}　·　超过 ${fall.limit} 秒提醒</p><p>固定手机，后置相机每隔约 3 秒拍一张，最多 ${Math.ceil(fall.limit/3)+3} 张。请获得拍摄同意，不使用监控图。${useServer()?'每张缩小后发到本站识别，不保存照片。':'只在本机分析静态照片。'}</p>${btn('开始拍照','fallStart','primary')}`),
 fallStart:()=>{pop.close();return runFall([],'定时拍照')}
})
