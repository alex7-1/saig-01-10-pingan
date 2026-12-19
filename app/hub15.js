'use strict'
// One camera, with a topic as the initial view. A topic switch only changes
// what is highlighted and where the frozen picture opens.
const Hub=(()=>{
 const short=['','客流','车辆','倒地','冲突','聚集','长物','外观','遮面','搜图']
 const topics=Array.from({length:9},(_,i)=>i+1)
 const available=n=>n>=1&&n<=9&&liveUnit(n)
 const defaultTopic=n=>available(+n)?+n:topics.find(available)||0
 let seat=-1
 const point=()=>byId(focusId)?.cam??(tab===1&&deskCam>=0?deskCam:tab===3&&fall?.cam>=0?fall.cam:seat>=0?seat:0)
 const method=()=>countOnline()?`<label class="site15"><input type="checkbox" id="site15" ${useServer()?'checked':''}>本站识别 · 不存图</label>取消勾选仅在本机识别。`:'仅在本机识别。'
 const camera=k=>btn(ic('camera',19)+' 实时取景','hub:'+k,'primary openHub15')
 async function enter(n=15){
  pop.close()
  if(!signedIn){
   if(person)await openAccount()
   else{locker=null;D=fresh();activeName='体验席';localMode=false}
   await beginDesk()
  }
  if(n===1&&liveUnit(1)&&Casebook.scope==='field')return handlers.countDesk()
  if(n===3&&Casebook.scope==='demo'&&Casebook.frames().some(f=>f.source===3)){
   const f=Casebook.frames().filter(f=>f.source===3&&f.dt).at(-1)
   if(f)return navigate(3,f.id)
  }
  navigate(n)
 }
 function toolbar(){
  if(![1,2,3,4,5,6,7,8,9,10,12].includes(tab))return ''
  const normal=tab>9||liveUnit(tab)
  if(!normal)return ''
  if(tab===1&&measuring)return btn('综合导入','upload')+btn('图片库','tab:12')
  if(tab===3&&fallMode)return camera(3)+btn('综合导入','upload')
  if(tab===10)return camera(0)+btn('业务应用','topics')+btn('导入图片','upload')
  if(tab===12)return camera(0)+btn('导入图片','upload')+btn('演练图库','samples')
  if(tab<9&&!Casebook.frames().some(f=>!f.measure))return ''
  return camera(tab)+btn('导入图片','upload')+(tab===1?countAction():'')+(tab===3?btn('单独核查','fallDesk'):'')+btn('图片库','tab:12')
 }
 function launcher(n=0){
  return `<div class="launch15"><button data-act="hub:${n}" class="launchMain15">${ic('camera',30)}<b>${n?'实时取景':'综合识别'}</b>${ic('arrow',21)}</button>${btn(ic('grid',19)+'导入图片','upload','import15')}</div>`
 }
 function empty(n){
  if(n===10)return `<article class="card empty15"><div class="between"><b>值班待办</b>${btn('交接日报','tab:11')}</div><div class="slot15">${ic('shield',46)}<span>暂无待办</span></div>
    <div class="actions">${btn('图片库','tab:12')+btn('演练图库','samples')+btn('业务状态','units15')}</div></article>`
  const setting=settings[n]?btn('点位设置','setup15:'+n):''
  return `${launcher(n)}<article class="card empty15"><div class="between"><b>${named(n)}</b>${setting}</div>
    <div class="slot15">${ic(n===7?'eye':'camera',46)}<span>暂无图片</span></div>
    <div class="actions">${btn('图片库','tab:12')+btn('演练图库','samples')+btn('待办记录','unit:'+n)}</div></article>`
 }
 function fields(cam,n){
  const p=D.prefs[cam],x=p.mask||n===8
  return `<div class="form2 opts15">${field('面积（㎡）','hArea',p.calibrated?p.area:'','number','placeholder="填写后分级" min="0.1" max="100000" step="any"')}${field('倒地秒数','hDown',p.down,'number','min="1" max="3600"')}</div>
  <details class="settings15" ${x?'open':''}><summary>08　遮面大件 · ${p.mask?'已开':'关闭'}</summary>
   <div class="form2"><label><input id="hMask" type="checkbox" ${p.mask?'checked':''}> 开启提示</label>${field('遮面秒数','hLinger',p.linger)}
    ${field('开始时间','hFrom',p.start,'time')+field('结束时间','hTo',p.end,'time')}</div></details>
  <details class="settings15" ${n===2||n===5?'open':''}><summary>区域与分界</summary>
   <div class="form2">${field('实测路宽（米）','hSpan',p.roadReady?p.span:'','number','placeholder="填写后估速" step="any"')+field('限速（公里/时）','hSpeed',p.speed)+field('突增人数','hRise',p.rise)+field('围聚人数','hMin',p.min)+field('统计秒数','hPeriod',p.period)+field('围聚秒数','hDwell',p.dwell)}
    ${p.limits.map((x,i)=>field(Logic.levels[i+1]+'分界','hL'+i,x,'number','step="any"')).join('')}</div>
    <small>密度单位为人/㎡。定格后可画区。</small></details>`
 }
 async function setup(n,configOnly=false){
  if(Live13.running||deskBusy||fallRunning||runTask)return
  if(!signedIn)await enter(15)
  const focus=defaultTopic(+n)
  if(!focus)throw Error('业务维护中')
  if(fallStream)stopPhotos()
  const cam=configOnly?point():seat>=0?seat:point()
  dialog(configOnly?'点位设置':'实时取景',`<div class="form2 opts15">${select('拍摄点位','hCam',cams,cam)}
    ${configOnly?'':select('本机留图','hKeep',['提示和定格','另每 30 秒','另每 60 秒'],0)}</div>
   <div id="opt15">${fields(cam,focus)}</div>
   ${configOnly?'':`<div class="consent15">${method()}仅使用授权静态图，禁用监控图。不录音录像。${locker?'工单和图片在本机加密保存。':'工单和图片刷新即清空，可在工单里保存到本机。'}</div>`}
   <div class="actions">${btn(configOnly?'保存设置':'同意并开启','launch15:'+focus+':'+Number(configOnly),'primary')+btn('取消','close')}</div>`,'hubDialog15')
  $('#hCam').onchange=()=>{$('#opt15').innerHTML=fields(+$('#hCam').value,focus)}
 }
 async function launch(n,only){
  if(!$('#hCam')||!available(+n)||Live13.running)return
  const cam=+$('#hCam').value,p=D.prefs[cam],copy={...p}
  const num=(id,label,whole=false,max=100000)=>{
   const x=+$('#h'+id).value
   if(!Number.isFinite(x)||whole&&!Number.isInteger(x)||x<=0||x>max)throw Error('请核对'+label)
   return x
  }
  copy.calibrated=!!$('#hArea').value
  if(copy.calibrated)copy.area=num('Area','面积')
  copy.down=num('Down','倒地秒数',false,3600)
  copy.mask=$('#hMask').checked;copy.start=$('#hFrom').value;copy.end=$('#hTo').value
  if(!copy.start||!copy.end)throw Error('请填写时段')
  if(copy.mask&&!p.mask)copy.enabledAt=Date.now()
  if(!copy.mask)delete copy.enabledAt
  copy.linger=num('Linger','遮面秒数',false,3600)
  copy.limits=[0,1,2].map(i=>num('L'+i,'分界'))
  if(!Logic.valid(copy.limits))throw Error('请按黄、橙、红递增填写')
  copy.roadReady=!!$('#hSpan').value
  if(copy.roadReady)copy.span=num('Span','路宽')
  copy.speed=num('Speed','限速');copy.rise=num('Rise','突增人数',true);copy.min=num('Min','围聚人数',true);copy.period=num('Period','统计秒数');copy.dwell=num('Dwell','围聚秒数')
  const online=!!$('#site15')?.checked,interval=[0,30,60][+$('#hKeep')?.value]||0
  D.prefs[cam]=copy
  const b=pop.querySelector('[data-act^="launch15:"]')
  b.disabled=true
  try{await persist()}catch(e){b.disabled=false;D.prefs[cam]=p;throw e}
  if(!pop.open||!b.isConnected)return
  seat=cam
  pop.close()
  if(+only){render();toast('设置已保存');return}
  Casebook.select('field')
  await Live13.start({hub:{focus:+n,online,cam,interval,db:D}})
 }
 function enabled08(s){
  const p=SignalLog.rules(s.hub)
  return p.mask&&within(Date.now(),p.start,p.end)&&liveUnit(8)
 }
 function view08(s){
  const b=s.get('.session08')
  if(!b)return
  const on=enabled08(s)
  b.hidden=s.hub.focus!==8||!available(8)
  b.disabled=!s.ends16
  b.setAttribute('aria-pressed',String(on))
  b.textContent=on?'本次关闭':'本次开启'
  b.setAttribute('aria-label',on?'本次关闭遮面大件':'本次开启遮面大件')
  s.get('.switch13').classList.toggle('with08',!b.hidden)
 }
 function toggle08(s,refresh){
  const h=s.hub,t=Date.now()
  if(h.focus!==8||!available(8)||!s.ends16||s.ends16<=t||s.cancelled||h.db!==D||s.pressing15||s.paused15||s.manual16||h.picking15)return
  const on=!enabled08(s)
  h.session08={mask:on,enabledAt:t,start:clock(t).slice(0,5),end:clock(s.ends16).slice(0,5)}
  // Invalidate only the in-flight answer. Other signals keep their
  // evidence, pending work, time series and the same open camera.
  s.generation++;h.changed08=true
  if(s.sending&&h.online)CounterHost.cancel()
  const cur=h.current
  if(cur){
   cur.marks=cur.marks.filter(x=>x.n!==8)
   cur.values={...cur.values,8:on?'识别中':'未开启'}
   const hints={...cur.a.hints}
   delete hints[8]
   cur.a={...cur.a,hints,active:false,maskTime:0}
  }
  h.noteUntil=performance.now()+2400
  h.note=on?'08 已开 · 至 '+h.session08.end+' 或关闭相机':'08 本次已关 · 其他识别继续'
  update(s);refresh(s)
 }
 function attach(s,stop,exit,refresh){
  SignalLog.start(s)
  const {root,get,hub:h}=s
  root.classList.add('unified15')
  Work15.live(s,stop)
  const quick=document.createElement('button')
  quick.type='button';quick.className='session08'
  quick.onclick=()=>toggle08(s,refresh)
  get('.switch13').append(quick)
  view08(s)
  get('.bar13 b').textContent='综合识别'
  get('.bar13 small').textContent=cams[h.cam]+' · '+(h.online?'本站':'本机')
  get('.hint13').insertAdjacentHTML('beforebegin',`<div class="chips15">${topics.map(n=>`<button data-unit="${n}" aria-pressed="${n===h.focus}" ${available(n)?'':'disabled'}><span>${pad(n)} ${short[n]}</span><b>${available(n)?'—':'维护'}</b></button>`).join('')}</div>`)
  get('.buttons13').innerHTML=`<button data-save13="still" disabled>留一张</button><button data-save13="freeze" class="primary" disabled>定格查看</button><button id="review15" disabled>待复核</button>`
  for(const item of root.querySelectorAll('[data-unit]'))item.onclick=()=>{
   h.focus=+item.dataset.unit
   for(const c of root.querySelectorAll('[data-unit]'))c.setAttribute('aria-pressed',String(c===item))
   update(s);refresh(s)
  }
  get('[data-save13="still"]').onclick=()=>save(s,stop,exit,'keep')
  get('[data-save13="freeze"]').onclick=()=>save(s,stop,exit,'freeze')
  get('#review15').onclick=async()=>{
   if(!h.ids.length)return
   h.transition=true
   stop(s);await h.saving?.catch(()=>{})
   reviewList(h.ids)
  }
  get('.preview13').onclick=()=>save(s,stop,exit,h.focus===1?'auto':'freeze')
 }
 // Suppress a non-actionable vehicle caption in the overview if the
 // label is much wider than its weak, distant box. The traffic tab
 // always shows the box for review. Actual alerts stay actionable.
 function faintTraffic(scene,b){
  return !bike(b)&&b.score<.5&&(b.r-b.l)*(b.b-b.t)<.008&&
   !scene.marks?.some(m=>m.n===2&&Labels15.near(m.r,rect(b))<.001)
 }
 function update(s){
  view08(s)
  Manual16.update(s)
  const {hub:h,get}=s,cur=h.current
  const attention=cur?Object.keys(cur.a.hints).map(Number):[]
  const next=attention.includes(h.focus)?h.focus:attention.find(n=>[3,4,6,8].includes(n))||attention[0]
  for(const c of s.root.querySelectorAll('[data-unit]')){
   const n=+c.dataset.unit
   if(c.disabled)continue
   c.classList.toggle('alert15',attention.includes(n))
   const faint=cur&&n===2&&!cur.a.road.entered&&cur.a.vehicles.length>0&&cur.a.vehicles.every(b=>faintTraffic(cur,b))
   c.querySelector('b').textContent=cur?(n===9?h.saved+' 张':faint?cur.a.vehicles.length+' 辆待核':cur.values[n]):'—'
  }
  get('#review15').textContent='待复核 '+h.ids.length
  get('#review15').disabled=!h.ids.length
  if(!cur)return
  get('[data-save13="freeze"]').textContent=h.focus===7?'选目标':h.focus===9?'查图':h.focus===1?'定格数人':'定格查看'
  const {f,a}=cur
  let text=h.focus===1&&s.zoom>1?'局部人数 · 全图分级暂停':h.focus===1&&!D.prefs[h.cam].calibrated?'面积未填，暂不分级':h.focus===8&&!enabled08(s)?'遮面大件未开 · 可仅开到本次取景结束':h.focus===8&&h.session08&&a.active?'本次至 '+h.session08.end+' · '+cur.values[8]:ReviewSignals.singleNote(h.focus,f,a)||ReviewSignals.ref(h.focus)
  if(a.group.pendingRise&&!a.muted&&!(f.zoom>1))text='人数待核 · 保持取景再看一张'
  if(next)text=a.hints[next]+' · 人工复核'
  if(h.pending.length)text='冲突待核 · 继续留图 '+h.pending.at(-1).left+' 张'
  if(cur.repeat)text='画面重复，未延长计时'
  if(s.showMarks&&cur.marks?.some(m=>!SignalLog.match(h,f,m)?.work15))text='点标注建单 · '+text
  if(performance.now()<h.noteUntil)text=h.note
  get('.hint13').textContent=text
  get('.hint13').classList.toggle('attention15',!!next)
 }
 function mark(s,ctx,w,h,d){
  const scene=s.hub.current
  if(!scene)return
  const {f,a}=scene,n=s.hub.focus
  const label=(r,name,color,dashed=false)=>{
   const x=r[0]*w,y=r[1]*h
   ctx.save();ctx.strokeStyle=color;ctx.lineWidth=2*d
   if(dashed)ctx.setLineDash([6*d,5*d])
   ctx.strokeRect(x,y,(r[2]-r[0])*w,(r[3]-r[1])*h)
   ctx.font='bold '+Math.ceil(12*d)+'px sans-serif'
   const sw=ctx.measureText(name).width+8*d,tx=Math.max(0,Math.min(w-sw,x)),ty=Math.min(h-18*d,Math.max(0,y-18*d))
   ctx.fillStyle=color;ctx.fillRect(tx,ty,sw,18*d)
   ctx.fillStyle='#061d37';ctx.fillText(name,tx+4*d,ty+13*d);ctx.restore()
  }
  const p=D.prefs[f.cam]
  if(n===2&&s.zoom===1){label(p.noGo,'禁行区','#ffb177',true);label(p.walk,'步行区','#43ebfd',true)}
  if(n===5&&s.zoom===1&&p.white)label(p.white,'排除','#c3adff',true)
  for(const b of wheels(f)){
   if(scene.marks?.some(m=>m.n===2&&Labels15.near(m.r,rect(b))<.001))continue
   const faint=faintTraffic(scene,b)
   if(faint&&n!==2)continue
   label(rect(b),faint?'车辆待核':bike(b)?'非机动车':'机动车','#9ed8ff',faint)
  }
  if(n===7)for(const b of possible(f).filter(b=>[24,26,28].includes(b.cls)))label(rect(b),shapeLabel(b),'#ffe676')
 }

 async function save(s,stop,exit,how){
  const h=s.hub,cur=h.current
  if(!cur||!s.latest||s.cancelled||h.busy||h.picking15||s.pressing15)return
  h.busy=true
  const {f}=cur,n=h.focus,latest=s.latest,group=s.batch
  const final=how!=='keep'
  if(final)s.paused15=true
  try{
   await SignalLog.write(s,h,f,[],true)
   if(s.cancelled||h.batch!==f.batch||D!==h.db)return
   if(!final){
    h.note=(locker?'本机已存':'本次暂存')+' · 共 '+h.saved+' 张';h.noteUntil=performance.now()+2200;update(s);return
   }
   h.transition=true
   if(n===1){
    s.latest=latest
    for(const x of s.frames)x.posted=D.events.find(e=>e.n===1&&e.fid===x.photoId)?.id||0
    exit(s,how)
   }else{
    stop(s)
    Casebook.show(f)
    if(n===9){navigate(9);$('#query')?.focus()}
    else navigate(n,f.id)
   }
  }catch(e){h.transition=false;stop(s,e.message||'留图失败，请重试')}
  finally{h.busy=false}
 }
 function reviewList(ids){
  if(!ids.length)return
  const rows=ids.map(Casebook.lookup).filter(Boolean).sort((a,b)=>b.t-a.t||
   Number([3,4,6,8].includes(b.n))-Number([3,4,6,8].includes(a.n))||a.n-b.n)
  if(!rows.length)return
  Casebook.showRecord(rows[0]);navigate(10);handlers.choose(rows[0].id)
  if(rows.length>1)dialog('本次待复核',rows.map(e=>btn(`<b>${pad(e.n)} ${named(e.n)}</b><span>${esc(e.msg)}</span><small>${clock(e.t)}</small>`,'review15:'+e.id,'reviewItem15')).join(''))
 }
 function closed(s,reason){
  const h=s.hub
  if(h.transition)return
  const finish=()=>{
   if(!signedIn||D!==h.db||Live13.running)return
   if(h.saved||Casebook.scope==='field')render()
   if(reason)dialog('相机已关闭',`<p>${esc(reason)}</p><div class="actions">${btn('重新开启','hub:'+h.focus,'primary')+btn('导入图片','upload')+btn('关闭','close')}</div>`)
   else if(h.ids.length)reviewList(h.ids)
   else toast('相机已关闭 · 已留 '+h.saved+' 张')
  }
  if(h.saving)h.saving.then(finish,finish);else finish()
 }
 function transferred(s){
  const p=D.prefs[s.hub.cam]
  deskCam=s.hub.cam;deskLimits=[...p.limits];deskGate=p.gate;gateDir=p.dir||0
  deskArea=p.calibrated&&s.zoom===1?p.area:0
  deskRegion=s.zoom===1?[...p.roi]:freshZone()
  tab=1;measuring=true;fallMode=false;focusId=null;reportContext=null
  render()
 }
 function imported(xs,n){
  const ids=new Set(xs.map(x=>x.id)),rows=D.events.filter(e=>ids.has(e.fid))
  const f=xs.at(-1)
  seat=f.cam
  if(n<=9)navigate(n,f.id)
  else navigate(12,f.id)
  const values=ReviewSignals.now(f,analyze(f),D.prefs[f.cam])
  const buttons=topics.filter(available).map(k=>{
   const linked=rows.filter(e=>e.n===k)
   return btn(`<b>${pad(k)} ${named(k)}</b><span>${linked.length?linked.length+' 条待复核':esc(values[k])}</span>`,'openpic:'+k+':'+(linked[0]?.fid||f.id),'reviewItem15')
  }).join('')
  dialog('识别完成',`<div class="between"><b>${xs.length} 张图片</b><span>${rows.length} 条待复核</span></div>${rows.length?btn('去复核','review15:'+rows[0].id,'primary'):''}${buttons}${btn('完成','close')}`)
 }
 function manualAction(f,n){
  if(!available(n)||![1,2,3,4,5,6,8].includes(n)||n===8&&!SignalLog.recorded(f).mask||Casebook.forFrame(f,n))return ''
  return btn('送人工复核','report15:'+f.id+':'+n)
 }
 function manual(id,n){
  const f=byId(id)
  if(!f||+n!==tab||id!==focusId||!manualAction(f,+n))throw Error('请重新选择图片')
  dialog('补充线索',`<b>${named(n)} · ${esc(cams[f.cam])}</b>${shot(f,'full')}<label class="block">核对内容<textarea maxlength="180" id="clue15" placeholder="只写看到的情况"></textarea></label>${btn('送人工复核','send15:'+id+':'+n,'primary')}`)
 }
 async function send(id,n){
  const f=byId(id),text=$('#clue15')?.value.trim()
  if(!f||+n!==tab||id!==focusId||!manualAction(f,+n)||!text)throw Error('请填写核对内容')
  const seq=sequence(f),i=seq.indexOf(f)
  const refs=seq.slice(Math.max(0,i-5),i+6).map(x=>x.id)
  const e=record(+n,f,'人工补充 · '+text,refs,'manual-'+f.id,{manual:true})
  if(!e)throw Error('该图已提交')
  try{await persist()}catch(err){D.events.shift();D.next--;throw err}
  pop.close();handlers.choose(e.id)
 }

 // Shared pictures keep the original model output and any dispatch snapshots.
 // Store the operator's checked points on the same local picture, never a copy.
 const shared=f=>f?.photoId?D.frames.find(x=>x.id===f.photoId&&x.countBoxes&&Casebook.of(x)==='field'):null
 function checked(f){
  const c=f?.check01
  if(!c)return ''
  return `<div class="scopeBar">人工核对　原始 ${c.raw} 人 · 核对后 ${c.n} 人 · ${clock(c.at)}</div>`
 }
 function links01(f){
  const x=shared(f)
  if(!x)return ''
  return checked(x)+`<div class="actions">${btn('同图分析','inspect:'+x.id)}${btn('保存核对','save01:0')}</div>`+Casebook.links(x,1)
 }
 function open01(id){
  const x=byId(id)
  if(!x?.countBoxes||!x.src||Casebook.of(x)!=='field'||!liveUnit(1)||deskBusy)throw Error('原图已不可用')
  const last=captureGroup()
  clearCounter();deskPrevious=last;Casebook.show(x)
  const p=D.prefs[x.cam],c=x.check01,zone=c?.zone||p,full=!(x.zoom>1)
  deskRegion=full||c?[...zone.roi]:freshZone();deskArea=c?zone.area:full&&p.calibrated?p.area:0
  deskLimits=[...zone.limits];deskGate=zone.gate;gateDir=zone.dir||0
  deskCam=x.cam;deskShots=[{photoId:x.id,t:x.t,src:x.src,w:x.w,h:x.h,ms:x.ms,kind:x.kind||'导入图片',
   boxes:[...(c?.boxes||x.countBoxes)],automatic:c?.edited?[...x.countBoxes]:undefined,
   ref:c?.ref,views:c?.views,precise:x.precise,computeMs:x.computeMs,joint:x.joint,posted:Casebook.forFrame(x,1)?.id||0}]
  tab=1;measuring=true;fallMode=false;focusId=null;reportContext=null
  render();scrollTo(0,0)
 }
 function zone01(){
  return {area:deskArea,calibrated:deskArea>0,limits:[...deskLimits],gate:deskGate,dir:gateDir,roi:[...deskRegion]}
 }
 async function linkZone(f,settings){
  const x=shared(f)
  if(!x||x.zoom>1)return
  const p=D.prefs[x.cam],source=D
  D.prefs[x.cam]={...p,...settings,area:settings.area||p.area}
  try{await persist()}catch(e){source.prefs[x.cam]=p;throw e}
 }
 async function save01(post){
  const f=deskCurrent(),x=shared(f)
  if(!x||deskBusy||!liveUnit(1))throw Error('请重新核对图片')
  if(+post&&!$('#postAllowed')?.checked)throw Error('请确认授权')
  const recent=Casebook.forFrame(x,1)
  if(recent&&(recent.ticket||recent.shared||recent.state!==0))throw Error('已交接或复核，请在原记录中补充')
  const last=x.check01,prior=D.next,db=D
  const zone=zone01(),n=countNow(f),raw=Review01.original(f)
  let fresh
  deskBusy=true
  try{
   x.check01={at:Date.now(),boxes:structuredClone(f.boxes),edited:!!f.automatic,views:f.views,ref:f.ref,n,raw,zone}
   if(+post&&!recent){
    const val=zone.area?Logic.levels[Series01.level(n,zone.area,zone.limits)]+'提示':'人数核查'
    fresh=record(1,x,val+' · '+n+' 人 · 原始 '+raw+' 人',[x.id],'check-'+x.id,{rules:zone,manual:true})
    if(!fresh)throw Error('原图已提交')
   }
   await persist()
   f.posted=(fresh||recent)?.id||0
   pop.close();showCounter();toast(fresh?'已送值班中心':'核对已保存')
  }catch(e){
   if(last)x.check01=last;else delete x.check01
   if(fresh){db.events=db.events.filter(z=>z!==fresh);db.next=prior}
   throw e
  }finally{deskBusy=false}
 }
 function all(){
  dialog('业务状态',units.map(n=>btn(`${pad(n)}　${named(n)}　${liveUnit(n)?'可用':'维护'}`,'unit:'+n)).join(''))
 }
 Object.assign(handlers,{
  hub:k=>setup(+k),setup15:k=>setup(+k,true),launch15:launch,open01,save01,
  report15:manual,send15:send,review15:id=>{pop.close();handlers.choose(id)},units15:all
 })
 return {enter,setup,point,method,launcher,toolbar,empty,manualAction,imported,attach,closed,transferred,update,mark,links01,checked,linkZone,shared}
})()
