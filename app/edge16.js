'use strict'
// A narrow reflective segment next to an arm is a crop proposal only.
// Constant height keeps the work bounded irrespective of the phone resolution.
const Edge16=(()=>{
 function side(cv,r){
  const [l,t,e,b]=r,srcH=(b-t)*cv.height,srcW=(e-l)*cv.width
  if(srcH<96||srcH<srcW*1.35||srcH>srcW*6)return null
  const H=260,scale=H/srcH,body=srcW*scale,mid=(l+e)*.5*cv.width
  const W=2*Math.ceil(Math.min(158,body*.99)),dx=mid-W/(2*scale)
  const sheet=document.createElement('canvas')
  sheet.width=W;sheet.height=H
  const g=sheet.getContext('2d',{willReadFrequently:true})
  g.drawImage(cv,dx,t*cv.height,W/scale,srcH,0,0,W,H)
  const data=g.getImageData(0,0,W,H).data
  sheet.width=sheet.height=1
  const y=new Float32Array(W*H),line=new Float32Array(W*H)
  for(let i=0;i<y.length;i++)y[i]=(data[i*4]+data[i*4+1]*2+data[i*4+2])*.25
  const center=W*.5
  for(let j=151;j<=243;j+=2){
   for(let x=10;x<W-10;x++){
    const i=j*W+x,Y=y[i]
    if(Y<110||Math.abs(x-center)<body*.035)continue
    const a=4*i,sat=Math.max(data[a],data[a+1],data[a+2])-Math.min(data[a],data[a+1],data[a+2])
    if(sat>62)continue
    let best=0
    for(const d of [3,5,8]){
     const left=(y[i-d-1]+y[i-d])*.5,right=(y[i+d+1]+y[i+d])*.5
     if(Math.min(left,right)<8)continue
     const contrast=Y-Math.max(left,right)
     if(contrast>best)best=contrast
    }
    line[i]=Math.min(1,Math.max(0,(best-8)/42))
   }
  }
  let max=0,hit
  for(let start=6;start<W-6;start+=1){
   const ratio=Math.abs(start-center)/body
   if(ratio<.02||ratio>.68)continue
   for(let k=-19;k<=19;k++){
    const slope=k*.04
    // Hands may be near the middle of a coat. Require an oblique line
    // there, so a trouser seam or a gap between legs is not a proposal.
    if(ratio<.20&&Math.abs(slope)<.22)continue
    if((start-center)*slope<-.27*body)continue
    let confidence=0,solid=0,first=0,last=0
    for(let j=151;j<=243;j+=2){
     const x=Math.round(start+(j-149)*slope)
     if(x<=1||x>=W-2)continue
     const i=j*W+x,n=Math.max(line[i],line[i-1]*.92,line[i+1]*.92)
     confidence+=n
     if(n>=.48)solid++
     if(j<183)first+=n
     if(j>213)last+=n
    }
    const score=(confidence*.72+solid*.28)/47
    if(score>max){
     max=score;hit={score,spread:Math.min(first/16,last/15),end:Math.max(first/16,last/15),slope,start}
    }
   }
  }
  if(!hit)return null
  const X=j=>(dx+(hit.start+(j-149)*hit.slope)/scale)/cv.width
  const side=Math.sign(hit.start-center)
  const extra=.077*srcH/cv.width
  // A perpendicular bar at the grip can distinguish a reflective prop
  // from a folded umbrella. Require a bright ridge on BOTH sides of the
  // proposed shaft, and never use this geometric cue on its own.
  let guard=0
  if(max>.67&&hit.spread>.19)for(let y0=112;y0<165;y0++){
   const x0=Math.round(hit.start+(y0-149)*hit.slope)
   if(x0<12||x0>=W-12)continue
   for(let k=-3;k<=3;k++){
    const angle=-hit.slope+k*.10
    let across=1
    for(const dir of [-1,1]){
     let total=0
     for(let i=3;i<12;i++){
      const p=Math.round(y0+dir*i*angle)*W+x0+dir*i
      let peak=0
      for(let di=-1;di<=1;di++){
       const t=p+di*W,Y=y[t]
       peak=Math.max(peak,Math.min(1,(Y-110)/57,(Y-y[t-5*W])/55,(Y-y[t+5*W])/55))
      }
      total+=peak/9
     }
     across=Math.min(across,total)
    }
    guard=Math.max(guard,across)
   }
  }
  return {score:max,spread:hit.spread,end:hit.end,slope:hit.slope,side,guard,
   r:[Math.max(0,Math.min(X(125),X(246))-extra),t+.425*(b-t),Math.min(1,Math.max(X(125),X(246))+extra),Math.min(1,b+.01)]}
 }
 const usable=e=>e&&(e.score>=.68&&e.spread>=.38||e.score>=.64&&e.spread>=.19&&e.end>=.79)
 function handle(cv,r,edge){
  const [l,,u]=edge.r,x=(l+u)/2,h=r[3]-r[1],pad=.09*h*cv.height/cv.width
  return [Math.max(0,x-pad),r[1]+h*.51,Math.min(1,x+pad),r[1]+h*.73]
 }
 return {side,usable,handle}
})()
