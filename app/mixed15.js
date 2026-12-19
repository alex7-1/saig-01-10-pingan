'use strict'
// Explicitly requested test only. All inputs are synthetic photographs.
// No precomputed detections, shift writes, handover, background uploads or notifications.
const Mixed15=(()=>{
 const source='app/pics/mixed15.png',names=['倒地与骑车','系鞋带与骑车','倒地与路人','拍照与拥抱']
 const path=()=>typeof imageBank==='undefined'?source:imageBank[source]
 const limits=[.38,.29,.76,.76]
 function show(){
  const local=!countOnline()||!useServer()
  const check=countOnline()?`<label class="site15"><input type="checkbox" id="mixedSend" ${local?'':'checked'}>本站识别 · 不存图</label>`:'<small>仅在本机识别</small>'
  dialog('同场复测',`<div class="between"><b>合成照片</b><span>间隔 4 秒</span></div>
   <div class="mixChoices15">${names.map((x,i)=>btn(`<span class="mixTile15" data-row="${i}"><img alt="" src="${path()}"></span><b>${x}</b>`,'testMix15:'+i)).join('')}</div>
   ${check}<small>仅重跑所选的 4 张合成图，不写入日报。</small>`,'hubDialog15')
 }
 function draw(cv,f){
  const c=cv.getContext('2d'),w=cv.width,h=cv.height
  const mark=(r,color,dash=false)=>{
   c.strokeStyle=color;c.lineWidth=2;c.setLineDash(dash?[5,4]:[])
   c.strokeRect(r[0]*w,r[1]*h,(r[2]-r[0])*w,(r[3]-r[1])*h)
  }
  mark(limits,'#fff291',true)
  for(const item of wheels(f))mark(rect(item),'#27eaff')
  if(f.pose.down&&f.pose.box)mark(rect(f.pose.box),'#ffb25d')
  return cv.toDataURL('image/jpeg',.91)
 }
 async function run(key){
  const i=+key
  if(!Number.isInteger(i)||!names[i]||runTask||Live13.running||deskBusy||fallRunning||!pop.querySelector('.mixChoices15'))return
  const online=!!$('#mixedSend')?.checked,base=D
  const valid=()=>D===base&&signedIn&&!document.hidden
  const data=await waitFor(online?'本站识别':'本机识别',async()=>{
   const preview={rules:{...fresh().prefs[0],noGo:[...limits]},events:[]}
   const state={hub:{cam:0,focus:1,interval:0,db:D,preview},zoom:1}
   const track=Lens13.track(),items=[]
   SignalLog.start(state)
   deskCancel=false
   const im=await decode(path())
   await IntegratedVision.ready(online)
   const start=Date.parse('2026-12-18T12:00:00+08:00')
   for(let j=0;j<4;j++){
    if(!valid())throw Error('已停止复测')
    progress('重跑合成图',j+1,4)
    await new Promise(resolve=>requestAnimationFrame(resolve))
    const cv=document.createElement('canvas'),w=cv.width=Math.floor(im.width/4)-6,h=cv.height=Math.floor(im.height/4)-6
    try{
     cv.getContext('2d').drawImage(im,3+Math.round(im.width*j/4),3+Math.round(im.height*i/4),w,h,0,0,w,h)
     const before=performance.now(),{scene,j:result}=await IntegratedVision.inspect(cv,online,valid)
     if(!valid())throw Error('已停止复测')
     const t=start+4000*j,temp=track(result,Lens13.signature(cv),t,scene.vec)
     const photo={src:cv.toDataURL('image/jpeg',.91),boxes:result.boxes,t,kind:'合成复测',precise:result.dense,
      joint:IntegratedVision.summary(result),ms:Math.ceil(performance.now()-before)}
     const {a,f}=await SignalLog.observe(state,scene,photo,result,temp.jump)
     const event=preview.events.filter(e=>e.t===t)
     items.push({src:draw(cv,f),label:esc(f.pose.label),time:4*j,vehicles:a.vehicles.length,
      seconds:a.downTime,marks:event.map(x=>esc(x.text)),ms:photo.ms})
    }finally{cv.width=cv.height=1}
   }
   const shared=preview.events.some((e,j,all)=>all.some(x=>x.n!==e.n&&x.refs.some(id=>e.refs.includes(id))))
   return {items,shared,amount:preview.events.length}
  })
  if(!data||base!==D)return
  const {items,shared,amount}=data
  dialog('复测结果',`<div class="between"><b>${names[i]}</b><span>${online?'本站':'本机'} · ${amount} 条提示</span></div>
  <div class="mixRows15">${items.map(x=>`<article>
   <img alt="合成抓拍" src="${x.src}">
   <div><small>第 ${x.time} 秒　·　${x.ms} 毫秒</small>
   <b>${x.label}${x.seconds?' '+x.seconds+' 秒':''}　${x.vehicles} 辆</b>
   ${x.marks.map(m=>'<strong>'+m+'</strong>').join('')||'<span>无新增提示</span>'}</div>
  </article>`).join('')}</div>
  ${shared?'<b>多条提示共用抓拍</b>':''}
  <small>黄色虚线为禁行区。倒地持续超过 10 秒才提示。合成图按模拟时间复测，未写入日报。</small>
  <div class="actions">${btn('换一组','mixed15','primary')+btn('完成','close')}</div>`,'hubDialog15')
 }
 Object.assign(handlers,{mixed15:show,testMix15:run})
 return {show}
})()
