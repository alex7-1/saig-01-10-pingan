'use strict';
const aliases={
 '雨伞':/伞/,'自拍杆':/自拍/,'面包':/面包/,'扇子':/扇/,'书本':/读书|看书|书本/,'斑马线':/斑马线|人行横道/,'汽车':/汽车|轿车|小车|机动车|私家车/,'走路':/行人|步行|走路/,'坐下':/坐|休息/,'刀具':/刀|刃/,'倒地':/倒地|晕|摔|躺|跌/,'大箱':/包裹|大箱|快递|搬运/,'纸箱':/纸盒|纸箱/,'自行车':/单车|自行车|骑车|骑行/,'冲突':/冲突|打架|挥拳|打斗/,'全脸面具':/面具|头套|遮面/,'日常遮挡':/口罩/,'背包':/双肩|背包|书包/,'行李箱':/拉杆|旅行箱|行李|拖箱/,'拥抱':/拥抱|抱在一起/,'系鞋带':/鞋带|穿鞋/,'蹲拍':/蹲.*拍照|蹲拍/,'蹲下':/下蹲|蹲/,'人群':/很多人|人群|拥挤|人多|聚集/,'激烈推打':/推搡|推打/,'双人舞':/跳舞|舞蹈/,'桥':/桥/,'长椅':/椅|凳/
};
const classes={'自行车':[1],'电动车':[1,3],'汽车':[2,5,7],'背包':[24],'手提包':[26],'行李箱':[28],'雨伞':[25],'长椅':[13],'手机':[67],'书本':[73],'摩托车':[3],'公交':[5],'货车':[7],'狗':[16],'刀具':[43]};
function terms(q){
 const list=new Set();
 q=q.replace(/非机动车/g,'自行车').replace(/电动两轮车|电瓶车/g,'电动车')
 for(const [k,re] of Object.entries(aliases))if(re.test(q))list.add(k);
 for(const k of Object.keys(window.WORDS||{}))if(q.includes(k))list.add(k);
 for(const match of q.matchAll(/([红黄蓝绿黑白灰橙紫粉棕])色?(?:的)?(上衣|外套|衣服|衣|衬衫|夹克|短袖|卫衣|双肩包|背包|书包|裤子|长裤|裤|行李箱|拉杆箱|箱子|汽车|轿车|车|自行车|单车)/g)){
 const [_,c,k]=match;list.add(c+(/包/.test(k)?'背包':/裤/.test(k)?'裤子':/箱/.test(k)?'行李箱':/单车|自行车/.test(k)?'自行车':/车/.test(k)?'汽车':'上衣'))
 }
 return [...list]
}
function search(q,cam=-1,begin='00:00',end='23:59',on='',fixed=false,gallery=Casebook.frames()){
 const parsed=TimeQuery.parse(q,cam,begin,end,on)
 const range=fixed?{cam,begin,end,on}:parsed
 const keys=terms(parsed.text)
 const pool=gallery.filter(f=>!f.measure&&(range.cam<0||f.cam===range.cam)&&TimeQuery.includes(f.t,range))
 const meaning=f=>f.sample?{...f.m,...searchExtras[f.sample]}:f.m
 const cues=new Map(pool.map(f=>[f,meaning(f)]))
 const candidates=pool.map(f=>{
  const m=cues.get(f),hits=people(f).length
  const score=k=>{
   const value=m[k]||0
   if(['系鞋带','蹲拍','蹲下','倒地','坐下','冲突','拥抱','双人舞','玩闹'].includes(k)){
    const compare=['系鞋带','蹲拍','蹲下','倒地','坐下','走路','冲突','拥抱','双人舞','玩闹','表演','骑车'].filter(k2=>k2!==k)
    const gap=value-Math.max(...compare.map(i=>m[i]||0))
    return value+.85*gap-(hits?0:4)
   }
   return value
  }
  return {f,values:keys.map(score)}
 })
 const stats=keys.map((k,i)=>{
  const a=candidates.map(x=>x.values[i]),mean=a.reduce((x,y)=>x+y,0)/Math.max(1,a.length)
  const dev=Math.max(.55,Math.sqrt(a.reduce((v,x)=>v+(x-mean)**2,0)/Math.max(1,a.length)))
  return {k,mean,dev}
 })
 const rows=candidates.map(({f,values})=>{
  const score=stats.reduce((acc,{k,mean,dev},i)=>acc+(values[i]-mean)/dev+(f.boxes.some(b=>classes[k]?.includes(b.cls))?1.35:0)+(k==='人群'?Math.min(3,people(f).length/9):0),0)
  return {f,score}
 }).sort((a,b)=>b.score-a.score||a.f.t-b.f.t)
 // Six adjacent pictures of the same view should not displace unrelated
 // hits. Keep the highest score first, with the other pictures still available.
 const first=[],more=[]
 for(const item of rows){
  const f=item.f
  const repeat=first.some(({f:g})=>f.cam===g.cam&&f.batch===g.batch&&Math.abs(f.t-g.t)<=30000&&
   (f.fingerprint&&f.fingerprint===g.fingerprint||f.vec?.length===512&&g.vec?.length===512&&Detector.dot(f.vec,g.vec)>88e6))
  ;(repeat?more:first).push(item)
 }
 const ordered=first.slice(0,5).concat(first.slice(5).concat(more).sort((a,b)=>b.score-a.score||a.f.t-b.f.t))
 return {keys,rows:ordered,cam:range.cam,begin:range.begin,end:range.end,on:range.on,auto:fixed?{}:parsed.auto,q}
}
const features=new Map();
async function feature(f,box){
 if(f.sample){const c=webData.samples[f.sample]?.crops?.[JSON.stringify(box)];if(c)return c}
 await modelReady();
 const key=f.id+JSON.stringify(box);
 if(features.has(key))return features.get(key);
 const im=await decode(getPic(f)),hist=Detector.hist(im,box),vec=await Detector.embed(im,box);
 features.set(key,{vec,hist});return {vec,hist}
}
// Compare the garment or item already selected by the operator. On a
// server-assisted phone, a second upload or full browser-model download
// would be both slow and unnecessary. Compute colour distributions here.
function appearance(im,b){
 const [x,t,r,d]=target(b),w=r-x,h=d-t
 const sample=(a,y,c,z)=>Detector.hist(im,[x+w*a,t+h*y,x+w*c,t+h*z])
 return [sample(.12,.03,.88,.92),sample(.22,.06,.78,.39),sample(.18,.47,.82,.86)]
}
function clothScore(a,b){
 const score=(r,s)=>{
  let root=0,common=0
  for(let i=0;i<64;i++){root+=Math.sqrt(r[i]*s[i]);common+=Math.min(r[i],s[i])}
  return (.60*root+.40*common)/1536
 }
 return Math.min(1,.34*score(a[0],b[0])+.42*score(a[1],b[1])+.24*score(a[2],b[2]))
}
async function track(f,b){
 const rows=[],pool=Casebook.frames().filter(x=>!x.measure&&x.boxes.some(y=>y.cls===b.cls))
 const total=pool.reduce((a,x)=>a+x.boxes.filter(y=>y.cls===b.cls).length,0)
 const fast=pool.some(g=>!g.sample)&&(!Detector.ready||total>64)
 const query=fast?appearance(await decode(getPic(f)),b):await feature(f,target(b))
 const db=D
 for(const [i,g] of pool.entries()){
  if(db!==D||Casebook.of(g)!==Casebook.scope)throw Error('已切换席位或分组')
  progress('比对外观',i+1,pool.length)
  const im=fast?await decode(getPic(g)):null
  let top=null
  for(const item of g.boxes.filter(x=>x.cls===b.cls)){
   const crop=target(item)
   let score
   if(fast)score=clothScore(query,appearance(im,item))
   else{
    const hit=await feature(g,crop),overlap=hit.hist.reduce((s,y,j)=>s+Math.min(query.hist[j],y),0)/1536
    score=Math.min(1,.67*Detector.dot(query.vec,hit.vec)/1e8+.33*overlap)
   }
   if(item===b&&g===f)score=1
   if(!top||score>top.score)top={score,f:g,crop,fast}
  }
  if(top)rows.push(top)
 }
 return rows.sort((a,b)=>a.f.t-b.f.t)
}
