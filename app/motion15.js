'use strict'
// Motion evidence is bounded to one stationary view. Only geometry and intervals are compared.
const Motion15=(()=>{
 const ok=(x,y,max)=>x&&y&&x.batch===y.batch&&x.cam===y.cam&&y.t>x.t&&y.t-x.t<=max&&
   (!x.fingerprint||x.fingerprint!==y.fingerprint)&&(!x.w||!x.h||Math.abs(x.w*y.h/(y.w*x.h)-1)<.05)
 const area=b=>Math.max(1e-7,(b.r-b.l)*(b.b-b.t))
 const middle=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
 const at=(b,r)=>Logic.inside(b,r)
 const inside=(b,r,prior)=>{
  const d=Math.min(.012,(r[2]-r[0])*.13,(r[3]-r[1])*.13)
  return prior?at(b,[r[0]-d,r[1]-d,r[2]+d,r[3]+d]):at(b,[r[0]+d,r[1]+d,r[2]-d,r[3]-d])
 }
 const roadState=new WeakMap(),groupState=new WeakMap()
 const freshLive=f=>f.live&&!f.readout
 function traffic(frames,p){
  const cur=frames.at(-1),prev=frames.at(-2),gate={vertical:(p.dir||0)<2,reverse:!!(p.dir%2),percent:p.gate}
  const boxes=x=>x.check01?.boxes||x.countBoxes||people(x)
  if(freshLive(cur)&&prev?.readout?.settings===JSON.stringify(p)&&prev.readout.traffic.counts.length===frames.length-1){
   const a=prev.readout.traffic
   const b=Logic.summarize([{boxes:boxes(prev)},{boxes:boxes(cur)}],p.roi,gate,cur.dt)
   return {counts:[...a.counts,b.counts[1]],enter:a.enter+b.enter,leave:a.leave+b.leave,trend:null}
  }
  return Logic.summarize(frames.map(x=>({boxes:boxes(x)})),p.roi,gate,cur.dt)
 }
 function road(frames,p){
  let active=[],left=0,right=0,entered=0,exited=0,maxspeed=0,arrows=[],totalIn=0,totalOut=0,arrivals=[],fastest=null
  const side=b=>b.x<p.gate/100-.01?-1:b.x>p.gate/100+.01?1:0
  const last=frames.at(-1),prev=frames.at(-2),memory=freshLive(last)&&roadState.get(prev)
  let start=0
  if(memory&&memory.size===frames.length-1&&prev.readout?.settings===JSON.stringify(p)){
   ;({active,left,right,totalIn,totalOut}=memory)
   start=memory.size
  }
  for(let i=start;i<frames.length;i++){
   const f=frames[i]
   entered=exited=maxspeed=0;arrows=[];arrivals=[];fastest=null
   const boxes=wheels(f),pairs=[],used=new Set(),matched=new Set()
   if(!ok(frames[i-1],f,5000))active=[]
   for(const a of active)for(const b of boxes){
    if(a.b.cls!==b.cls)continue
    const ratio=area(a.b)/area(b)
    if(ratio>3.5||ratio<.29||Math.abs(a.b.y-b.y)>.25||middle(a.b,b)>.48)continue
    const gap=Math.min(2,(f.t-a.t)/Math.max(1,a.dt))
    const dx=b.x-a.b.x-(a.dx||0)*gap,dy=b.y-a.b.y-(a.dy||0)*gap
    pairs.push({a,b,cost:dx*dx+dy*dy*1.6+.012*Math.abs(Math.log(ratio))})
   }
   for(const {a,b} of pairs.sort((a,b)=>a.cost-b.cost)){
    if(used.has(a)||matched.has(b))continue
    used.add(a);matched.add(b)
    const old=a.b,dt=(f.t-a.t)/1000,dx=b.x-old.x,dy=b.y-old.y
    const next=side(b)
    if(next&&a.side&&a.side!==next&&a.lastCross!==next){
     if(next===1)right++;else left++
     a.lastCross=next
    }
    const now=inside(b,p.noGo,a.zone)
    if(!a.zone&&now){entered++;totalIn++;arrivals.push(rect(b))}
    if(a.zone&&!now){exited++;totalOut++}
    if(Math.hypot(dx,dy)>.015)arrows.push([old.x,old.y,b.x,b.y])
    if(bike(b)&&at(b,p.walk)&&dt>0&&dt<=3&&Math.abs(dx)>.018){
     const x0=Math.min(old.x,b.x)-.24,x1=Math.max(old.x,b.x)+.24
     const nearby=people(f).filter(v=>at(v,p.walk)&&v.x>=x0&&v.x<=x1&&Math.abs(v.y-b.y)<=.28&&
       !(Math.abs(v.x-b.x)<(b.r-b.l)*.42&&v.y<=b.b&&v.y>=b.t-.06))
     const speed=Math.abs(dx)*p.span*3.6/dt
     if(nearby.length>=2&&speed>maxspeed){maxspeed=speed;fastest=rect(b)}
    }
    Object.assign(a,{b,t:f.t,i,dt:f.t-a.t,dx,dy,zone:now,side:next||a.side})
   }
   active=active.filter(a=>i-a.i<=1&&f.t-a.t<2200)
   for(const b of boxes)if(!matched.has(b))active.push({b,t:f.t,i,dt:1000,zone:at(b,p.noGo),side:side(b)})
  }
  if(freshLive(last))roadState.set(last,{active:active.map(a=>({...a})),left,right,totalIn,totalOut,size:frames.length})
  return {left,right,passed:left+right,entered,exited,totalIn,totalOut,maxspeed,arrows,arrivals,fastest}
 }
 // Activity is evaluated inside the selected polygon's rectangular bounds. Crowd and warning thresholds are distinct.
 function cluster(xs,p){
  if(xs.length<p.min)return null
  const w=Math.max(.16,p.roi[2]-p.roi[0]),h=Math.max(.16,p.roi[3]-p.roi[1])
  const radius=Math.min(.25,Math.max(.13,Math.sqrt(w*h)*.24))
  const distance=(x,y)=>Math.hypot(x.x-y.x,(x.y-y.y)*1.12)
  let core=[]
  for(const x of xs){
   const pts=xs.filter(y=>distance(x,y)<=radius)
   if(pts.length>core.length)core=pts
  }
  if(core.length<p.min)return null
  const center=key=>core.reduce((v,b)=>v+b[key],0)/core.length
  const x=center('x'),y=center('y')
  let xx=0,xy=0,yy=0
  for(const b of core){xx+=(b.x-x)**2;yy+=(b.y-y)**2;xy+=(b.x-x)*(b.y-y)}
  const thin=xx*yy-xy*xy<.024*(xx+yy)**2
  if(thin&&p.min>=4)return null
  return {x,y,points:core}
 }
 function retained(old,now,p){
  if(!old||!now||middle(old,now)>.08)return false
  const used=new Set()
  for(const x of old.points){
   let best=null,loss=.07
   for(const y of now.points){
    const d=middle(x,y)
    if(d<loss&&!used.has(y)){best=y;loss=d}
   }
   if(best)used.add(best)
  }
  return used.size>=Math.ceil(.60*Math.min(old.points.length,now.points.length))&&used.size>=Math.ceil(.6*p.min)
 }
 function crowd(frames,p){
  const cur=frames.at(-1),muted=x=>p.exclude&&within(x.t,p.from,p.to)
  const key=JSON.stringify([p.roi,p.white,p.min])
  const filtered=frames.map(x=>{
   const boxes=x.check01?.boxes||x.countBoxes||x.boxes
   const saved=x.live&&groupState.get(boxes)
   if(saved?.key===key)return saved
   const value={key,points:(x.check01?.boxes||x.countBoxes||people(x)).filter(b=>at(b,p.roi)&&!(p.white&&at(b,p.white)))}
   if(x.live)groupState.set(boxes,value)
   return value
  })
  const counts=filtered.map(xs=>xs.points.length)
  const coreAt=i=>{
   const x=filtered[i]
   if(!('core' in x))x.core=cluster(x.points,p)
   return x.core
  }
  const last=frames.length-1,window=cur.t-p.period*1000
  let first=last,low=last,held=0,count=0,from=last
  const interval=Math.min(90000,Math.max(6500,p.dwell*500))
  for(let i=last;i>0;i--){
   if(!ok(frames[i-1],frames[i],interval)||muted(frames[i-1])||frames[i-1].t<window)break
   from=i-1
   if(counts[i-1]<counts[low])low=i-1
  }
  let delta=counts[last]-counts[low],pendingRise=0
  // The before and after windows must be disjoint. A single undercount or
  // a single surge gives no sustained rise. A noisy pair needs one more image.
  // A fast sequence of imported stills is one visit to the same scene.
  // A single obstruction or one high count should not open a review item.
  // Keep the original comparison for sparsely timed observations.
  const burst=!cur.live&&cur.via&&!cur.sample&&last>from&&cur.t-frames[last-1].t<=6500
  if(cur.live||burst){
   const noisy=cur.joint?.uncertain&&frames[last-1]?.joint?.uncertain
   function increase(length){
    const high=Math.min(...counts.slice(-length))
    let base=high,index=last
    for(let i=last-length;i>from;i--){
     const a=counts[i-1],b=counts[i],pair=Math.max(a,b)
     if(pair>=base||Math.abs(a-b)>Math.max(1,pair*.12))continue
     // Avoid treating a sudden loss of visible people as a new low.
     if(burst&&i-2>=from&&counts[i-2]-pair>=p.rise)continue
     base=pair;index=a===pair?i-1:i
    }
    return {gain:high-base,index}
   }
   const stable=increase(noisy?3:2)
   low=stable.index;delta=stable.gain
   // Two uncertain high readings can invite a human check. Never let
   // them relax the three-reading rule used to create an automatic event.
   if(noisy&&delta<p.rise&&!muted(cur)){
    const early=increase(2)
    if(early.gain>=p.rise){pendingRise=early.gain;low=early.index}
   }
   if(burst&&delta<p.rise&&!pendingRise&&!muted(cur)){
    // Leave a possible increase available for a human even with two images.
    const early=increase(1),start=counts[last]-counts[from]
    if(early.gain>=p.rise){pendingRise=early.gain;low=early.index}
    else if(start>=p.rise){pendingRise=start;low=from}
   }
  }
  let core=coreAt(last)
  const anchor=core
  if(core&&!muted(cur)){
   count=core.points.length
   for(let i=last;i>0;i--){
    if(!ok(frames[i-1],frames[i],interval)||muted(frames[i-1]))break
    const prev=coreAt(i-1)
    if(!retained(prev,core,p)||middle(prev,anchor)>.105)break
    first=i-1;core=prev
   }
   if(last-first>=2)held=(cur.t-frames[first].t)/1000
  }
  return {counts,delta:muted(cur)?0:delta,pendingRise,held,groupSize:count,muted:muted(cur),first,low}
 }
 function mask(frames,p,origin=null){
  const f=frames.at(-1),valid=x=>(!x.live||x.t>=(p.enabledAt||0))&&within(x.t,p.start,p.end)&&evaluateFrame(x).mask
  if(!p.mask||!valid(f))return 0
  const actor=g=>{
   const all=people(g).filter(x=>x.score>=.24).sort((a,b)=>area(b)-area(a))
   if(g.local15?.cover){
    const choices=origin&&g.local15.all?.cover?.map(o=>o.r)
    const r=choices?.length?choices.sort((a,b)=>Labels15.near(a,origin)-Labels15.near(b,origin))[0]:g.local15.cover
    return all.find(b=>Labels15.near(rect(b),r)<.01)
   }
   return all[1]&&area(all[1])>area(all[0])*.28?null:all[0]
  }
  const cur=actor(f)
  if(!cur)return 0
  let first=f,b=cur
  for(let i=frames.length-2;i>=0;i--){
   const x=frames[i],a=actor(x)
   if(!ok(x,first,6500)||!valid(x)||!a||!FallRules.nearby(a,b)||!FallRules.nearby(a,cur)||area(a)/area(cur)<.42||area(a)/area(cur)>2.4)break
   b=a;first=x
  }
  return (f.t-first.t)/1000
 }
 function conflict(frames){
  const f=frames.at(-1),recent=frames.slice(-3)
  if(!evaluateFrame(f).fight)return {active:false,hits:0}
  let hits=1
  for(let i=recent.length-2;i>=0;i--){
   if(!ok(recent[i],recent[i+1],4000))break
   if(evaluateFrame(recent[i]).fight)hits++
  }
  return {active:hits>=2,hits}
 }
 return {road,traffic,crowd,cluster,mask,conflict,ok}
})()
