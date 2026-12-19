// Only geometry, appearance of the scene and time are used. No identity linking.
const FallRules=(()=>{
 const ratio=(f,b)=>(b.r-b.l)*f.w/Math.max(1,(b.b-b.t)*f.h)
 function classify(f){
  if(f.pose)return f.pose
  const m=f.m,area=b=>(b.r-b.l)*(b.b-b.t),all=people(f).filter(b=>b.score>=.26)
  const largest=Math.max(0,...all.map(area)),ps=all.filter(b=>area(b)>.08*largest).sort((a,b)=>ratio(f,b)-ratio(f,a))
  const blank={down:false,box:null,label:'未检出人'}
  if(!ps.length)return blank
  if(!Number.isFinite(m.倒地))return {...blank,label:'需人工看'}
  const box=ps[0],r=ratio(f,box),normal=Math.max(m.系鞋带||0,m.蹲拍||0,m.蹲姿||0,m.坐姿||0,m.站立||0,m.蹲下||0,m.坐下||0)
  const lie=Math.max(m.倒地,m.平躺||0),rest=m.休息||0
  const wide=r>=1.45 && lie>=23 && lie>=normal-.45 && lie>=rest-.8
  const other=r>=.46 && lie>=24.8 && lie>=normal+.7 && lie>=rest+.15 && (!ps[1]||r>=.9)
  const toward=r>=.65 && lie>=26 && lie>=normal-.5 && lie>=rest+.3 && lie>Math.max(m.蹲姿||0,m.系鞋带||0,m.蹲拍||0)+.4
  if((wide||other||toward)&&typeof Context16!=='undefined'&&Context16.seated(f,box))
   return {down:false,box:null,label:'姿势待核'}
  if(wide||other||toward)return {down:true,label:'疑似倒地',box}
  const labels=[['系鞋带',m.系鞋带],['蹲下拍照',m.蹲拍],['蹲下',m.蹲姿],['坐下',Math.max(m.坐下||0,m.坐姿||0)],['站立行走',Math.max(m.走路||0,m.站立||0)],['躺卧休息',rest]].filter(x=>x[1]).sort((a,b)=>b[1]-a[1])
  let [label,score]=labels[0]||['姿势不明',0]
  if(label==='坐下'&&r>.54&&m.系鞋带>score-.55&&m.系鞋带>m.蹲姿)label='系鞋带'
  else if(label==='坐下'&&r>.54&&m.蹲姿>score-.55)label='蹲下'
  return {down:false,box:ps.length===1?box:null,label:ps.length>1?'未见倒地':score>=23.5&&score>=lie-.6?label:'姿势不明'}
 }
 function nearby(a,b){
  return !!a&&!!b&&Math.abs(a.x-b.x)<.18&&Math.abs((a.b+a.t-b.b-b.t)/2)<.18&&
   Math.min(a.r,b.r)>Math.max(a.l,b.l)&&Math.min(a.b,b.b)>Math.max(a.t,b.t)
 }
 function chain(frames,origin=null){
  const f=frames.at(-1)
  const posture=x=>{
   if(!origin)return classify(x)
   const poses=x.local15?.all?.down
   if(!poses?.length)return classify(x)
   const r=poses.map(o=>o.r).sort((a,b)=>Labels15.near(a,origin)-Labels15.near(b,origin))[0]
   const box=people(x).find(b=>Labels15.near(rect(b),r)<.01)
   return {down:!!box,box}
  }
  const cur=posture(f)
  if(!cur.down)return {seconds:0,refs:[],why:'未连续倒地'}
  let first=f,reason='等待续拍',ids=[f.id]
  const seen=new Set([f.fingerprint||f.sample||f.src])
  for(let i=frames.length-2;i>=0;i--){
   const x=frames[i],gap=first.t-x.t,pose=posture(x)
   if(x.cam!==f.cam||x.batch!==f.batch||Math.abs(x.w*f.h/(x.h*f.w)-1)>.03){reason='机位变化';break}
   if(gap<=0||gap>6500){reason='间隔中断';break}
   if(!pose.down){reason='重新计时';break}
   if(!nearby(cur.box,pose.box)||!nearby(posture(first).box,pose.box)){reason='位置变化';break}
   const fp=x.fingerprint||x.sample||x.src
   if(fp&&seen.has(fp)){reason='图片重复';break}
   seen.add(fp);first=x;ids.unshift(x.id)
  }
  return {seconds:(f.t-first.t)/1000,refs:ids,why:reason}
 }
 const triggered=(c,threshold)=>c.refs.length>=2&&c.seconds>threshold
 return {classify,chain,triggered,nearby}
})()
