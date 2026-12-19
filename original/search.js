'use strict';
const aliases={
 '雨伞':/伞/,'自拍杆':/自拍/,'面包':/面包/,'扇子':/扇/,'书本':/读书|看书|书本/,'斑马线':/斑马线|人行横道/,'汽车':/汽车|轿车|小车|机动车|私家车/,'走路':/行人|步行|走路/,'坐下':/坐|休息/,'刀具':/刀|刃/,'倒地':/倒地|晕|摔|躺|跌/,'大箱':/包裹|大箱|快递|搬运/,'纸箱':/纸盒|纸箱/,'自行车':/单车|自行车|骑车|骑行/,'冲突':/冲突|打架|挥拳|打斗/,'全脸面具':/面具|头套|遮面/,'日常遮挡':/口罩/,'背包':/双肩|背包|书包/,'行李箱':/拉杆|旅行箱|行李|拖箱/,'拥抱':/拥抱|抱在一起/,'蹲下':/鞋带|下蹲|蹲/,'人群':/很多人|人群|拥挤|人多|聚集/,'桥':/桥/,'长椅':/椅|凳/
};
const classes={'自行车':[1],'汽车':[2,5,7],'背包':[24],'手提包':[26],'行李箱':[28],'雨伞':[25],'长椅':[13],'手机':[67],'书本':[73],'摩托车':[3],'公交':[5],'货车':[7],'狗':[16],'刀具':[43]};
function terms(q){
 const list=new Set();
 for(const [k,re] of Object.entries(aliases))if(re.test(q))list.add(k);
 for(const k of Object.keys(window.WORDS||{}))if(q.includes(k))list.add(k);
 for(const match of q.matchAll(/([红黄蓝绿黑白灰橙紫粉棕])色?(?:的)?(上衣|外套|衣服|衣|衬衫|夹克|短袖|卫衣|双肩包|背包|书包|裤子|长裤|裤|行李箱|拉杆箱|箱子|汽车|轿车|车|自行车|单车)/g)){
 const [_,c,k]=match;list.add(c+(/包/.test(k)?'背包':/裤/.test(k)?'裤子':/箱/.test(k)?'行李箱':/单车|自行车/.test(k)?'自行车':/车/.test(k)?'汽车':'上衣'))
 }
 return [...list]
}
function search(q,cam,begin,end){
 const keys=terms(q),text=q.replace(/[一二三四五六七八九十]/g,x=>String('一二三四五六七八九十'.indexOf(x)+1));
 const time=text.match(/(上午|下午|晚上|早上|中午)?\s*(\d{1,2})(?:点|时|:|：)(\d{1,2})?分?(之?前|之?后|以后|以前)?/);
 if(time){
 const h=+time[2],s=pad(h+(/下午|晚上/.test(time[1])&&h<12?12:0))+':'+pad(+(time[3]||0));
 if(time[4]?.includes('前'))end=s;else begin=s
 }
 const camera=cams.findIndex((x,i)=>text.includes(x)||text.includes('点位'+(i+1))||text.includes((i+1)+'号'));
 if(camera>=0)cam=camera;
 const pool=D.frames.filter(f=>(cam<0||f.cam===cam)&&within(f.t,begin,end));
 const stats=keys.map(k=>{
 const a=pool.map(f=>f.m[k]||0),mean=a.reduce((x,y)=>x+y,0)/Math.max(1,a.length);
 const dev=Math.max(.55,Math.sqrt(a.reduce((v,x)=>v+(x-mean)**2,0)/Math.max(1,a.length)));
 return {k,mean,dev}
 });
 const rows=pool.map(f=>{
 const score=stats.reduce((acc,{k,mean,dev})=>acc+((f.m[k]||0)-mean)/dev+(f.boxes.some(b=>classes[k]?.includes(b.cls))?1.35:0)+(k==='人群'?Math.min(3,people(f).length/9):0),0);
 return {f,score}
 }).sort((a,b)=>b.score-a.score||a.f.t-b.f.t);
 return {keys,rows,cam,begin,end}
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
async function track(f,b){
 const query=await feature(f,target(b)),rows=[];
 const pool=D.frames.filter(x=>x.boxes.some(y=>y.cls===b.cls));
 for(const [i,g] of pool.entries()){
 progress('比对外观',i+1,pool.length);
 let top=null;
 for(const item of g.boxes.filter(x=>x.cls===b.cls).sort((a,b)=>b.score-a.score).slice(0,12)){
 const crop=target(item),hit=await feature(g,crop),overlap=hit.hist.reduce((s,y,j)=>s+Math.min(query.hist[j],y),0)/1536;
 const score=.67*Detector.dot(query.vec,hit.vec)/1e8+.33*overlap;
 if(!top||score>top.score)top={score,f:g,crop}
 }
 if(top)rows.push(top)
 }
 return rows.sort((a,b)=>a.f.t-b.f.t)
}
