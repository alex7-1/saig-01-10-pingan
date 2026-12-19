'use strict'
// A local viewfinder. Only a single still can be in flight. Never record audio or video.
const Live13=(()=>{
 let active=null
 const mark=ViewMatch01.mark
 const mode=()=>countOnline()?'本站识别':'本机识别'
 function offer(){
  if(!offlineCount&&typeof Hub!=='undefined')return Hub.setup(1)
  if(active||deskBusy||runTask)return
  dialog('实时取景',`<div class="scopeBar"><strong>${mode()} · 约每秒一张</strong><p>${countOnline()?'画面会逐张缩小发到本站识别，本站不留图。':'照片只在本机识别。'}不录音、不录像。停止取景即关闭相机。</p></div>
   <p>仅拍摄已获同意的现场，不使用真实监控。固定机位，尽量拍全街面。</p>
   <div class="actions">${btn('同意并开启','start13','primary')+btn('取消','close')}</div>
   <small>如浏览器无法打开相机，可用拍照或连续图。</small>`)
 }
 function thumb(canvas,cv,row,zoom,center,points){
  const area=Lens13.region(center,zoom)
  const w=canvas.width=380,h=canvas.height=Math.round(380*cv.height/cv.width)
  const ctx=canvas.getContext('2d')
  ctx.drawImage(cv,area.x*cv.width,area.y*cv.height,cv.width*area.side,cv.height*area.side,0,0,w,h)
  function pin(p,color,open){
   const x=(p.x-area.x)*w*zoom,y=(p.y-area.y)*h*zoom
   ctx.beginPath();ctx.arc(x,y,5.2,0,Math.PI*2);ctx.strokeStyle=open?color:'#142b46';ctx.lineWidth=2;ctx.stroke()
   if(!open){ctx.fillStyle=color;ctx.fill()}
  }
  for(const b of row.boxes)pin(mark(b),b.recovered?'#fcc247':'#37ffc6')
  for(const q of points)pin(q,'#ffc347',true)
 }
 // The overlay uses the visible crop, not the transformed dimensions of the video.
 // Keep only a tiny luminance sample until the next inference for short motion offsets.
 function luma(s,source,camera){
  const c=s.sample||(s.sample=document.createElement('canvas'))
  const w=Math.round(160*Math.min(1,s.ratio)),h=Math.round(160*Math.min(1,1/s.ratio))
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  const ctx=c.getContext('2d',{willReadFrequently:true})
  const r=Lens13.region(s.center,s.zoom),v=s.video
  if(camera)ctx.drawImage(v,v.videoWidth*r.x,v.videoHeight*r.y,v.videoWidth*r.side,v.videoHeight*r.side,0,0,w,h)
  else ctx.drawImage(source,0,0,w,h)
  const px=ctx.getImageData(0,0,w,h).data,data=new Uint8Array(w*h)
  for(let i=0;i<data.length;i++)data[i]=(px[4*i]+2*px[4*i+1]+px[4*i+2])>>2
  return {w,h,data}
 }
 function nudge(b,a,now){
  const {w,h,data}=a
  const x0=Math.floor(b.l*w),x1=Math.ceil(b.r*w),y0=Math.floor(b.t*h),y1=Math.ceil(b.b*h)
  if(x1-x0<4||y1-y0<5)return b
  const patch=[]
  for(let y=y0;y<y1;y+=Math.ceil((y1-y0)/7)){
   for(let x=x0;x<x1;x+=Math.ceil((x1-x0)/5))patch.push(y*w+x)
  }
  function loss(dx,dy){
   if(x0+dx<0||x1+dx>w||y0+dy<0||y1+dy>h)return Infinity
   let sum=0
   const step=dy*w+dx
   for(const i of patch)sum+=Math.abs(data[i]-now[i+step])
   return sum/patch.length+.55*(Math.abs(dx)+Math.abs(dy))
  }
  const base=loss(0,0)
  if(base<9)return b
  let best=base,x=0,y=0
  const radius=Math.min(10,Math.ceil((x1-x0)*.8))
  function check(dx,dy){
   const value=loss(dx,dy)
   if(value<best){best=value;x=dx;y=dy}
  }
  for(let dx=-radius;dx<=radius;dx+=2)for(let dy=-6;dy<=6;dy+=2)check(dx,dy)
  const u=x,v=y
  for(let dx=u-1;dx<=u+1;dx++)for(let dy=v-1;dy<=v+1;dy++)check(dx,dy)
  if(best>25||best>base*.66)return b
  x/=w;y/=h
  return {...b,x:b.x+x,y:b.y+y,l:b.l+x,r:b.r+x,t:b.t+y,b:b.b+y}
 }
 function clearMarks(s){
  clearTimeout(s.refreshMarks);s.sampleRef=null
  if(s.hub)Work15.clear(s)
  const cv=s.get('.marks14')
  cv.getContext('2d').clearRect(0,0,cv.width,cv.height)
  cv.hidden=true
 }
 function placeInset(s){
  const inset=s.get('.preview13')
  if(inset.hidden||!s.showMarks||!s.latest)return
  const screen=s.get('.stage13').getBoundingClientRect(),frame=s.get('.frame13').getBoundingClientRect()
  const iw=inset.offsetWidth,ih=inset.offsetHeight
  const corners=[['br',screen.width-iw-10,screen.height-ih-10],['tr',screen.width-iw-10,10],['bl',10,screen.height-ih-10]]
  let lowest=Infinity,anchor='br'
  for(const [name,x,y] of corners){
   let count=0
   for(const b of s.latest.boxes){
    const l=frame.left-screen.left+b.l*frame.width,r=frame.left-screen.left+b.r*frame.width
    const t=frame.top-screen.top+b.t*frame.height-17,d=frame.top-screen.top+b.b*frame.height
    const area=Math.max(0,Math.min(x+iw,r)-Math.max(x,l))*Math.max(0,Math.min(y+ih,d)-Math.max(y,t))
    count+=area/Math.max(1,(r-l)*(d-t))
   }
   if(count<lowest){lowest=count;anchor=name}
  }
  inset.dataset.corner=anchor
 }
 function renderMarks(s){
  clearTimeout(s.refreshMarks)
  if(s.pressing15&&s.showMarks){
   s.refreshMarks=setTimeout(()=>renderMarks(s),120)
   return
  }
  const f=s.latest,ref=s.sampleRef,cv=s.get('.marks14')
  cv.hidden=true
  if(active!==s||!ref||!f||!s.showMarks||(!f.boxes.length&&!s.hub?.current?.a.vehicles.length&&!s.hub?.current?.marks?.length&&s.hub?.focus!==2)){
   if(s.hub)Work15.clear(s)
   return
  }
  if(s.video.readyState<2||Math.abs(s.video.videoWidth/s.video.videoHeight-s.ratio)>.05||performance.now()-s.resultAt>1800){
   clearMarks(s);return
  }
  let boxes=f.boxes,move=null
  try{
   const next=luma(s,s.video,true)
   let changed=0
   for(let i=0;i<next.data.length;i+=3)if(Math.abs(next.data[i]-ref.data[i])>42)changed++
   if(changed*3>next.data.length*.42){clearMarks(s);return}
   if(boxes.length<=65){
    boxes=boxes.map(b=>nudge(b,ref,next.data))
    if(s.hub)move=([l,t,r,b])=>{
     const x=nudge({l,t,r,b,x:(l+r)/2,y:(t+b)/2},ref,next.data)
     return [x.l,x.t,x.r,x.b].map(n=>Math.max(0,Math.min(1,n)))
    }
   }
  }catch{ /* The last inference still supplies valid normalized boxes. */ }
  const rect=s.get('.frame13').getBoundingClientRect()
  if(!rect.width||!rect.height)return
  const d=Math.min(3,window.devicePixelRatio||1)
  const w=Math.round(rect.width*d),h=Math.round(rect.height*d)
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  const ctx=cv.getContext('2d')
  ctx.clearRect(0,0,w,h)
  drawCountBoxes(ctx,boxes,w,h,d*(boxes.length>25?.74:.89),true)
  if(s.hub){Hub.mark(s,ctx,w,h,d);Work15.annotate(s,ctx,w,h,d,move)}
  cv.hidden=false
  s.refreshMarks=setTimeout(()=>renderMarks(s),140)
 }
 function stop(s,reason=''){
  if(!s||active!==s)return
  active=null;s.cancelled=true;s.manual16?.cancel();clearMarks(s);s.sample=null
  clearTimeout(s.timer);clearTimeout(s.expire)
  if(s.sending&&countOnline())CounterHost.cancel()
  if(s.stream)for(const tr of s.stream.getTracks())tr.stop()
  s.video.pause();s.video.srcObject=null
  s.root.close();s.root.remove()
  s.frames.length=0;s.latest=null
  if(s.hub)return Hub.closed(s,reason)
  if(reason){deskError=reason;showCounter();$('#photoError')?.scrollIntoView({block:'nearest'})}
 }
 function exit(s,next){
  if(!s.latest||active!==s)return
  const retained=s.frames.slice(-12)
  if(retained.at(-1)!==s.latest)retained.push(s.latest)
  const previous=captureGroup(),limits=deskLimits
  stop(s);clearCounter();deskPrevious=previous;deskLimits=limits
  deskShots=retained;deskIndex=retained.length-1
  deskStatus='已定格，取景已关闭。人数按当前画面计算。'
  if(s.hub)Hub.transferred(s);else showCounter()
  $('#countPanel')?.scrollIntoView({block:'start'})
  if(next==='fix'||next==='auto')Refine13.open(next==='auto'?'auto':'manual').catch(error)
  if(next==='more')Review01.more()
 }
 function fail(e){
  if(e?.name==='NotAllowedError')return '未获相机权限。请在浏览器允许相机，或改用拍照。'
  if(e?.name==='NotFoundError')return '未发现相机，请用相册或连续图。'
  if(e?.name==='NotReadableError')return '相机被占用，请关闭其他相机后重试。'
  return /[一-龥]/.test(e?.message)?e.message:'取景不可用，请用系统浏览器重开或选择拍照。'
 }
 function selectZoom(s,z,p){
  if(s.paused15||s.pressing15||s.manual16)return
  clearMarks(s)
  if(s.sending&&countOnline())CounterHost.cancel()
  if(s.hub){SignalLog.start(s);Hub.update(s)}
  s.zoom=z;s.center=p;s.generation++;s.latest=null;s.frames=[];s.track=Lens13.track()
  const r=Lens13.region(p,z)
  s.video.style.transformOrigin='0 0'
  s.video.style.transform='scale('+z+') translate('+(-r.x*100)+'%,'+(-r.y*100)+'%)'
  s.get('.liveCount13').textContent='—'
  s.get('.info13').textContent=z===1?'全图更新中':'局部更新中 · 只统计当前视野'
  s.get('.hint13').textContent='画幅已改变，重新统计。'
  s.get('.preview13').hidden=true
  s.get('.wide13').textContent=z===1?'全图':z+' 倍局部'
  for(const button of s.root.querySelectorAll('[data-z13]'))button.setAttribute('aria-pressed',String(+button.dataset.z13===z))
  for(const b of s.root.querySelectorAll('[data-save13]'))b.disabled=true
 }
 function prepareShell(){
  const root=document.createElement('dialog')
  root.className='capture13'
  root.innerHTML=`<div class="liveShell13">
   <div class="bar13"><div><b>实时取景</b><small>${mode()} · 不录像</small></div><div class="barTools14"><button id="markToggle14" aria-label="显示识别框" aria-pressed="true">隐藏框</button><button id="leave13">关闭相机</button></div></div>
   <div class="stage13"><div class="frame13"><video autoplay muted playsinline webkit-playsinline></video><canvas class="marks14" aria-hidden="true" hidden></canvas></div>
    <div class="badge13"><span class="wide13">全图</span><strong class="liveCount13">—</strong> 人</div>
    <button class="preview13" hidden aria-label="查看自动放大结果"><canvas></canvas><span></span></button>
   </div>
   <div class="liveBelow13"><div class="switch13">${[1,2,3,4].map(z=>`<button data-z13="${z}" aria-pressed="${z===1}">${z===1?'全图':z+'×'}</button>`).join('')}</div>
    <div class="info13" role="status">相机准备中…</div>
    <div class="hint13">点画面可放大，保持机位稳定。</div>
    <div class="buttons13"><button data-save13="more" disabled>智能补拍</button><button data-save13="freeze" class="primary" disabled>定格查看</button><button data-save13="fix" disabled>局部精查</button></div>
   </div></div>`
  document.body.append(root)
  return root
 }
 async function start(options={}){
  if(active||deskBusy)return
  pop.close()
  if(!navigator.mediaDevices?.getUserMedia){if(options.hub)dialog('无法取景','<p>请在系统浏览器中打开，或直接导入照片。</p>'+btn('导入图片','upload','primary'));else failCount('此浏览器无法实时取景，请用系统浏览器或拍照数人。');return}
  const root=prepareShell(),get=x=>root.querySelector(x),video=get('video')
  const s=active={root,get,video,hub:options.hub,frames:[],generation:0,zoom:1,center:{x:.5,y:.5},track:Lens13.track(),ticket:deskTicket}
  root.addEventListener('cancel',e=>{e.preventDefault();stop(s)})
  s.showMarks=true
  get('#markToggle14').onclick=e=>{
   s.showMarks=!s.showMarks
   e.currentTarget.setAttribute('aria-pressed',String(s.showMarks))
   e.currentTarget.textContent=s.showMarks?'隐藏框':'显示框'
   root.classList.toggle('noMarks14',!s.showMarks)
   placeInset(s);renderMarks(s)
  }
  get('#leave13').onclick=()=>stop(s)
  get('.preview13').onclick=()=>exit(s,'auto')
  for(const b of root.querySelectorAll('[data-save13]'))b.onclick=()=>exit(s,b.dataset.save13)
  for(const b of root.querySelectorAll('[data-z13]'))b.onclick=()=>selectZoom(s,+b.dataset.z13,+b.dataset.z13===1?{x:.5,y:.5}:s.center)
  get('.frame13').onclick=e=>{
   if(e.target.closest('.tapPin15'))return
   const bounds=e.currentTarget.getBoundingClientRect()
   const r=Lens13.region(s.center,s.zoom)
   selectZoom(s,Math.max(2,s.zoom),{x:r.x+r.side*(e.clientX-bounds.left)/bounds.width,y:r.y+r.side*(e.clientY-bounds.top)/bounds.height})
  }
  if(s.hub)Hub.attach(s,stop,exit,renderMarks)
  root.showModal()
  deskCancel=false
  try{
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false})
   if(active!==s){stream.getTracks().forEach(x=>x.stop());return}
   s.stream=stream
   for(const tr of stream.getVideoTracks())tr.onended=()=>stop(s,'相机已断开，请重新开启。')
   video.addEventListener('resize',()=>{
    if(active!==s||!video.videoWidth||!video.videoHeight)return
    if(s.aspect&&Math.abs(video.videoWidth/video.videoHeight-s.aspect)>.05)selectZoom(s,s.zoom,s.center)
    layout(s)
   })
   video.srcObject=stream
   video.muted=true;await video.play()
   if(active!==s)return
   if(s.hub){
    get('.info13').textContent=s.hub.online?'正在识别…':'正在准备本机模型…'
    await IntegratedVision.ready(s.hub.online)
   }else if(!countOnline()){get('.info13').textContent='正在准备本机模型…';await prepareCount()}
   if(active!==s)return
   s.ends16=Date.now()+600000
   s.expire=setTimeout(()=>stop(s,'本次取景已达 10 分钟，已关闭相机。'),600000)
   cycle(s)
  }catch(e){stop(s,fail(e))}
 }
 function layout(s){
  const rect=s.get('.stage13').getBoundingClientRect(),ar=s.video.videoWidth/s.video.videoHeight,box=s.get('.frame13')
  s.aspect=ar
  const w=Math.min(rect.width,rect.height*ar)
  box.style.width=w+'px';box.style.height=w/ar+'px'
 }
 async function cycle(s){
  if(s.manual16)await s.manual16.wait
  if(s.pressing15)await s.pressing15.wait
  if(active!==s)return
  if(s.paused15)return
  if(s.ticket!==deskTicket||document.hidden||(!s.hub&&!document.querySelector('#countPanel'))||s.hub&&s.hub.db!==D)return stop(s)
  const t0=performance.now(),t=Date.now(),g=s.generation
  let cv
  try{
   if(s.video.readyState<2||!s.video.videoWidth){
    s.get('.liveCount13').textContent='—';s.get('.info13').textContent='画面暂停，等待相机恢复…'
    clearMarks(s);s.get('.preview13').hidden=true;s.latest=null
    for(const b of s.root.querySelectorAll('[data-save13]'))b.disabled=true
    return
   }
   layout(s)
   cv=Lens13.crop(s.video,s.center,s.zoom)
   s.sending=true
   const rules=s.hub&&SignalLog.rules(s.hub),outfit=rules?.mask&&liveUnit(8)&&within(t,rules.start,rules.end)
   const result=s.hub?await IntegratedVision.inspect(cv,s.hub.online,()=>s===active&&g===s.generation&&!s.paused15&&!document.hidden,outfit):null
   const j=result?.j||(countOnline()?await CounterHost.run(cv):await JoinPeople.scan(cv))
   if(s.pressing15){
    await s.pressing15.wait
    if(performance.now()-t0>1750)return
   }
   if(active!==s||s.paused15||g!==s.generation)return
   const ratio=cv.width/cv.height
   const rotated=s.ratio&&Math.abs(s.ratio/ratio-1)>.03
   if(rotated){s.frames=[];s.track=Lens13.track()}
   s.ratio=ratio
   const sig=Lens13.signature(cv),temporal=s.track(j,sig,t,result?.scene.vec)
   if(rotated)temporal.jump=true
   if(temporal.jump)s.frames=[]
   const f={advice13:Lens13.advice(sig),w:cv.width,h:cv.height,src:cv.toDataURL('image/jpeg',.91),boxes:j.boxes,t,kind:s.zoom===1?'实时取景':'局部取景',precise:j.dense,computeMs:j.computeMs,
    joint:{density:j.density,body:j.body,matched:j.matched,extra:j.extra,passes:j.passes,prompts16:j.prompts16,uncertain:!!j.uncertain},recovered13:temporal.recovered,missing13:temporal.pending.length}
   const spots=Review01.report(f,[0,0,1,1]),spot=spots[0],zoom=spot?2.5:1
   const inset=s.get('.preview13')
   thumb(inset.querySelector('canvas'),cv,f,zoom,spot||{x:.5,y:.5},temporal.pending)
   inset.hidden=false;inset.querySelector('span').textContent=spot?'自动放大':'最近识别'
   f.ms=Math.ceil(performance.now()-t0)
   if(s.hub){
    await SignalLog.observe(s,result.scene,f,j,temporal.jump)
    if(s.pressing15)await s.pressing15.wait
    if(active!==s||s.paused15||g!==s.generation)return
   }
   s.latest=f
   placeInset(s)
   s.sampleRef=luma(s,cv,false);s.resultAt=performance.now()
   renderMarks(s)
   f.ms=Math.ceil(performance.now()-t0)
   // Preserve the most recent pair. Thin the closest older samples as the window fills.
   s.frames.push(f)
   while(s.frames.length>2&&t-s.frames[1].t>120000)s.frames.shift()
   if(s.frames.length>12){
    let idx=1,span=Infinity
    for(let i=1;i<s.frames.length-2;i++){
     const dt=s.frames[i+1].t-s.frames[i-1].t
     if(dt<span){idx=i;span=dt}
    }
    s.frames.splice(idx,1)
   }
   s.get('.liveCount13').textContent=f.boxes.length
   s.get('.info13').textContent=clock(t)+' · '+f.ms+' 毫秒'+(f.ms>1000?' · 超过 1 秒':'')+(s.zoom!==1?' · 仅局部':'')+(j.passes?' · 放大 '+j.passes+' 区':'')
   s.get('.hint13').textContent=temporal.jump?'画面变化大，已重置位置匹配。':temporal.pending.length?'疑似短时遮挡 '+temporal.pending.length+' 处，暂未加人。':temporal.recovered?'前后图支持补回 '+temporal.recovered+' 人，请核对。':f.advice13||(spot?Review01.hint(spot):'点画面放大，点全图恢复。')
   if(s.hub)Hub.update(s)
   for(const b of s.root.querySelectorAll('[data-save13]'))b.disabled=false
  }catch(e){if(s===active&&!s.paused15&&g===s.generation)stop(s,fail(e))}
  finally{
   if(cv)cv.width=cv.height=1
   s.sending=false
   if(active===s)s.timer=setTimeout(()=>cycle(s),Math.max(35,1000-(performance.now()-t0)))
  }
 }
 window.addEventListener('pagehide',()=>stop(active))
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop(active)})
 window.addEventListener('resize',()=>{if(active?.video.videoWidth){layout(active);placeInset(active);renderMarks(active)}})
 return {offer,start,get running(){return !!active}}
})()
Object.assign(handlers,{live13:Live13.offer,start13:Live13.start})
