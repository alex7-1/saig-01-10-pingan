'use strict'
// Exactly one reduced still per request. No video, audio, image name or EXIF in transport.
const IntegratedVision=(()=>{
 const summary=j=>({fineCount:j.fineCount,density:j.density,body:j.body,matched:j.matched,extra:j.extra,passes:j.passes,prompts16:j.prompts16,uncertain:!!j.uncertain})
 async function ready(online){
  if(online){
   if(!countOnline())throw Error('已选本机，请重新打开')
   return
  }
  await prepareCount(true)
  await Detector.init(false)
  if(!webData.sizes.VIS||!window.WORDS.平躺)throw Error('缺少动作模型，请重新打开')
 }
 async function inspect(cv,online=false,validFrame=()=>true,outfit=false){
  const before=performance.now(),fingerprint=await fpImage(cv)
  let raw,vec,j,ctx=null
  if(online){
   if(!validFrame())throw Error('已取消')
   j=await CounterHost.run(cv,true,validFrame,outfit)
   ctx=j.scene;raw=ctx.raw;vec=ctx.vec;delete j.scene
  }else{
   const early=typeof ScenePool16!=='undefined'&&ScenePool16.ready?Detector.embed(cv).catch(()=>null):null
   raw=await Detector.scan(cv)
   j=await JoinPeople.scan(cv,raw)
   vec=await early||await Detector.embed(cv)
  }
  if(vec?.length!==512)throw Error('动作分析未就绪')
  const boxes=Precision15.road(RoadVision.consolidate(raw,j.roads||[]),j.fine),m=Detector.meaning(vec)
  addColours(cv,boxes,m)
  const scene={w:cv.width,h:cv.height,boxes,m,vec,fingerprint,computeMs:j.computeMs,via:online?'site':'device'}
  scene.pose=FallRules.classify(scene)
  await focusAction(cv,scene,ctx)
  if(typeof Labels15!=='undefined')await Labels15.locate(cv,scene,ctx,outfit)
  await ReviewSignals.refine(cv,scene,0,!online,ctx?.crops)
  scene.ms=Math.ceil(performance.now()-before)
  return {scene,j}
 }
 return {ready,inspect,summary}
})()

// Keep a short in-memory image ring and a separate numeric history. Every saved
// still has one ID that can be used by several review entries and by both searches.
const SignalLog=(()=>{
 const relevant=[1,2,3,4,5,6,8]
 const topic=k=>+k===9?9:+k>=1&&+k<=8?+k:1
 function start(s){
  const hub=s.hub
  hub.batch=uid();hub.seq=[];hub.alerts=new Map();hub.pending=[]
  hub.current=null;hub.keyAt=0;hub.cache=[];hub.pinMemory=[];hub.pinSerial=0;hub.noteUntil=0
  hub.ids??=[];hub.samples??=0;hub.saved??=0;hub.retained??=new Set()
 }
 // A time-limited override lives only on the current camera object.
 // The next camera always starts with the point's original configuration.
 function rules(h){
  const p=h.preview?.rules||D.prefs[h.cam]
  return h.session08?{...p,...h.session08}:p
 }
 // Replay the exact 08 window of a retained picture. Reading the
 // historical window must not change the live point or another session.
 function recorded(f){
  const p=D.prefs[f.cam],s=f.live&&f.session08
  if(!s?.mask||!(f.t>=s.enabledAt)||!within(f.t,s.start,s.end))return p
  return {...p,mask:true,start:s.start,end:s.end,enabledAt:s.enabledAt,linger:s.linger??p.linger}
 }
 function compact(f){
  const {w,h,id,t,dt,cam,batch,live,zoom,fingerprint,boxes,countBoxes,pose,m,local15}=f
  return {w,h,id,t,dt,cam,batch,live,zoom,fingerprint,boxes,countBoxes,pose,m,local15}
 }
 function snapshot(a,p){
  const {traffic,road,downTime,maskTime,hints,group,fight,clocks}=a
  return {settings:JSON.stringify(p),traffic,road,downTime,maskTime,hints,group,fight,clocks}
 }
 function replay(f,a,p){
  const x=f.readout
  if(!x||x.settings!==JSON.stringify(p))return a
  const restored={...a,...x,...x.group,passed:x.road.passed,maxspeed:x.road.maxspeed}
  if(f.check01){
   restored.traffic=a.traffic
   restored.hints={...x.hints}
   if(a.hints[1])restored.hints[1]=a.hints[1];else delete restored.hints[1]
  }
  return restored
 }
 function decorate(f,a,seq){
  if(!f.live)return
  // Use real timestamps. The camera cadence is variable. A reading must span
  // at least two minutes before a forecast can be presented.
  if(seq.length>=3&&f.t-seq[0].t>=120000){
   const keep=seq.filter((_,i)=>i===seq.length-1||i%Math.max(1,Math.ceil(seq.length/11))===0)
   const {roi,gate,dir=0}=D.prefs[f.cam]
   a.traffic.trend=Series01.analyze(keep.map(x=>({boxes:x.countBoxes,t:x.t})),roi,{vertical:dir<2,reverse:!!(dir%2),percent:gate}).trend
  }else a.traffic.trend=null
  if(f.zoom>1){
   a.level=null
   for(const n of [1,2,5])delete a.hints[n]
  }
  for(const n of relevant)if(!liveUnit(n))delete a.hints[n]
 }
 function hints(h,f,a,marks){
  const rows=[]
  for(const n of relevant){
   const text=a.hints[n]
   const old=h.alerts.get(n)
   if(!text){
    if(old&&f.t-old.t>=3500)h.alerts.delete(n)
    continue
   }
   const kind=n===1?a.level:n===8?(a.dec.parcel?2:1):n===5?Number(text.includes('突增'))+2*Number(text.includes('围聚')):1
   const fresh=!old||n===2&&a.road.entered||n===1&&kind>old.kind||n===8&&kind!==old.kind||n===5&&!!(kind&~old.kind)
   const pins=marks.filter(m=>m.n===n&&m.triggered)
   const individual=[3,6,8].includes(n)&&pins.length>0
   const recent=individual?new Map([...(old?.recent||[])].filter(([,t])=>f.t-t<=6500)):null
   h.alerts.set(n,{kind:n===1?Math.max(old?.kind||0,kind):n===5?(old?.kind||0)|kind:kind,t:f.t,recent})
   if(!fresh&&!individual)continue
   if(!pins.length)rows.push({n,text,refs:trail(h,f,n,a)})
   else for(const pin of pins){
    if(individual){
     const retained=recent.has(pin.key)
     recent.set(pin.key,f.t)
     if(retained)continue
    }
    const message=pins.length>1?pin.text:text
    rows.push({n,text:message,refs:trail(h,f,n,a,pin),pin})
   }
  }
  return rows
 }
 function enqueue(h,fn){
  const job=(h.saving||Promise.resolve()).catch(()=>{}).then(fn)
  h.saving=job
  return job
 }
 function match(h,f,m){
  if(!m?.key)return null
  return D.events.find(e=>e.n===m.n&&e.live&&e.state===0&&!e.ticket&&!e.shared&&e.pin15?.key===m.key&&
    e.pin15.batch===f.batch&&e.cam===f.cam)
 }
 function trail(h,f,n,a,pin=null){
  const idx=h.seq.findIndex(x=>x.id===f.id),seq=idx<0?[f]:h.seq.slice(0,idx+1)
  const refs=n===4?seq.slice(-6):n===2?seq.slice(-3):n===3?seq.filter(x=>x.t>=f.t-(pin?.seconds??a.downTime)*1000):
   n===8&&pin?.kind!=='parcel'&&a.maskTime?seq.filter(x=>x.t>=f.t-(pin?.seconds??a.maskTime)*1000):n===5?[seq[a.group.low],seq[a.group.first],...seq.slice(-3)]:[f]
  return [...new Set(refs.filter(x=>x?.src))]
 }
 async function write(s,h,f,rows=[],manual=false,claim=null){
  const sequence=h.batch
  return enqueue(h,async()=>{
   if(s.cancelled&&!claim||h.batch!==sequence||sequence!==f.batch||D!==h.db){
    if(claim)throw Error('画面已变，请重新点选')
    return
   }
   if(claim&&!liveUnit(claim.n))throw Error('业务维护中')
   const picked=claim?match(h,f,claim):null
   if(picked?.work15)return picked
   const pending=h.pending.map(x=>({...x})),extras=[],prior=D.next,ne=D.events.length,nf=D.frames.length
   const tails=pending.filter(x=>x.left&&x.e.state===0&&!x.e.refs.includes(f.id)&&f.t>x.t)
   const keep=picked?[f]:[f,...rows.flatMap(r=>r.refs)]
   const pictures=[...new Map(keep.map(x=>[x.id,x])).values()].filter(x=>!h.retained.has(x.id))
   if(pictures.some(x=>!x.src))throw Error('证据图已过期，请重新定格')
   if(h.saved+pictures.length>100)throw Error('本次已留足关键图，已安全关闭')
   const changed=new Map()
   const remember=e=>{if(!changed.has(e))changed.set(e,{...e,refs:[...e.refs]})}
   let ticket=picked
   try{
    for(const x of pictures)D.frames.push({...x})
    for(const t of tails){remember(t.e);t.e.refs.push(f.id);t.left--;t.t=f.t}
    for(const {n,text,refs,pin} of rows){
     if(picked)continue
     const earlier=pin&&!claim?match(h,f,pin):null
     if(earlier?.work15&&earlier.manual&&!earlier.follow15){
      remember(earlier)
      earlier.follow15={at:f.t,fid:f.id,text}
      if(n!==4)earlier.refs=[...new Set([...earlier.refs,...refs.map(x=>x.id)])]
      continue
     }
     const mark=pin?{pin15:{...Labels15.summary(pin),batch:f.batch}}:{}
     const e=record(n,f,text,refs.map(x=>x.id),'live-'+f.id+(pin?'-'+pin.key:''),{live:true,...mark,...(claim?{manual:true}:{})})
     if(!e)continue
     extras.push(e)
     if(claim)ticket=e
     if(n===4)pending.push({e,t:f.t,left:5})
    }
    if(claim){
     if(!ticket)throw Error('请回到原工单')
     remember(ticket)
     ticket.work15={...Labels15.summary(claim),fid:f.id,at:Date.now(),seat:activeName}
     if(ticket.n!==4&&!ticket.refs.includes(f.id))ticket.refs.push(f.id)
    }
    if(pictures.length||extras.length||tails.length||changed.size)await persist()
   }catch(e){
    for(const [row,prior] of changed){
     for(const k of Object.keys(row))if(!Object.hasOwn(prior,k))delete row[k]
     Object.assign(row,prior)
    }
    D.frames.length=nf;D.events.splice(0,D.events.length-ne);D.next=prior
    throw e
   }
   for(const x of pictures)h.retained.add(x.id)
   h.saved+=pictures.length
   h.ids.unshift(...extras.map(x=>x.id))
   h.lastId=f.id
   if(h.batch===sequence)h.pending=pending.filter(x=>x.left>0&&x.e.state===0)
   if(manual)h.keyAt=f.t
   return claim?ticket:extras
  })
 }
 function claim(s,current,mark){
  const h=s.hub
  if(s.cancelled||h.preview||D!==h.db||!current?.marks?.includes(mark)||current.f.batch!==h.batch)
   throw Error('画面已变，请重新点选')
  const {f,a}=current
  const refs=trail(h,f,mark.n,a,mark)
  return write(s,h,f,[{n:mark.n,text:'人工点选 · '+mark.text,refs,pin:mark}],false,mark)
 }
 async function observe(s,scene,photo,j,jump){
  const h=s.hub
  if(jump)start(s)
  const p=rules(h),old=h.seq.at(-1),enabled=!!(p.mask&&within(photo.t,p.start,p.end)&&liveUnit(8))
  const same=old?.fingerprint===scene.fingerprint&&!h.changed08&&h.enabled08===enabled
  h.enabled08=enabled;h.changed08=false
  const session=h.session08
  const f={...scene,id:uid(),batch:h.batch,source:0,cam:h.cam,live:true,title:s.zoom===1?'综合取景':'局部取景',zoom:s.zoom,
   src:photo.src,t:photo.t,dt:old?Math.round(photo.t-old.t)/1000:0,ms:photo.ms,kind:photo.kind,countBoxes:photo.boxes,joint:photo.joint,precise:photo.precise}
  if(session)f.session08={...session,linger:p.linger}
  if(same){
   if(h.current){h.current.repeat=true;photo.photoId=h.current.f.id}
   return h.current
  }
  photo.photoId=f.id
  h.samples++;h.seq.push(f)
  if(h.seq.length>18){
   const x=h.seq.length-19,old=h.seq[x]
   if(old.src)h.seq[x]={...compact(old),joint:{uncertain:old.joint?.uncertain}}
  }
  const a=analyze(f,h.seq,false,p)
  decorate(f,a,h.seq)
  f.readout=snapshot(a,p)
  const marks=typeof Labels15==='undefined'?[]:Labels15.assign(h,f,Labels15.pickup(f,a,p))
  // A frozen image must retain its own region keys even when the most
  // recent camera sample is no longer available.
  if(marks.length)f.pins15=marks.map(Labels15.summary)
  const rows=hints(h,f,a,marks)
  const due=h.interval>0&&f.t-h.keyAt>=1000*h.interval
  const current={f,a,marks,values:ReviewSignals.now(f,a,p)}
  if(h.preview){
   // A rehearsal uses the real recognition and time rules in an isolated
   // image sequence, without changing the shift, its settings or its inbox.
   h.preview.events.push(...rows.map(r=>({n:r.n,text:r.text,t:f.t,refs:r.refs.map(x=>x.id)})))
  }else if(rows.length||h.pending.length||due){
   const added=await write(s,h,f,rows,due)
   if(added?.length)h.newest=added[0]
  }
  if(h.batch===f.batch && !s.cancelled && session===h.session08)h.current=current
  return current
 }
 return {start,observe,write,replay,topic,claim,match,rules,recorded}
})()
