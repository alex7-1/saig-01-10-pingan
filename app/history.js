'use strict'
const Series01=(()=>{
 // Exact base-ten comparison, including equality on a configured boundary.
 function decimal(n){
  const [m,e='0']=String(n).toLowerCase().split('e'),[a,b='']=m.split('.')
  return [BigInt(a+b),Number(e)-b.length]
 }
 function level(n,area,limits){
  if(!Number.isFinite(area)||area<=0)return null
  const [a,e]=decimal(area)
  return limits.filter(limit=>{
   const [l,k]=decimal(limit),exp=k+e
   return BigInt(n)*10n**BigInt(Math.max(-exp,0))>=a*l*10n**BigInt(Math.max(exp,0))
  }).length
 }
 function median(a){
  const s=[...a].sort((x,y)=>x-y),m=s.length>>1
  return s.length%2?s[m]:(s[m-1]+s[m])*.5
 }
 // Fit the median pair slope, less sensitive to one unusually high/low detection.
 function predict(vals,times){
  const rates=[]
  for(let i=0;i<vals.length;i++)for(let j=0;j<i;j++){
   const d=times[i]-times[j]
   if(d>0)rates.push((vals[i]-vals[j])/d)
  }
  const slope=median(rates),base=vals.at(-1)
  const next=Array.from({length:10},(_,i)=>Math.max(0,Math.round(base+slope*(i+1))))
  return {slope,next}
 }
 // Count crossings between neighboring stills with a one-to-one assignment.
 // Avoid matching people to head-only points when the reference position changes.
 function flow(a,b,region,gate){
  const axis=gate.vertical?'x':'y',line=Logic.gatePosition(region,gate),events=[]
  const prev=a.filter(x=>Logic.inside(x,region)),now=b.filter(x=>Logic.inside(x,region))
  const pairs=[]
  for(const x of prev)for(const y of now){
   if((x.source==='head')!==(y.source==='head'))continue
   const dx=x.x-y.x,dy=x.y-y.y,h=x.b-x.t,k=y.b-y.t
   if(Math.abs(dx)>.1||Math.abs(dy)>.12||Math.min(h,k)<.60*Math.max(h,k))continue
   pairs.push({x,y,cost:dx*dx+dy*dy+.3*(h-k)**2})
  }
  const used=new Set()
  for(const {x,y} of pairs.sort((u,v)=>u.cost-v.cost)){
   if(used.has(x)||used.has(y))continue
   used.add(x);used.add(y)
   const left=x[axis]<line
   if(left===(y[axis]<line)||Math.abs(x[axis]-y[axis])<.002)continue
   events.push({inward:left!==gate.reverse,x0:x.x,y0:x.y,x1:y.x,y1:y.y})
  }
  return events
 }
 function analyze(series,region,gate){
  const latest=series.at(-1).t,frames=series.slice(-12),times=series.map(f=>(f.t-latest)/60000)
  const counts=series.map(f=>f.boxes.filter(b=>Logic.inside(b,region)).length)
  const steps=series.map((f,i)=>i?flow(series[i-1].boxes,f.boxes,region,gate):[])
  const entered=steps.flat().filter(v=>v.inward).length
  const r={counts,enter:entered,leave:steps.flat().length-entered,times,steps,trend:null,errors:[]}
  r.reason=frames.length<3?'同机位至少拍 3 张。':latest-frames[0].t<120000?'观察不足 2 分钟。':frames.slice(1).some((f,i)=>f.t<=frames[i].t||f.t-frames[i].t>600000)?'间隔异常，请重新取图。':''
  if(!r.reason){
   const v=counts.slice(-12),t=times.slice(-12)
   r.trend=predict(v,t)
   for(let i=3;i<v.length;i++){
    if(t[i-1]-t[0]<2)continue
    const fit=predict(v.slice(0,i),t.slice(0,i))
    const prediction=Math.max(0,Math.round(v[i-1]+fit.slope*(t[i]-t[i-1])))
    r.errors.push(Math.abs(prediction-v[i]))
   }
   if(r.errors.length)r.mae=r.errors.reduce((s,x)=>s+x,0)/r.errors.length
  }
  return r
 }
 return {analyze,level}
})()
