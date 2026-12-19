'use strict';
// Only numeric, normalized geometry. No descriptors, identifiers or cross-session state.
const Logic=(()=>{
 const levels=['蓝色','黄色','橙色','红色'], palette=['#2478cd','#dcad19','#ee772e','#d94b44'];
 function level(n,area,limits){
   if(!Number.isFinite(area)||area<=0)return null;
   return limits.filter(bound=>n+1e-10>=area*bound).length
 }
 function valid(v){return v.length===3&&v.every((x,i)=>Number.isFinite(x)&&x>0&&x<=999&&(!i||x>v[i-1]))}
 function inside(p,r){return p.x>=r[0]&&p.x<=r[2]&&p.y>=r[1]&&p.y<=r[3]}
 function gatePosition(r,gate){
   const k=gate.vertical?0:1;
   return r[k]+(r[k+2]-r[k])*gate.percent/100
 }
 // Each pairing vanishes after one neighboring pair of frames. Reject large jumps and strong size changes.
 function flow(prev,now,roi,gate){
   const axis=gate.vertical?'x':'y',line=gatePosition(roi,gate),pairs=[];
   let enter=0,leave=0;
   for(const a of prev)for(const b of now){
     const dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y),h=a.b-a.t,k=b.b-b.t;
     if(dx>.10||dy>.12||Math.min(h,k)<.6*Math.max(h,k))continue;
     pairs.push({a,b,d:dx*dx+dy*dy+.3*(h-k)**2})
   }
   const matched=new Set();
   for(const {a,b} of pairs.sort((p,q)=>p.d-q.d)){
     if(matched.has(a)||matched.has(b))continue;
     matched.add(a);matched.add(b);
     const from=a[axis]<line,to=b[axis]<line;
     if(from!==to){if(from!==gate.reverse)enter++;else leave++}
   }
   return {enter,leave}
 }
 function forecast(values,seconds){
   if(values.length<3||!Number.isFinite(seconds)||seconds<=0||seconds>600||(Math.min(values.length,12)-1)*seconds<120)return null;
   const v=values.slice(-12),mid=(v.length-1)/2;
   const slope=v.reduce((s,y,i)=>s+y*(i-mid),0)/v.reduce((s,y,i)=>s+(i-mid)**2,0)*60/seconds;
   const next=Array.from({length:10},(_,i)=>Math.max(0,Math.round(v.at(-1)+slope*(i+1))));
   return {slope,next}
 }
 function summarize(frames,roi,gate,seconds){
   let enter=0,leave=0,prev=[],counts=[];
   for(const frame of frames){
     const now=frame.boxes.filter(b=>inside(b,roi));
     counts.push(now.length);
     const d=flow(prev,now,roi,gate);enter+=d.enter;leave+=d.leave;
     prev=now;
   }
   return {counts,enter,leave,trend:forecast(counts,seconds)}
 }
 function compare(ref,n){
   const diff=Math.abs(n-ref);
   return {diff,error:ref?diff/ref*100:diff?null:0,ok:ref?diff*10<=ref:!diff}
 }
 return {levels,palette,level,valid,inside,gatePosition,flow,forecast,summarize,compare}
})();
if(typeof module==='object')module.exports=Logic;
