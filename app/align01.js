'use strict'
// Only transient scene geometry. No face or appearance matching of people.
const ViewMatch01=(()=>{
 const sq=x=>x*x,dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
 function project(m,p){return {x:m[0]*p.x+m[1]*p.y+m[2],y:m[3]*p.x+m[4]*p.y+m[5]}}
 function area(a,b,c){return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)}
 function fit(a,b){
  // Least squares affine mapping from the new view to the primary view.
  let x=0,y=0,u=0,v=0
  for(let i=0;i<a.length;i++){x+=a[i].x;y+=a[i].y;u+=b[i].x;v+=b[i].y}
  const n=a.length;x/=n;y/=n;u/=n;v/=n
  let xx=0,yy=0,xy=0,xu=0,yu=0,xv=0,yv=0
  for(let i=0;i<n;i++){
   const X=a[i].x-x,Y=a[i].y-y,U=b[i].x-u,V=b[i].y-v
   xx+=X*X;yy+=Y*Y;xy+=X*Y;xu+=X*U;yu+=Y*U;xv+=X*V;yv+=Y*V
  }
  const d=xx*yy-xy*xy
  if(d<1e-6)return null
  const A=(xu*yy-yu*xy)/d,B=(yu*xx-xu*xy)/d,C=(xv*yy-yv*xy)/d,D=(yv*xx-xv*xy)/d
  if(![A,B,C,D].every(Number.isFinite)||A*D-B*C<.20||A*D-B*C>4||A<.26||D<.26||Math.abs(B)>.95||Math.abs(C)>.95||Math.max(A,D)>2.6)return null
  return [A,B,u-A*x-B*y,C,D,v-C*x-D*y]
 }
 function manual(base,extra){
  if(base.length!==3||extra.length!==3||Math.abs(area(...base))<.038||Math.abs(area(...extra))<.038)return null
  const m=fit(extra,base)
  return m?{m,manual:true,count:3}:null
 }
 function corners(im,boxes,s=352,limit=520){
  const cv=document.createElement('canvas');cv.width=cv.height=s
  const ctx=cv.getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingQuality='high';ctx.drawImage(im,0,0,s,s)
  const img=ctx.getImageData(0,0,s,s).data,g=new Float32Array(s*s),blocked=new Uint8Array(s*s)
  for(let i=0;i<g.length;i++)g[i]=(img[4*i]+img[4*i+1]*2+img[4*i+2])*.25
  for(const q of boxes){
   for(let y=Math.max(0,Math.floor(q.t*s)-2);y<Math.min(s,Math.ceil(q.b*s));y++)
    blocked.fill(1,y*s+Math.max(0,Math.floor(q.l*s)),y*s+Math.min(s,Math.ceil(q.r*s)))
  }
  const list=[]
  for(let y0=12;y0<s-11;y0+=10)for(let x0=12;x0<s-11;x0+=10){
   let score=970,x,y
   for(let j=y0;j<Math.min(y0+10,s-11);j++)for(let i=x0;i<Math.min(x0+10,s-11);i++){
    if(blocked[j*s+i])continue
    let xx=0,xy=0,yy=0
    for(let v=-2;v<=2;v+=2)for(let u=-2;u<=2;u+=2){
     const k=(j+v)*s+i+u,dx=g[k+1]-g[k-1],dy=g[k+s]-g[k-s]
     xx+=dx*dx;xy+=dx*dy;yy+=dy*dy
    }
    const q=xx+yy-Math.hypot(xx-yy,2*xy)
    if(q>score){score=q;x=i;y=j}
   }
   if(x==null)continue
   const desc=new Float32Array(49);let k=0,t=0
   for(let j=-9;j<=9;j+=3)for(let i=-9;i<=9;i+=3){
    const l=(y+j)*s+x+i
    desc[k]=(g[l]+g[l+1]+g[l+s]+g[l+s+1])*.25;t+=desc[k++]
   }
   let norm=0
   for(let i=0;i<49;i++){desc[i]-=t/49;norm+=sq(desc[i])}
   if(norm<200)continue
   norm=Math.sqrt(norm)
   for(let i=0;i<49;i++)desc[i]/=norm
   list.push({x:x/s,y:y/s,desc,score})
  }
  return list.sort((a,b)=>b.score-a.score).slice(0,limit)
 }
 // For a zoomed-in view, compare stationary background corners at multiple scales.
 // Require a coherent scale and translation with spatially distributed inliers.
 function magnified(wide,detail,reverse,large=false){
  if(wide.length<12)return null
  let best
  for(const s of large?[106,128,88,150]:[176,128,224,104,144,272,88]){
   const scale=s/(large?640:352)
   const small=corners(detail.im,detail.boxes,s),pairs=[],cells=new Map()
   if(small.length<8)continue
   for(const p of small){
    let best=1.1,next=1.1,dest
    for(const q of wide){
     const x=q.x-p.x*scale,y=q.y-p.y*scale
     if(x<-.08||y<-.08||x>1.08-scale||y>1.08-scale)continue
     let v=0
     for(let i=0;i<49&&v<next;i++)v+=sq(p.desc[i]-q.desc[i])
     if(v<best){next=best;best=v;dest=q}else if(v<next)next=v
    }
    if(!dest||best>.67||best>.94*next)continue
    const x=dest.x-p.x*scale,y=dest.y-p.y*scale,pair={p,q:dest,x,y,d:best}
    pairs.push(pair)
    const ix=Math.floor(x*25),iy=Math.floor(y*25)
    for(const i of [ix,ix+1])for(const j of [iy,iy+1]){
     const key=i+100*j
     if(!cells.has(key))cells.set(key,[])
     cells.get(key).push(pair)
    }
   }
   for(const group of [...cells.values()].sort((a,b)=>b.length-a.length).slice(0,4)){
    if(group.length<6)break
    if(group.length>32)group.sort((a,b)=>a.d-b.d).length=32
    for(let i=0;i<group.length-1;i++)for(let j=i+1;j<group.length;j++){
     const a=group[i],b=group[j],length=dist(a.p,b.p)
     if(length<.23)continue
     const z=dist(a.q,b.q)/length
     if(Math.abs(z-scale)>.16*scale)continue
     const tx=a.q.x-z*a.p.x,ty=a.q.y-z*a.p.y
     const near=pairs.filter(r=>Math.hypot(r.q.x-z*r.p.x-tx,r.q.y-z*r.p.y-ty)<.011)
     if(near.length<9||near.length<=(best?.count||0))continue
     const set=new Set(),use=[]
     for(const r of near.sort((a,b)=>a.d-b.d))if(!set.has(r.q)){set.add(r.q);use.push(r)}
     if(use.length<9||use.length<=(best?.count||0))continue
     if(new Set(use.map(r=>Math.floor(4*r.p.x)+4*Math.floor(4*r.p.y))).size<4)continue
     const avg=f=>use.reduce((v,r)=>v+f(r),0)/use.length
     const px=avg(r=>r.p.x),py=avg(r=>r.p.y),qx=avg(r=>r.q.x),qy=avg(r=>r.q.y)
     const variance=avg(r=>sq(r.p.x-px)+sq(r.p.y-py))
     if(variance<.033||avg(r=>sq(r.p.x-px))<.006||avg(r=>sq(r.p.y-py))<.006)continue
     const k=avg(r=>(r.q.x-qx)*(r.p.x-px)+(r.q.y-qy)*(r.p.y-py))/variance
     const x=qx-k*px,y=qy-k*py
     if(k<.13||k>.90||x<-.10||y<-.10||x+k>1.10||y+k>1.10)continue
     if(avg(r=>Math.hypot(r.q.x-k*r.p.x-x,r.q.y-k*r.p.y-y))>.0065)continue
     const m=reverse?[1/k,0,-x/k,0,1/k,-y/k]:[k,0,x,0,k,y]
     best={m,count:use.length,manual:false,magnified:true}
    }
   }
   if(best?.count>=12)break
  }
  return best
 }
 function auto(base,other){
  if(base.src===other.src)return {m:[1,0,0,0,1,0],same:true,count:0}
  const a=corners(other.im,other.boxes),b=base.descriptors||corners(base.im,base.boxes)
  const first=regular(a,b)
  if(first)return first
  // Only retry at other zoom levels for scenes with overlapping overall colors.
  // A palette is a rejection signal, never proof that two pictures match.
  const h=Detector.hist(base.im,[0,0,1,1]),g=Detector.hist(other.im,[0,0,1,1])
  if(h.reduce((n,x,i)=>n+Math.min(x,g[i]),0)<.55*32*48)return null
  const match=magnified(b,other,false)||magnified(a,base,true)
  if(match)return match
  if(!base.boxes.length||!other.boxes.length)return null
  const typical=rows=>rows.map(b=>b.b-b.t).sort((a,b)=>a-b)[rows.length>>1]
  const ratio=typical(base.boxes)/typical(other.boxes)
  if(ratio<.56)return magnified(corners(base.im,base.boxes,640,1500),other,false,true)||null
  if(ratio>1.8)return magnified(corners(other.im,other.boxes,640,1500),base,true,true)||null
  return null
 }
 function regular(a,b){
  const pairs=[],back=new Map()
  for(const p of a){
   let best=1,next=1,dest
   for(const q of b){
    if(Math.abs(p.x-q.x)>.60||Math.abs(p.y-q.y)>.48)continue
    let v=0
    for(let i=0;i<49&&v<next;i++)v+=sq(p.desc[i]-q.desc[i])
    if(v<best){next=best;best=v;dest=q}else if(v<next)next=v
   }
   if(!dest||best>.72||best>.82*next)continue
   const prev=back.get(dest)
   if(!prev||prev.v>best)back.set(dest,{p,q:dest,v:best})
  }
  pairs.push(...back.values())
  const n=pairs.length
  if(n<6)return null
  let seed=12347,best=[]
  const rand=()=>pairs[((seed=Math.imul(1664525,seed)+1013904223>>>0)>>>8)%n]
  const inliers=m=>pairs.filter(x=>dist(project(m,x.p),x.q)<.017)
  for(let i=0;i<650;i++){
   const trio=[rand(),rand(),rand()],s=trio.map(t=>t.p)
   if(Math.abs(area(...s))<.035)continue
   const m=fit(s,trio.map(t=>t.q))
   if(!m)continue
   const votes=inliers(m)
   if(votes.length>best.length)best=votes
   if(best.length>.93*n)break
  }
  let m
  for(let k=0;k<2;k++){
   if(best.length<Math.max(6,n*.26))return null
   m=fit(best.map(t=>t.p),best.map(t=>t.q));if(!m)return null
   best=inliers(m)
  }
  if(best.length<6||new Set(best.map(t=>Math.floor(t.q.x*3)+3*Math.floor(t.q.y*3))).size<4)return null
  return {m,count:best.length,manual:false}
 }
 const mark=b=>b.anchor||b.cap||({x:b.x,y:b.source==='manual'||b.source==='view'?b.y:b.t+(b.b-b.t)*(b.source==='head'?.52:.14)})
 function classify(base,extra,registration,region){
  const out=extra.map((b,i)=>({b,i,kind:'new'})),pairs=[]
  if(!registration)return out.map(v=>({...v,kind:'unknown'}))
  const {m}=registration
  for(const x of out){
   const b=x.b,p=project(m,mark(b)),feet=project(m,{x:b.x,y:b.y});x.point=p;x.feet=feet
   if(feet.x<region[0]||feet.y<region[1]||feet.x>region[2]||feet.y>region[3]||p.x<0||p.y<0||p.x>1||p.y>1){x.kind='outside';continue}
   for(const [i,a] of base.entries()){
    const projectedWidth=(b.r-b.l)*Math.hypot(m[0],m[3])
    const d=dist(mark(a),p),w=Math.min(.085,Math.max(registration.magnified?.014:.022,(a.r-a.l+projectedWidth)*.32))
    const dm=Math.min(d,dist(a,feet)*1.25)
    if(dm<w*1.65)x.kind='near'
    if(dm<w)pairs.push({x,i,d:dm/w})
   }
  }
  const taken=new Set()
  for(const {x,i} of pairs.sort((a,b)=>a.d-b.d)){
   if(taken.has(i)||x.kind==='duplicate')continue
   x.kind='duplicate';x.index=i;taken.add(i)
  }
  return out
 }
 return {auto,manual,project,classify,mark,corners}
})()
