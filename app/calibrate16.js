'use strict'
// Score line-of-sight evidence for a box. Only anonymous geometry, votes,
// and relative model strengths. No time, location, user, image or device IDs.
const Calibrate16=(()=>{
 const family=c=>c===0?0:c===1?1:[2,3,5,7].includes(c)?2:-1
 const area=a=>(a.r-a.l)*(a.b-a.t)
 function inter(a,b){
  return Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t))
 }
 function iou(a,b){
  const v=inter(a,b)
  return v/(area(a)+area(b)-v||1)
 }
 function input(rows){
  const out=[]
  for(const [cls,l,t,r,b,score] of rows||[]){
   const type=family(cls)
   if(type<0||r-l<.0005||b-t<.0005)continue
   const c={cls,l,t,r,b,score,type}
   if(out.some(a=>a.type===type&&iou(a,c)>.64))continue
   out.push(c)
  }
  return out
 }
 function merge(a,b){
  const best=!a?b:!b?a:a.score>=b.score?a:b
  const p={...best}
  if(a&&b){
   for(const k of ['l','t','r','b'])p[k]=(a.score*a[k]+b.score*b[k])/(a.score+b.score)
   p.score=(a.score+b.score)/2
   p.agree16=true
  }else if(!a)p.zoom=true
  p.x=(p.l+p.r)/2;p.y=p.b
  return {a,b,p}
 }
 function match(raw,zoom){
  const u=input(raw),v=input(zoom),used=new Set(),pairs=[],out=[]
  for(const a of u)for(const b of v)if(a.type===b.type){
   const f=iou(a,b)
   if(f>=.28)pairs.push({a,b,k:f+.2*Math.min(a.score,b.score)})
  }
  for(const {a,b} of pairs.sort((u,v)=>v.k-u.k)){
   if(used.has(a)||used.has(b))continue
   used.add(a);used.add(b);out.push(merge(a,b))
  }
  for(const a of u)if(!used.has(a))out.push(merge(a,null))
  for(const b of v)if(!used.has(b))out.push(merge(null,b))
  return out.sort((a,b)=>b.p.score-a.p.score)
 }
 function features(j){
  const all=match(j.raw,j.zoom)
  const heights=[[],[],[]],qty=[0,0,0],max=[0,0,0]
  for(const {p:o} of all){
   if(o.score>=.3)heights[o.type].push(o.b-o.t)
   max[o.type]=Math.max(max[o.type],o.score)
   qty[o.type]++
  }
  const meds=heights.map(a=>a.sort((x,y)=>x-y)[a.length>>1]||0)
  const votes=[...(j.base||[]),...(j.weak||[])].filter(o=>o.source!=='head')
  for(const q of all){
   const {a,b,p}=q,w=p.r-p.l,h=p.b-p.t,k=p.type,s=p.score
   const l=a?.score||0,r=b?.score||0
   let near=0,over=0,covered=0,covering=0,strong=0,head=0,anchor=0
   let vote=0,ratio=0,body=0,high=0,nearby=0,adjacent=0,above=0
   let cap,ref
   for(const {p:o} of all){
    if(o===p)continue
    if(o.type!==k){
     if(o.score>.32){
      adjacent=Math.max(adjacent,inter(o,p)/area(p))
      if(p.t>=o.t&&p.b<o.b)above=Math.max(above,inter(o,p)/area(p))
     }
     continue
    }
    const v=iou(p,o)
    over=Math.max(over,v)
    if(o.score>s){
     covered=Math.max(covered,inter(o,p)/area(p))
     covering=Math.max(covering,inter(o,p)/area(o))
     strong=Math.max(strong,v)
    }
    const d=Math.hypot((o.x-p.x)/w,(o.t-p.t)/h)
    if(d<2&&o.score>.25)nearby++
    if(d<3&&o.score>.36)near=Math.max(near,o.score/(.6+d))
   }
   if(k===0){
    for(const o of votes){
     const u=iou(p,o)
     if(u>.3)body=Math.max(body,o.score)
     if(u*o.score>vote){vote=u*o.score;ref=o}
     if(u>ratio)ratio=u
     if(o.cap&&u>.25)high=Math.max(high,o.cap.score)
    }
    for(const [x,y,t,v,c] of j.heads||[]){
     if(!(t>0&&v>0)||Math.abs(x-p.x)>w*.63||y<p.t-h*.07||y>p.t+h*.52)continue
     head=Math.max(head,c)
     const evidence=c/(1+Math.abs(x-p.x)/w+Math.abs((y-p.t)/h-.12)*2+Math.max(0,v/h-.3)*2)
     if(evidence>anchor){anchor=evidence;cap={x,y,w:t,h:v,score:c}}
    }
   }
   q.ref=ref;q.cap=cap
   q.f=[k,p.cls,s,l,r,Math.max(l,r),Math.min(l,r),a&&b?iou(a,b):0,
    +(a&&b&&a.cls===b.cls||false),w,h,w/h,w*h,p.t,p.b,
    Math.min(p.l,1-p.r,p.t,1-p.b),Math.min(p.l,1-p.r),
    qty[k],heights[k].length,max[k],meds[k],h/(meds[k]+.001),s-max[k],
    over,strong,covered,covering,near,nearby,adjacent,above,
    vote,ratio,body,high,head,anchor,+!!j.zoom,+!!j.passes]
  }
  return all
 }
 function probability(f,m){
  let x=m.bias
  for(const t of m.trees){
   let i=0
   while(t[i].length>1){
    const [k,v,l,r]=t[i]
    i=f[k]<=v?l:r
   }
   x+=t[i][0]
  }
  return 1/(1+Math.exp(-x))
 }
 function candidates(row,model){
  const all=features(row)
  for(const q of all)q.prob=probability(q.f,model)
  const accepted=[]
  for(const q of all.sort((a,b)=>b.prob-a.prob)){
   if(accepted.some(a=>a.p.type===q.p.type&&iou(a.p,q.p)>.58))continue
   accepted.push(q)
  }
  return accepted
 }
 function nearWindow(p,objects){
  // A geometric ambiguity only. It can be a reflection, a printed
  // image, someone aboard, or a real pedestrian in front of a vehicle.
  return objects.some(({p:o,prob})=>{
   if(![2,5,7].includes(o.cls)||o.score<.61||prob<.75)return false
   const w=o.r-o.l,h=o.b-o.t
   return p.l>=o.l+.022*w&&p.r<=o.r-.022*w&&p.t>=o.t+.042*h&&p.b<=o.t+.8*h&&
     p.r-p.l<=w*.32&&p.b-p.t<=h*.36&&(p.b<o.t+.64*h||p.b-p.t<h*.23)
  })
 }
 function select(original,objects,model,duplicate){
  const votes=objects.filter(q=>q.p.type===0)
  for(const q of votes)q.count=probability(q.f,model)
  const n=original.length
  const support=votes.filter(q=>q.count>.42).length
  const expected=votes.reduce((s,q)=>s+q.count,0)
  const prompts=[],removed=[],extra=[]
  const desired=Math.round(.22*n+.78*expected)
  const aim=n>30||support<5||n>votes.length*1.3&&original.some(p=>p.source==='head')?n:desired
  if(aim<n){
   const ranked=original.map(b=>{
    let fit=0,val=0
    for(const q of votes){
     const u=iou(b,q.p)
     if(u>.3&&u>fit){fit=u;val=q.count}
    }
    return {b,val:fit?val:b.score}
   }).filter(({b,val})=>b.source!=='head'&&b.score<.62&&val<.63&&!(b.cap?.score>.54))
   for(const {b} of ranked.sort((a,b)=>a.val-b.val).slice(0,n-aim)){
    removed.push(b)
    prompts.push({x:(b.l+b.r)/2,y:b.t+.14*(b.b-b.t),review16:true})
   }
  }else if(aim>n){
   for(const q of votes.sort((a,b)=>b.count-a.count)){
    if(extra.length>=aim-n||q.count<.2)break
    const {p,ref}=q
    if(p.score<.19||p.score<.255&&q.count<.3||nearWindow(p,objects))continue
    const cap=q.cap?.score>.34?q.cap:null
    const b={...p,source:cap?'both':'body',cap,support:ref?.score,confirmed16:true}
    if(original.concat(extra).some(a=>iou(a,b)>.36||duplicate(a,b,true)))continue
    extra.push(b)
   }
  }
  const picked=original.filter(q=>!removed.includes(q)).concat(extra)
  const boxes=picked.map(b=>nearWindow(b,objects)?{...b,window16:true}:b)
  return {boxes,removed,extra,prompts,flagged:boxes.some(b=>b.window16)}
 }
 function revise(j,input,models,duplicate){
  const pool=candidates(input,models.road)
  const {boxes,removed,extra,prompts,flagged}=select(j.boxes,pool,models.people,duplicate)
  // Preserve all accepted road detections. Add a weak detection only
  // if independent location/scale evidence supports it. A motorbike and
  // bicycle at the same place must never become two vehicles.
  const fine=j.fine.slice()
  const known=fine.filter(o=>family(o.cls)>0&&(o.checked16||o.score>=(o.cls===1?.36:.4)))
  for(const q of pool){
   const b=q.p
   if(b.type===0||q.prob<(b.type===1?.325:.5)||b.score<.19)continue
   if(known.some(o=>iou(o,b)>.39))continue
   const c={...b,checked16:true}
   known.push(c);fine.push(c)
  }
  if(!removed.length&&!extra.length&&!flagged&&j.fine.length===fine.length)return j
  const notes=[...prompts,...(j.prompts16||[])].slice(0,8)
  const body=boxes.filter(b=>b.source!=='head').length
  return {...j,boxes,fine,body,extra:boxes.length-body,matched:boxes.filter(b=>b.source==='both').length,
   prompts16:notes,weak13:[...(j.weak13||[]),...removed],uncertain:!!(j.uncertain||removed.length||extra.length||flagged)}
 }
 return {features,probability,candidates,iou,select,nearWindow,revise}
})()
