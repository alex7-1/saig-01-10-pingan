'use strict'
// Check the whole scene against object evidence, without another network
// call or any recognition of a person. Keep a strong, independently located
// blade even when the background contains a table or food.
const Context16=(()=>{
 const size=b=>(b.r-b.l)*(b.b-b.t)
 const aspect=(b,f)=>(b.r-b.l)*f.w/Math.max(1,(b.b-b.t)*f.h)
 // These checks use a second description of the same pixels. They may
 // veto weak alternatives, never a clearly supported long object.
 const edge=b=>b.l<.012||b.r>.988||b.t<.018||b.b>.976
 const close=f=>people(f).some(b=>size(b)>.78&&edge(b))
 const meal=m=>{
  const long=Math.max(m.刀具||0,m.长刃||0,m.手持刃||0)
  return long<26.5&&(m.餐桌>=24&&m.餐桌>long+1.6||
   m.切蛋糕>=26&&m.切蛋糕>long+1.5)
 }
 function ambiguous(f){
  const m=f.m,long=Math.max(m.刀具||0,m.长刃||0)
  if(long>=27||m.手持刃>=27)return false
  return meal(m)||m.厨房>=26&&m.厨房>long+1.1&&m.手持刃<25||
   m.家用小物>=25.5&&m.家用小物>long&&m.家用小物>m.长物在手+1||
   close(f)&&m.颈肩>=25&&m.横卧>=25&&m.横卧>m.坐地+1
 }
 function foodbox(m){
  return m.拎食物>=27&&m.拎食物>m.托箱+1.2&&m.拎食物>m.大纸箱+.5
 }
 function utensil(f,b){
  const m=f.m
  if(meal(m))return true
  if(!m.餐具||!m.厨房)return false
  const blade=Math.max(m.刀具||0,m.长刃||0)
  const span=Math.max(b.r-b.l,b.b-b.t)
  // A low-score, truncated item at a food counter is particularly
  // ambiguous. Keep it when the whole photo supports a long blade.
  const cropped=b.b>=.986||b.r>=.986||b.l<=.014||b.t<=.014
  if(cropped&&b.score<.52&&m.厨房>=24.5&&blade<23&&m.手持刃<23)return true
  if(span>.24||blade>=25.5||m.手持刃>26.5)return false
  const dining=Math.max(m.餐具,m.餐饮||0)
  const food=f.boxes.some(x=>x.cls>=46&&x.cls<=55&&x.score>=.56&&Math.abs(x.b-b.b)<.24)
  const byTable=span<.18&&b.t>.56&&food&&dining>blade+2&&m.手持刃<22&&blade<22
  if(byTable)return true
  const counter=m.厨房>22&&m.厨房>blade+1&&span<.16
  return counter||dining>=25&&dining>blade+1.5
 }
 function display(m){
  return m.展品>=25&&m.展品>=Math.max(m.长刃||0,m.刀具||0)&&m.展品>=m.手持刃-.25
 }
 function loading(m,f){
  if(foodbox(m))return true
  const bulk=Math.max(m.超大包裹||0,m.大箱||0)
  const truck=f?.boxes?.some(b=>[5,7].includes(b.cls)&&b.score>=.64&&size(b)>.26)
  if(truck&&m.货物>=26&&m.货物>bulk&&m.货物>m.托箱+1.25&&m.大纸箱<26)return true
  return m.货物>=26&&m.货物>m.托箱+1.5&&m.货物>Math.max(m.超大包裹||0,m.大箱||0)+.5
 }
 function solo(f){
  // A dominant foreground figure and much smaller unrelated passers-by
  // are not enough evidence of a pair in contact.
  const a=people(f).filter(b=>b.score>=.30).sort((a,b)=>size(b)-size(a))
  return a.length>=2&&size(a[0])>.42&&size(a[1])<.28*size(a[0])&&
   (a[0].b>.986||a[0].t<.014)&&f.m.坐地>f.m.横卧+.25
 }
 function seated(f,b){
  if(!b||!f.m.坐地||!f.m.横卧)return false
  // A small distant figure with bent legs can look foreshortened.
  // Leave the hint on when clear lying evidence wins.
  if(size(b)<.055&&f.m.横卧<26.5&&f.m.坐地>f.m.横卧&&
     (f.m.坐地>=25&&f.m.坐地>f.m.横卧+.6||
      f.m.低身运动>=26.5&&f.m.低身运动>f.m.横卧+1&&f.m.运动场>26))return true
  if(aspect(b,f)>1.85||f.m.横卧>=27)return false
  // Truncated sitters and bystanders around a bicycle can share a wide
  // box. A prone subject with clear lying evidence remains a candidate.
  const cropped=b.b>.986||b.l<.012||b.r>.988
  // A seated rider or passenger can be visible only above a window
  // or handlebars. A person on the ground beside a vehicle is retained.
  const rider=Math.max(f.m.骑车||0,f.m.电动车||0,f.m.摩托车||0,f.m.汽车||0)
  const aboard=rider>=26&&rider>f.m.横卧+1.6&&f.boxes.some(x=>
   [1,2,3,5,7].includes(x.cls)&&x.score>=.38&&
   Math.min(x.r,b.r)-Math.max(x.l,b.l)>.5*(b.r-b.l)&&
   b.b>=x.t-.12*(x.b-x.t)&&b.b<x.t+.55*(x.b-x.t))
  if(!(cropped||f.boxes.some(bike)||aboard||solo(f)))return false
  return f.m.坐地>=25.3&&f.m.坐地>f.m.横卧+.35
 }
 // A nearly black low-contrast crop carries too little visible evidence.
 // Examine the upper centre of a proposed box only. No identifying
 // features or sample pixels are retained.
 function dark(cv,r){
  if(!cv?.width||!cv?.height||!r)return false
  const w=r[2]-r[0],h=r[3]-r[1]
  if(w<=0||h<=0)return false
  const image=document.createElement('canvas')
  image.width=image.height=32
  const g=image.getContext('2d',{willReadFrequently:true})
  try{
   g.drawImage(cv,(r[0]+w*.2)*cv.width,r[1]*cv.height,w*.6*cv.width,h*.42*cv.height,0,0,32,32)
   const pixels=g.getImageData(0,0,32,32).data
   let sum=0,squares=0,light=0
   for(let i=0;i<pixels.length;i+=4){
    const y=.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2]
    sum+=y;squares+=y*y
    if(y>=50)light++
   }
   const mean=sum/1024,variance=squares/1024-mean*mean
   return mean<24&&variance<144&&light<=10
  }finally{image.width=image.height=1}
 }
 function indeterminate(f){
  const m=f.m
  // A neck-and-shoulders close-up or small items held in front of
  // several upper bodies are insufficient to infer full coverage.
  if(close(f)&&m.颈肩>=26&&m.颈肩>Math.max(m.遮面装具,m.全脸面具,m.完整面具)+.75)return true
  const foreground=people(f).filter(b=>size(b)>.2)
  if(foreground.length<2||Math.max(m.全脸面具,m.完整面具,m.遮面装具)>=28)return false
  const held=f.boxes.filter(x=>x.cls>=46&&x.cls<=55&&x.score>=.3)
  return foreground.every(b=>held.some(x=>x.l>=b.l-.02&&x.r<=b.r+.02&&
   x.t>b.t&&x.t<b.t+.37*(b.b-b.t)&&x.b<b.t+.65*(b.b-b.t)))
 }
 function upright(f,b,m,u,v){
  const cue=Math.max(f.m.遮面装具||0,f.m.全脸面具||0,f.m.完整面具||0)
  const local=Math.max(m.全脸面具,m.完整面具)
  if(edge(b)&&cue<22.5&&!(u>=28)&&(b.b-b.t<.5||local<27.5))return false
  if(edge(b)&&!u&&cue<26&&local<26.6)return false
  if(b.t<.018&&b.b>.97&&f.m.普通帽衫>cue&&f.m.日常遮挡>cue&&v>=u&&local<27)return false
  if(indeterminate(f)&&local<28&&u<28)return false
  // A shoulder that barely enters the image can pick up the background
  // or a neighbour. Such a crop needs its own corroborating upper view.
  if(!(b.r>.99||b.l<.01)||aspect(b,f)>.37)return true
  const full=Math.max(m.全脸面具,m.完整面具)
  if((b.b>.975||b.t<.025)&&full<27)return false
  const complete=b.t>.035&&b.b<.97&&b.b-b.t>.46
  const everyday=Math.max(m.日常口罩,m.口罩,m.节庆装扮,m.传统服饰)
  const aligned=complete&&u>=28.3&&u>=v-.95&&full>=25.4&&full>everyday+.25&&m.硬面具>m.普通穿戴+.4
  return aligned||u>=27&&u>v+.7||full>27.6&&m.硬面具>m.普通穿戴+1||
   u>=29.5&&u>=v-1.35&&full>=26.5
 }
 return {utensil,display,loading,solo,seated,upright,dark,meal,ambiguous,foodbox,indeterminate}
})()
