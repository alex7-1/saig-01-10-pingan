 // One isolated session per seat. Photo data never goes in the numeric export.
 const books=new WeakMap()
 const log=()=>{if(!books.has(D))books.set(D,[]);return books.get(D)}
 const causes=['清晰','密集','远距离','遮挡','边缘截断','反光','动作相似','其他']
 const countsIn=(key,v='',fixed=false)=>`<input type="number" id="ex${key}" aria-label="${key}" min="0" max="9999" step="1" inputmode="numeric" value="${v}" ${fixed?'readonly':''}>`
 const why=()=>`<label>场景<select id="exWhy">${causes.map(k=>'<option>'+k+'</option>').join('')}</select></label>`
 function ledger(n){
  const a=log().filter(x=>x.n===n)
  if(!a.length)return ''
  const result=n===1?group(stat(counter(a.filter(x=>Math.abs(x.hit-x.ref)*10<=x.ref).length,a.length),'误差 ≤10%'),stat(a.filter(x=>x.hit<x.ref).length,'少计'),stat(a.filter(x=>x.hit>x.ref).length,'多计')):
   n===2?traffic(column(a.map(x=>x.detail))):rates(a)
  return '<h3>本次换图 · '+a.length+' 张</h3>'+result+
   causes.filter(k=>a.some(x=>x.why===k)).map(k=>{const b=a.filter(x=>x.why===k);return line(k,b.filter(x=>x.wrong).length+' 张有差异 / '+b.length+' 张')}).join('')+
   '<div class="actions">'+btn('导出记录','exExport:'+n)+btn('撤回一条','exUndo:'+n)+'</div>'+note('本席本次自测，刷新后清空。导出只含数字和场景，不含原图。')
 }
 function number(k){
  const el=$('#ex'+k)
  if(!el.value||!el.checkValidity()||!Number.isInteger(el.valueAsNumber))throw Error('请填写 0 至 9999 的整数')
  return el.valueAsNumber
 }
 function append(n,payload){
  log().push({n,why:$('#exWhy').value,at:new Date().toISOString(),...payload})
  page(n)
 }
 function pick(n){
  if(n===1){
   const f=deskCurrent(),base=f?(f.automatic||f.boxes).filter(b=>Logic.inside(b,deskRegion)).length:''
   view('按场景核对',`${f?'<img class="exPhoto" src="'+f.src+'" alt="当前照片">':''}
    <label>原始人数${countsIn('raw',base,!!f)}</label><label>参考人数${countsIn('actual')}</label>
    ${why()}${note('按同一选区核对原始结果。空场景单列，只有报零才算一致。')}
    <div class="actions">${btn('记入统计','exCount','primary')+btn('拍照数人','exGo:1')+btn('返回','exam:1')}</div>`)
   return
  }
  view('换图实测 · '+pad(n),`<input type="file" id="exFile" accept="image/png,image/jpeg">
   <label class="exCheck"><input id="exPermit" type="checkbox">已获授权，非真实监控</label>
   ${n===2?note('先在原图点数，再看模型框。人员包括骑行者。'):`<label>先选参考类别<select id="exRef"><option value="">请选择</option><option value="1">${label(n,1)}</option><option value="0">正常对照</option></select></label>`}
   ${n===2?names2.map((k,i)=>'<label>'+k+'参考数'+countsIn('gt'+i)+'</label>').join(''):''}
   <div class="actions">${btn('本机识别','exFileRun:'+n,'primary')+btn('返回','exam:'+n)}</div>
   ${note('照片留在本机。首次使用需载入模型，计时单列。'+(n===8?'本次换图仅核对画面，不开启值班提示。':''))}`)
 }
 async function run(n,c,quick=false){
  if(quick&&!canQuick(c))throw Error('此图仅限本机识别')
  const el=$('#exFile'),file=el?.files?.[0]
  if(!c&&(!file||!$('#exPermit').checked||file.size>16*1024*1024||!['image/jpeg','image/png'].includes(file.type)))throw Error('请选一张获准的静态照片，不超过 16 兆')
  if(!c&&n!==2&&!$('#exRef').value)throw Error('请先选参考类别')
  const ref=c?c.expected:n===2?[0,1,2].map(i=>number('gt'+i)):+$('#exRef').value
  const {src,f,ms,warm}=await waitFor(quick?'本站快测':'本机实测',async()=>{
   const before=performance.now()
   deskCancel=false
   await IntegratedVision.ready(quick)
   const t=performance.now()
   const src=c?c.file:await fileData(file),im=await decode(src)
   if(im.width*im.height>16e6||Math.min(im.width,im.height)<32||Math.max(im.width,im.height)>8192)throw Error('请选常规尺寸照片')
   // The local test and the live camera share the same inference pipeline.
   // Only the pre-approved synthetic examples can use the site's shortcut.
   const cv=Lens13.crop(im,{x:.5,y:.5},1)
   try{
    const {scene:f,j}=await IntegratedVision.inspect(cv,quick,()=>true,n===8)
    f.countBoxes=j.boxes
    f.joint=IntegratedVision.summary(j)
    return {src,f,ms:Math.ceil(performance.now()-t),warm:Math.ceil(t-before)}
   }finally{cv.width=cv.height=1}
  })
  const boxes=f.boxes.filter(b=>!b.cls||bike(b)||car(b)),category=b=>!b.cls?0:bike(b)?1:2
  const out=names2.map((_,i)=>boxes.filter(b=>category(b)===i).length),a=frame(n,f)
  const overlay=n===2?boxes.map((b,i)=>`<i style="left:${b.l*100}%;top:${b.t*100}%;width:${(b.r-b.l)*100}%;height:${(b.b-b.t)*100}%;--ink:${['#62ffcb','#ffcd57','#80cbff'][category(b)]}"><span>${['人','非','机'][category(b)]}${i+1}</span></i>`).join(''):''
  const result=n===2?note('核对每个框。相同目标只能算一次，多报与漏报分开记。')+names2.map((k,i)=>'<label>'+k+' · 参考 '+ref[i]+' / 检出 '+out[i]+' · 正确数'+countsIn('match'+i)+'</label>').join(''):
   line('参考类别',ref?'应检出':'正常对照')+line(quick?'本站模型':'本机模型',label(n,a.hit))+note(a.detail)+(c&&a.hit!==c.observed?note('本次与本机记录有差异，请看原图复核。'):'')
  view((quick?'本站快测 · ':'本机实测 · ')+pad(n),`<div class="exBoxes"><img src="${src}" alt="${quick?'本站识别图':'本机识别图'}">${overlay}</div>
    ${quick?group(stat(ms+' 毫秒','含读图与传输')):group(stat(ms+' 毫秒','读图及识别'),stat(warm+' 毫秒','模型准备'))}
    ${result}${c?note('送复核只记入 10 号演练，使用模拟点位和当前时间。'):why()}<div class="actions">${c?btn('送复核','exSubmit','primary')+btn('返回对照','exPic:'+c.id):btn('记入统计','exSave','primary')+btn('重新选图','exTry:'+n)}${btn('返回实测','exam:'+n)}</div>`)
  if(c){
   const review=pop.querySelector('[data-act="exSubmit"]')
   review.removeAttribute('data-act')
   review.onclick=async()=>{
    review.disabled=true
    try{
     if(!liveUnit(n))throw Error('业务维护中')
     const prior=D.frames.find(x=>x.exTrial===c.id&&!!x.exQuick===quick)
     let event=prior&&D.events.find(x=>x.fid===prior.id&&x.n===n)
     if(!event){
      const row={...f,id:uid(),batch:uid(),src,cam:0,t:Date.now(),dt:0,ms,exTrial:c.id,exQuick:quick,title:'合成换图',source:n}
      const count=D.next
      D.frames.push(row)
      record(n,row,'合成演练 · '+(quick?'本站':'本机')+'送核 · '+label(n,a.hit),[row.id],'exam')
      event=D.events[0]
      try{await persist()}catch(e){D.frames.pop();D.events.shift();D.next=count;throw e}
     }
     pop.close();Casebook.showRecord(event);navigate(10);handlers.choose(event.id)
    }catch(e){review.disabled=false;error(e)}
   }
  }else{
   const button=pop.querySelector('[data-act="exSave"]')
   button.removeAttribute('data-act')
   button.onclick=()=>{
    try{
     if(n===2){
      const detail=ref.map((v,i)=>[v,out[i],number('match'+i)])
      if(detail.some(([v,o,h])=>h>Math.min(v,o)))throw Error('正确数不能大于参考或检出数')
      append(n,{ms,detail,wrong:detail.some(([v,o,h])=>v!==h||o!==h)})
     }else append(n,{ms,expected:ref,observed:a.hit,wrong:ref!==a.hit})
    }catch(e){error(e)}
   }
  }
 }
 async function start(n=0){
  if(!signedIn){
   if(person)await openAccount()
   else{locker=null;D=fresh();activeName='体验席';localMode=false}
   await beginDesk()
  }
  if(!locker&&!person&&!D.frames.length&&!D.wiped)await demo()
  if(+n)page(+n);else index()
 }
 Object.assign(handlers,{
  examIndex:()=>start(),exam:i=>start(+i),exPic:picture,exGo:i=>go(+i),exTry:i=>pick(+i),
  exQuick:id=>{const c=trialEvidence.cases.find(x=>x.id===id);return run(c.n,c,true)},
  exRun:id=>{const c=trialEvidence.cases.find(x=>x.id===id);return run(c.n,c)},exFileRun:i=>run(+i),
  exCount:()=>{const hit=number('raw'),ref=number('actual');append(1,{hit,ref,wrong:hit!==ref,error:ref?Math.abs(hit-ref)/ref:null})},
  exSamples:async()=>{await demo();page(9)},
  exFind:i=>{pop.close();Casebook.select('demo');navigate(9);searchNow(prompts[i][0])},
  exTrack:async()=>{
   const f=D.frames.find(x=>x.sample==='a13')
   if(!f)throw Error('请先载入四点追溯演练')
   pop.close();navigate(7,f.id)
   const k=possible(f).findIndex(b=>b.cls===28)
   if(k<0)throw Error('未找到行李箱')
   targetIdx=k;analysisView()
   await handlers.track()
   const ids=new Set(tracks.filter(x=>x.score>=cut).map(x=>x.f.sample))
   toast('四点找回 '+['a13','a14','a15','a16'].filter(k=>ids.has(k)).length+' / 4，含起始图')
  },
  exUndo:i=>{const a=log(),j=a.findLastIndex(x=>x.n===+i);if(j>=0)a.splice(j,1);page(+i)},
  exExport:i=>{
   const a=document.createElement('a'),data=log().filter(x=>x.n===+i)
   const link=URL.createObjectURL(new Blob([JSON.stringify({subject:pad(i),counts:'ref 为参考、hit 为原计数。人车明细依次为人员、非机动车、机动车，各列为标注、检出、正确。动作标签 1 为候选，0 为对照。',data},null,2)],{type:'application/json'}))
   a.href=link;a.download=pad(i)+'号换图记录.json';a.click();setTimeout(()=>URL.revokeObjectURL(link),5000)
  }
 })
 return {start,page,index}
})()
