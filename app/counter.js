'use strict';
let deskShots=[],deskIndex=0,deskMode='boxes',deskCrop=false,deskCam=-1,deskRegion=[0,0,1,1],deskArea=0,deskLimits=[.15,.35,.7],deskGate=50,deskError='',deskTicket=0,deskBusy=false,deskCancel=false
let gateDir=0,deskPrevious=null,deskStatus=''
function captureGroup(){
 return deskShots.length?{shots:deskShots,area:deskArea,limits:deskLimits,region:deskRegion,gate:deskGate,dir:gateDir,cam:deskCam}:null
}
function switchGroup(){
 if(!deskPrevious||deskBusy)return
 const group=deskPrevious
 deskPrevious=captureGroup();deskShots=group.shots;deskIndex=deskShots.length-1
 deskArea=group.area;deskLimits=group.limits;deskRegion=group.region;deskGate=group.gate;gateDir=group.dir;deskCam=group.cam
 deskMode='boxes';deskCrop=false;deskError='';deskStatus='已切换组别';showCounter()
}
function openPhotoInput(id,again,kind){
 if(deskBusy||runTask)return
 // Each native capture owns its file input. Some mobile browsers reuse image.jpg
 // and signal only input, others send both input and change.
 const original=$(id),picker=original.cloneNode(false)
 picker.value='';original.replaceWith(picker)
 let done=false
 picker.oninput=picker.onchange=()=>{
   if(done||!picker.isConnected||!picker.files?.length)return
   done=true;picker.oninput=picker.onchange=null
   takeFiles(picker,again,kind).catch(e=>failCount(e.message))
 }
 picker.click()
}
let autoLoading=null,autoReady=false,autoFailed=false
function prepStatus(){
 const node=$('#warmState')
 if(!node||countOnline())return
 node.textContent=autoReady?(typeof Precision15!=='undefined'&&Precision15.ready?'增强已就绪':'基础已就绪'):autoFailed?'加载失败':'模型准备中…'
 const retry=$('#tryAgain01')
 if(retry)retry.hidden=!autoFailed
}
function prepareCount(force=false){
 if(autoReady||!force&&countOnline())return Promise.resolve()
 if(autoLoading)return autoLoading
 autoFailed=false;prepStatus()
 autoLoading=(async()=>{
   await CrowdMap.init()
   // Initialize inference kernels before the first real photo. No camera or network input.
   const probe=document.createElement('canvas')
   probe.width=probe.height=128
   const ctx=probe.getContext('2d');ctx.fillStyle='#888';ctx.fillRect(0,0,128,128)
   await Detector.scan(probe)
   await HeadNet.scan(probe)
   await CrowdMap.scan(probe)
   if(typeof Precision15!=='undefined')await Precision15.init(probe)
   autoReady=true
 })().catch(e=>{autoFailed=true;throw e}).finally(()=>{autoLoading=null;prepStatus()})
 return autoLoading
}
const levelAction=['正常观察','留意客流','重点关注','立即核查']
function densityRange(lev){
 return lev===0?'低于 '+deskLimits[0]:lev===3?'达到 '+deskLimits[2]+' 及以上':deskLimits[lev-1]+' 至低于 '+deskLimits[lev]
}
function densityInfo(n,lev){
 const details=lev===null?'<p>先填实际面积，再看客流等级。</p>':`<div class="scopeBar">${n} 人 ÷ ${deskArea} ㎡ = ${(n/deskArea).toFixed(3)} 人/㎡</div><p>当前为${Logic.levels[lev]}，${levelAction[lev]}。这是所选区域的平均密度，与识别准确率无关。</p>`
 return details+'<div class="bands01">'+levelAction.map((s,i)=>`<div style="border-left-color:${Logic.palette[i]}" class="${i===lev?'current':''}"><b>${Logic.levels[i]} · ${s}</b><span>${densityRange(i)} 人/㎡</span></div>`).join('')+'</div><small>按实际面积和本次分界计算。默认值仅供演练，须人工核查，不会自动报警。</small>'+btn('调整分界','zoneOptions','primary')
}
const countOnline=()=>!offlineCount&&typeof CounterHost!=='undefined'&&CounterHost.online
const countMode=()=>countOnline()?'服务器识别':'本机识别'
const gateNames=['从左到右','从右到左','从上到下','从下到上']
const gateSpec=()=>({vertical:gateDir<2,reverse:!!(gateDir%2),percent:deskGate})
const freshZone=()=>[0,0,1,1]
const deskCurrent=()=>deskShots[deskIndex]
const activePeople=f=>f.boxes.filter(b=>Logic.inside(b,deskRegion))
const countNow=f=>activePeople(f).length
const chosenArea=()=>deskRegion.some((x,i)=>x!==freshZone()[i])
const frameGap=()=>new Promise(r=>requestAnimationFrame(r))
function clearCounter(){
 deskPrevious=null;deskStatus=''
 deskShots=[];deskIndex=0;deskMode='boxes';deskCam=-1;deskCrop=false;deskRegion=freshZone();deskArea=0;deskLimits=[.15,.35,.7];deskGate=50;deskError='';gateDir=0;deskTicket++
}
function restoreCounter(f){
 deskPrevious=null;deskStatus=''
 const meta=f.measure
 deskShots=[{...f,posted:D.events.find(e=>e.fid===f.id&&e.n===1)?.id||0}];deskIndex=0
 deskMode='boxes';deskCrop=false;deskCam=f.cam;deskRegion=[...meta.roi];deskLimits=[...meta.limits];deskArea=meta.area;deskGate=meta.gate;gateDir=meta.dir||0;deskError=''
}
function seriesSummary(){
 return Series01.analyze(deskShots.slice(0,deskIndex+1),deskRegion,gateSpec())
}
function crowdReadout(f){
 const density=f.joint?.density
 if(!density)return ''
 const n=Review01.original(f),approx=Math.round(CrowdMap.inZone(density.map,deskRegion))
 const diff=Math.abs(n-approx)
 const message=diff>Math.max(2,n*.25)?'差异较大，请核对':'查看依据'
 return `<button class="crowdNote" data-act="jointInfo"><span>密度估算　<b>约 ${approx} 人</b></span><small>${message}　›</small></button>`
}
function countBreakdown(f){
 const points=Review01.base(f).filter(b=>Logic.inside(b,deskRegion)),heads=points.filter(x=>x.source==='head').length
 const dual=points.filter(x=>x.source==='both').length
 return `<div class="countSources"><div>人体检出<b>${points.filter(x=>x.source!=='head'&&!Review01.reviewed(x)).length}</b></div><div>头部补计<b>${heads}</b></div><div>其中重合<b>${dual}</b></div></div>`
}
function reportSteps(s){
 const rows=s.counts.map((v,i)=>{
  const entered=s.steps[i].filter(x=>x.inward).length,level=Series01.level(v,deskArea,deskLimits)
  return `<tr><td>${btn(clock(deskShots[i].t),'step01:'+i,'flat tiny')}</td><td>${v}</td><td>${i?entered:'—'}</td><td>${i?s.steps[i].length-entered:'—'}</td><td>${level==null?'—':Logic.levels[level]}</td></tr>`
 }).join('')
 const future=s.trend?.next.map((n,i)=>`<div><small>+${i+1} 分</small><b>${n} 人</b></div>`).join('')
 return `<table class="seriesTable"><thead><tr><th>拍摄时间</th><th>人数</th><th>进</th><th>出</th><th>提示</th></tr></thead><tbody>${rows}</tbody></table><small>进入方向　${gateNames[gateDir]}　·　按相邻图估算</small>${future?'<h3>未来十分钟</h3><div class="minutes01">'+future+'</div>':''}${s.mae!=null?'<small>用前面几张预测下一张，'+s.errors.length+' 次平均相差 '+s.mae.toFixed(1)+' 人。仅反映本组下一张的表现。</small>':''}`
}
function showCounter(){
 const root=$('#view');if(!root)return
 const f=deskCurrent(),seq=f&&seriesSummary(),n=f?countNow(f):0,lev=deskArea?Series01.level(n,deskArea,deskLimits):null
 const sourceHint=offlineCount?'':`<div class="fastChoice"><span>${countOnline()?'缩小图发至本站，识别后不留图':'仅在本机识别，照片不上传'}</span>${btn(countOnline()?'改用本机':'改用服务器','countSwitch','flat tiny')}</div>`
 const buttons=`<button type="button" class="viewfinder13" data-act="live13">${ic('camera',21)}<b>实时取景</b><span>自动放大 · 连续数人</span>${ic('arrow',16)}</button><div class="photoBtns">${btn(ic('camera',21)+(f?'继续拍':'拍照数人'),'snap:single','primary') }${btn(ic('grid',18)+'选照片','snap:local') }${btn('连续图','snap:series')}</div>`
 const inputs=`<input hidden type="file" accept="image/*" capture="environment" id="snapCamera"><input hidden type="file" accept="image/*" id="snapLocal"><input hidden type="file" accept="image/*" multiple id="snapBatch"><input type="file" hidden accept="image/*" capture="environment" id="extraCamera"><input type="file" hidden accept="image/*" id="extraLocal">`
 const modeName={boxes:'标人数',heat:'热力图',raw:'原图'}
 const result=f?`<article class="card stack measureView">
 <div class="resultSeq" aria-live="polite">
  <b id="resultState">${deskError?'上次结果':deskIndex===deskShots.length-1?'最新结果':'历史结果'}　${deskIndex+1} / ${deskShots.length}</b>
  ${deskIndex<deskShots.length-1?btn('回到最新','countFrame:'+(deskShots.length-1),'flat tiny'):`<span>${clock(f.t)}</span>`}
 </div>
 ${deskStatus?`<div class="shotNote">${esc(deskStatus)}</div>`:''}
 <div class="between"><div class="bigCount"><strong>${n}</strong>人 <small>${chosenArea()?'选区内':f.kind==='局部取景'?'放大局部':'整张照片'}</small></div><div class="countTime"><b>${f.automatic?'核对后计数':f.joint?'多模型计数':f.precise?'密集精查':'人数记录'}</b><small>${f.computeMs!=null?'含传输':'本机'} ${f.ms} 毫秒</small></div></div>
 <button type="button" class="quickLevel" data-act="${lev===null?'zoneOptions':'densityHelp'}" style="border-left-color:${lev===null?'#6492c6':Logic.palette[lev]}"><b>${lev===null?'设置面积':Logic.levels[lev]+'提示 · '+levelAction[lev]}</b><span>${lev===null?'查看密度预警':'查看依据'}　›</span></button>
 ${lev===null?'':`<div class="densityMath"><span>${n} 人 ÷ ${deskArea} ㎡ = <b>${(n/deskArea).toFixed(3)} 人/㎡</b></span>${btn('调整分界','zoneOptions','flat tiny')}</div>`}
 ${f.recovered13||f.missing13?`<div class="shotNote">连续图补回 ${f.recovered13||0} 人 · 短挡待核 ${f.missing13||0} 处</div>`:''}
 ${!offlineCount&&f.photoId?Hub.links01(f):''}
 ${Review01.panel(f)}
 <div class="shotStage ${deskCrop?'cropActive':''}"><canvas id="markedPhoto" aria-label="人数标注图"></canvas></div>
 ${f.joint?countBreakdown(f)+crowdReadout(f):''}<div class="between photoMeta"><small>${f.kind} · ${clock(f.t)}　${f.w} × ${f.h}</small><small>${deskIndex+1} / ${deskShots.length}</small></div>
 <div class="actions">${Object.entries(modeName).map(([k,label])=>btn(label,'photoMode:'+k,deskMode===k&&!deskCrop?'primary':'')).join('')}${btn(deskCrop?'取消框选':'框选区域','cropCount',deskCrop?'primary':'')}${chosenArea()?btn('看全图','resetCrop'):''}</div>
 ${deskCrop?'<div class="scopeBar">在图上拖出统计区域，按标记点所在位置计数。</div>':''}
 ${deskShots.length>1?'<div class="strip">'+deskShots.map((x,i)=>btn('<img alt="第 '+(i+1)+' 张" src="'+x.src+'">'+(i+1)+' · '+countNow(x)+' 人','countFrame:'+i,'thumb '+(deskIndex===i?'on':''))).join('')+'</div>':''}
 <div class="actions">${f.joint?btn('计数依据','jointInfo'):''}${btn('人工核对','verifyCount') }${btn('新组拍摄','snap:new')}${deskPrevious?btn('切换上组','prevGroup'):''}</div>
 <small>${n?'标记供人工核对，遮挡或远处小目标可能漏计。':'未检出人物，请核对画面或换个角度。'}${f.ref!=null?'　核对人数 '+f.ref+'，'+checkText(f.ref,Review01.original(f)):''}</small>
 </article>
 <div class="stack"><article class="card stack"><div class="between"><h2>密度预警</h2>${btn('区域设置','zoneOptions','flat tiny')}</div>
 ${lev===null?'<div class="scopeBar">未填实际面积，只显示人数。</div>':`<div class="densityTag" style="border-left:6px solid ${Logic.palette[lev]}"><b>${Logic.levels[lev]} · ${levelAction[lev]}</b>　${(n/deskArea).toFixed(3)} 人/㎡　·　${deskArea} ㎡</div><small>黄 / 橙 / 红分界　${deskLimits.join(' / ')} 人/㎡</small>`}
 <div class="between"><h2>出入口统计</h2>${deskIndex?btn('逐张查看','series01','flat tiny'):''}</div>
 ${deskIndex?`<div class="gateRead"><b>进 ${seq.enter} 人</b><b>出 ${seq.leave} 人</b><span>${gateNames[gateDir]}进入</span></div>`:'<small>选择连续图或同机位续拍。</small>'}
 <div class="between"><h2>十分钟趋势</h2>${btn('怎么算','trendHelp','flat tiny')}</div>
 ${seq.trend?`<p class="tenResult">按当前变化推算，十分钟后约 <b>${seq.trend.next.at(-1)} 人</b></p>`:`<small>${seq.reason}达到条件后显示趋势。</small>`}
 ${deskIndex>0?`<canvas class="chart" id="photoTrend"></canvas><small>实线为各张计数${seq.trend?'，虚线为趋势推算。':'。'}间隔过长会漏计进出。</small>`:''}
 </article>
 <article class="card stack"><h2>留存与复核</h2>
 <div class="actions">${offlineCount?'':f.posted?btn('查看复核','showPosted:'+f.posted,'primary'):btn('送复核','postCount','primary') }${btn('导出计数','exportCount')}${btn('清空照片','discardCount','flat')}</div>
 <small>${offlineCount?'照片仅在本页，关闭后清除。':f.posted?'已送值班中心。后续调整不会改动原提示。':f.photoId&&Hub.shared(f)?(locker?'本机已存':'本次暂存')+'。修正后请保存核对。':'照片只在本页暂存。送复核后，在本机值班中心和日报可查。'}</small></article></div>`:
 `<article class="card blankPhoto"><button type="button" class="scanShape" data-act="snap:single" aria-label="打开相机">${ic('camera',46)}</button><h2>拍照或实时数人</h2>
 <p>拍到的人需同意。请勿使用真实监控图。</p>
 ${sourceHint}
 ${buttons}
 <small>${countOnline()?'人体、头部、密度联合计数':offlineCount?'三模型已内置，可断网使用。':autoReady?'照片留在本机。':'首次加载约 70 兆，建议使用无线网络。'}</small>
 <div class="countGuide"><div><b>单张照片</b><span>人数、标记、热力图</span></div><div><b>填写面积</b><span>密度与四级预警</span></div><div><b>同机位多张</b><span>进出估算、十分钟趋势</span></div></div>
 ${countOnline()?'':'<span hidden id="tryAgain01">'+btn('重新加载','warmCount','flat tiny')+'</span>'}${btn('识别说明','trendHelp','flat tiny')}</article>`
 root.innerHTML=`<div id="countPanel" class="stack">${inputs}<div class="card countTop"><div class="between"><b>${ic('shield',18)}　${countMode()}</b>${countOnline()?'<small>联合计数</small>':'<small id="warmState" role="status">模型准备中…</small>'}</div>
 ${f?sourceHint+buttons:''}</div><div id="photoError" role="alert" class="fail">${esc(deskError)}</div><div class="measureGrid ${f?'':'measureEmpty'}">${result}</div></div>`
 if(!countOnline()){
   prepStatus()
   if(!autoReady&&!autoFailed)prepareCount().catch(()=>{})
 }
 $('#snapCamera').onchange=e=>takeFiles(e.target,!!deskShots.length,'拍摄')
 $('#snapLocal').onchange=e=>takeFiles(e.target,false,'相册')
 $('#snapBatch').onchange=e=>takeFiles(e.target,false,'连续图')
 if(f){
   paintMark().catch(error)
   if($('#photoTrend'))Paint.chart($('#photoTrend'),seq,1)
   $('.measureView .thumb.on')?.scrollIntoView({block:'nearest',inline:'nearest'})
 }
}
function checkText(ref,n){
 const r=Logic.compare(ref,n)
 return (r.error==null?'相差 '+r.diff+' 人':'误差 '+r.error.toFixed(1)+'%')+(r.ok?'，在 10% 以内':'，请复查')
}
// The photo and live finder use the same normalized positions, colors and numbering.
function drawCountBoxes(ctx,selected,w,h,scale,live=false){
  selected.forEach((b,i)=>{
    if(Review01.reviewed(b)){
     ctx.beginPath();ctx.arc(b.x*w,b.y*h,11*scale,0,2*Math.PI);ctx.fillStyle='#722ec9';ctx.fill()
     ctx.strokeStyle='white';ctx.lineWidth=1.5*scale;ctx.stroke()
     ctx.fillStyle='white';ctx.font='bold '+Math.round(12*scale)+'px Arial'
     ctx.fillText(String(i+1),b.x*w-6*scale,b.y*h+4*scale);return
    }
    const x=b.l*w,y=b.t*h,bw=(b.r-b.l)*w,bh=(b.b-b.t)*h
    if(live){
     ctx.strokeStyle='#001a30a6';ctx.lineWidth=3.4*scale;ctx.strokeRect(x,y,bw,bh)
     ctx.beginPath();ctx.arc(b.x*w,b.y*h,4.2*scale,0,Math.PI*2)
     ctx.fillStyle=b.score<.4?'#ffb73a':'#0dd7ad';ctx.fill()
     ctx.strokeStyle='#fff';ctx.lineWidth=1.3*scale;ctx.stroke()
    }
    ctx.strokeStyle=b.source==='head'?'#ffb932':b.source==='both'?'#00f8c1':'#75ceff';ctx.lineWidth=2*scale;ctx.strokeRect(x,y,bw,bh)
    if(selected.length<=65){
     const fs=live?Math.round(scale*14):Math.max(12,Math.round(scale*17)),width=fs*(i>8?1.8:1.3),tx=Math.min(x,w-width),ty=Math.max(y-fs*1.35,0)
     ctx.fillStyle='#052e53eb';ctx.fillRect(tx,ty,width,1.35*fs)
     ctx.fillStyle='white';ctx.font='bold '+fs+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(i+1,tx+width/2,ty+fs*.68)
    }
  })
}
async function paintMark(){
 const canvas=$('#markedPhoto'),f=deskCurrent(),im=await decode(f.src)
 if(!canvas?.isConnected)return
 const renderPhoto=()=>{
  Paint.image(canvas,{im,boxes:f.boxes},deskRegion,deskMode==='boxes'?'points':deskMode,deskShots.length>1?gateSpec():null)
  if(deskMode!=='boxes')return
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,scale=Math.max(.75,Math.max(w,h)/850)
  const selected=activePeople(f)
  drawCountBoxes(ctx,selected,w,h,scale)
 }
 renderPhoto()
 if(!deskCrop)return
 canvas.scrollIntoView({block:'center'})
 let from=null,snapshot
 const xy=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.x)/r.width,(e.clientY-r.y)/r.height].map(t=>Math.max(0,Math.min(t,1)))}
 const g=canvas.getContext('2d')
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);from=xy(e);snapshot=g.getImageData(0,0,canvas.width,canvas.height)}
 canvas.onpointermove=e=>{if(!from)return;const to=xy(e);g.putImageData(snapshot,0,0);g.strokeStyle='#ffdc40';g.lineWidth=4;g.strokeRect(from[0]*canvas.width,from[1]*canvas.height,(to[0]-from[0])*canvas.width,(to[1]-from[1])*canvas.height)}
 canvas.onpointercancel=()=>{from=null;renderPhoto()}
 canvas.onpointerup=e=>{
  if(!from)return
  const [x,y]=from,[r,b]=xy(e);from=null
  if(Math.abs(x-r)<.025||Math.abs(y-b)<.025){renderPhoto();return toast('请拖出更大的范围')}
  deskRegion=[Math.min(x,r),Math.min(y,b),Math.max(x,r),Math.max(y,b)]
  regionReset()
 }
}
function regionReset(){deskCrop=false;deskArea=0;deskMode='boxes';deskShots.forEach(x=>delete x.ref);showCounter()}
let batchInterval=60
async function takeFiles(input,again,kind){
 const files=Array.from(input.files||[])
 if(!files.length)return
 // Do not clear a native file handle until its bytes have been read.
 if(kind==='补拍')return Retake01.run(files.at(-1))
 if(kind==='拍摄'&&files.length>1)files.splice(0,files.length-1)
 if(kind==='连续图'){
  if(files.length<2||files.length>12)return failCount('请选择同一机位的 2 至 12 张照片。')
  const sorted=files.sort((a,b)=>a.name.localeCompare(b.name,'zh',{numeric:true}))
  dialog('核对连续图',`<p>按文件名顺序，从早到晚。第一张在左侧，时间按末张为当前时刻倒推。</p><div class="strip" id="orderPics"></div>
  ${field('每张间隔（秒）','batchDt',batchInterval,'number','min="0.1" step="0.1" max="600"')}<label><input type="checkbox" id="batchConfirm"> 已确认同机位、相同角度、等间隔</label>
  ${btn('开始计数','batchStart','primary')}`)
  const links=files.map(f=>URL.createObjectURL(f))
  $('#orderPics').innerHTML=links.map((url,i)=>'<div class="thumb"><img alt="预览" src="'+url+'">'+(i+1)+'</div>').join('')
  pop.addEventListener('close',()=>{links.forEach(x=>URL.revokeObjectURL(x));delete handlers.batchStart},{once:true})
  handlers.batchStart=()=>{
   const dt=+$('#batchDt').value
   if(!$('#batchConfirm').checked||!Number.isFinite(dt)||dt<.1||dt>600)throw Error('请核对同机位和拍摄间隔')
   batchInterval=dt;pop.close();return readPhotos(sorted,false,kind,dt)
  }
 }else return readPhotos(files.slice(0,1),again,kind,0)
}
function failCount(text){
 deskError=deskShots.length?'这张未更新，下面是上次结果。'+text:text
 const flag=$('#resultState')
 if(flag)flag.textContent='上次结果　'+(deskIndex+1)+' / '+deskShots.length
 if($('#photoError')){$('#photoError').textContent=deskError;$('#photoError').scrollIntoView({block:'center'})}else toast(text)
}
async function photoPixels(file){
 if(file.size>36*1024*1024||!file.size)throw Error('照片太大或为空，请选 36 兆以内的照片。')
 const bytes=new Uint8Array(await file.slice(0,32).arrayBuffer())
 const marker=String.fromCharCode(...bytes)
 const ok=bytes[0]===255&&bytes[1]===216&&bytes[2]===255||marker.startsWith('\x89PNG\r\n\x1a\n')||marker.startsWith('RIFF')&&marker.slice(8,12)==='WEBP'||/ftyp(?:heic|heix|mif1|avif)/.test(marker)
 if(!ok)throw Error('请选择静态照片，建议使用普通相机照片或截图。')
 const url=URL.createObjectURL(file)
 try{
  const im=await decode(url).catch(()=>{throw Error('浏览器无法读取此格式，请先转成普通照片或截图。')})
  const w=im.naturalWidth,h=im.naturalHeight
  if(Math.min(w,h)<32||w*h>70000000)throw Error('照片尺寸不合适，请选择清晰的普通照片。')
  const scale=Math.min(1,2304/Math.max(w,h)),cv=document.createElement('canvas')
  cv.width=Math.round(w*scale);cv.height=Math.round(h*scale)
  const ctx=cv.getContext('2d');ctx.imageSmoothingQuality='high';ctx.fillStyle='white';ctx.fillRect(0,0,cv.width,cv.height)
  ctx.drawImage(im,0,0,cv.width,cv.height);im.src=''
  return cv
 }finally{URL.revokeObjectURL(url)}
}
async function countingTask(fn){
 if(runTask||deskBusy)return
 deskBusy=true;deskError='';deskCancel=false
 try{
  await waitFor(countOnline()?'服务器识别':'准备本机识别',async()=>{
   busy.insertAdjacentHTML('beforeend','<button type="button" id="stopCount">取消</button>')
   $('#stopCount').onclick=()=>{deskCancel=true;if(countOnline())CounterHost.cancel();$('#stopCount').textContent='正在取消'}
   await fn()
  })
 }catch(e){failCount(deskCancel?'操作已取消，原结果保留。':/[一-龥]/.test(e.message)?e.message:'无法完成本机识别，请检查网络、关闭多余页面后重试。')}
 finally{$('#stopCount')?.remove();deskBusy=false}
}
function canCount(){if(deskCancel)throw Error('操作已取消')}
async function readPhotos(files,again,kind,dt){
 const end=Date.now()
 const ticket=deskTicket
 await countingTask(async()=>{
  let notice='',append=again&&deskShots.length>0
  if(append&&deskShots.length>=12){append=false;notice='上组已满，已另开一组。'}
  if(append&&end-deskShots.at(-1).t>600000){append=false;notice='间隔超过十分钟，已另开一组。'}
  const track13=Lens13.track()
  let rows=append?[...deskShots]:[]
  for(const [i,file] of files.entries()){
   if(i===0&&!countOnline())await prepareCount()
   const t0=performance.now(),cv=await photoPixels(file)
   canCount()
   const first=rows[0]
   if(first&&Math.abs(cv.width*first.h/(cv.height*first.w)-1)>.025){
    if(!append){cv.width=cv.height=1;throw Error('连续图画幅不同，请选择同一方向的照片。')}
    rows=[];append=false;notice='画幅已变，已另开一组。'
   }
   progress('正在数人',i+1,files.length);await frameGap();canCount()
   try{
    const joint=countOnline()?await CounterHost.run(cv):await JoinPeople.scan(cv)
    canCount()
    const src=cv.toDataURL('image/jpeg',.92),t=end-Math.round(dt*1000*(files.length-1-i))
    const sig=Lens13.signature(cv),continuity=dt>0?track13(joint,sig,t):null
    if(continuity?.jump)notice='画面变化大，已重置位置匹配，请核对机位。'
    rows.push({src,advice13:Lens13.advice(sig),recovered13:continuity?.recovered,missing13:continuity?.pending.length,boxes:joint.boxes,w:cv.width,h:cv.height,t,ms:Math.round(performance.now()-t0),kind,precise:joint.dense,
      computeMs:joint.computeMs,joint:{density:joint.density,body:joint.body,matched:joint.matched,extra:joint.extra,passes:joint.passes,prompts16:joint.prompts16,uncertain:!!joint.uncertain}})
   }finally{cv.width=cv.height=1}
  }
  canCount()
  if(ticket!==deskTicket)return
  if(!append){
   const limits=deskLimits,previous=kind==='拍摄'?captureGroup():null
   clearCounter();deskLimits=limits;deskPrevious=previous
  }
  if(append&&rows.length>=2&&rows.at(-1).src===rows.at(-2).src)notice='与上一张画面相同，已重新识别。'
  deskStatus=notice
  deskShots=rows;deskIndex=rows.length-1;deskCrop=false;deskMode='boxes';showCounter()
  $('.resultSeq')?.scrollIntoView({block:'nearest'})
  $('#countPanel').scrollIntoView({block:'start'})
 })
}
