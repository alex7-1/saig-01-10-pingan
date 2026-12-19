'use strict';
const names=['全部','客流预警','车辆穿行','倒地提示','肢体冲突','异常聚集','刀具提示','外观追溯','遮面大件','以文搜图','值班中心'];
const cams=['江桥口','拱门街','喷泉广场','花园路口'],points=[[16,62],[42,30],[62,66],[84,39]];
const statuses=['待复核','待处置','误报','已处置'];
const enabled=n=>!EDITION||EDITION===n;
const pad=n=>String(n).padStart(2,'0'),day=t=>new Date(t+288e5).toISOString().slice(0,10),clock=t=>new Date(t+288e5).toISOString().slice(11,19);
const fresh=()=>({frames:[],events:[],prefs:Array.from({length:4},()=>({
 area:50,limits:[.15,.35,.7],roi:[0,0,1,1],gate:50,noGo:[.28,.15,.86,.95],walk:[0,.2,1,1],span:25,speed:12,
 rise:2,period:240,dwell:120,min:7,white:null,exclude:false,from:'00:00',to:'23:59',
 down:10,mask:false,start:'08:00',end:'20:00',linger:10
})),next:1,loaded:[]});
const within=(t,a,b)=>{const h=clock(t).slice(0,5);return a<=b?h>=a&&h<=b:h>=a||h<=b};
const people=f=>f.boxes.filter(x=>x.cls===0),bike=x=>x.cls===1,car=x=>[2,3,5,7].includes(x.cls),wheels=f=>f.boxes.filter(b=>bike(b)||car(b));
const rect=x=>[x.l,x.t,x.r,x.b],hull=xs=>[Math.min(...xs.map(x=>x.l)),Math.min(...xs.map(x=>x.t)),Math.max(...xs.map(x=>x.r)),Math.max(...xs.map(x=>x.b))];
const target=b=>[b.l,b.t+(b.cls===0?.27:0)*(b.b-b.t),b.r,b.b];
const keyList='倒地 蹲下 坐下 走路 冲突 拥抱 表演 刀具 雨伞 自拍杆 面包 扇子 全脸面具 日常遮挡 大箱 街景 空白 人群 骑车 电动车 汽车 行李箱'.split(' ');
function evaluateFrame(f){
 const m=f.m,rank=keyList.map(k=>[k,m[k]??0]).sort((a,b)=>b[1]-a[1]);
 const score=(key)=>100/(1+rank.filter(x=>x[0]!==key).reduce((a,x)=>a+Math.exp(x[1]-m[key]),0));
 const check=(k,low,margin=0)=>m[k]>=low&&m[k]>=rank[0][1]-margin;
 const knives=f.boxes.filter(x=>x.cls===43&&x.score>=.43);
 const down=check('倒地',24,.25)&&m.倒地>Math.max(m.蹲下,m.坐下)+.45;
 const fight=check('冲突',26.3)&&m.冲突>Math.max(m.表演,m.拥抱)+.8&&people(f).length>=2;
 const knife=knives.length>0||check('刀具',26)&&m.刀具>Math.max(m.雨伞,m.自拍杆,m.扇子,m.面包)+.6;
 const mask=check('全脸面具',26,.6)&&m.全脸面具>m.口罩-3;
 const parcel=check('大箱',26.2)&&m.大箱>m.行李箱+.65;
 return {down,fight,knife,mask,parcel,rank,knifeRect:knives.length?rect(knives[0]):null,confidence:Math.round(knives.length?knives[0].score*100:score('刀具')||0)}
}
function sequence(f){return D.frames.filter(x=>x.batch===f.batch&&x.cam===f.cam).sort((a,b)=>a.t-b.t)}
function analyze(f,seq=sequence(f)){
 const p=D.prefs[f.cam],i=seq.indexOf(f),frames=seq.slice(0,i+1),dt=f.dt;
 const inside=(x,r)=>Logic.inside(x,r),dec=evaluateFrame(f),hints={};
 const tell=(n,s)=>{if(enabled(n))hints[n]=s};
 const traffic=Logic.summarize(frames.map(x=>({boxes:people(x)})),p.roi,{vertical:true,reverse:false,percent:p.gate},dt);
 const n=traffic.counts.at(-1),level=Logic.level(n,p.area,p.limits);
 if(level>=1)tell(1,Logic.levels[level]+'客流 · '+n+' 人 / '+p.area+' 平方米');
 const prev=frames.at(-2),vehicles=wheels(f),path=vehicles.filter(x=>inside(x,p.walk)),ban=vehicles.filter(x=>inside(x,p.noGo));
 let maxspeed=0,passed=0;
 for(let j=1;j<frames.length;j++){
  const before=wheels(frames[j-1]),after=wheels(frames[j]),taken=new Set();
  for(const b of after){
   const a=before.filter(a=>a.cls===b.cls&&!taken.has(a)&&Math.abs(a.y-b.y)<.23).sort((a,c)=>Math.abs(a.x-b.x)-Math.abs(c.x-b.x))[0];
   if(!a||Math.abs(b.x-a.x)>.55)continue;
   taken.add(a);
   if((a.x<p.gate/100)!==(b.x<p.gate/100))passed++;
   if(j===i&&bike(b)&&inside(b,p.walk)&&people(f).filter(x=>inside(x,p.walk)).length>=2)
    maxspeed=Math.max(maxspeed,Math.abs(b.x-a.x)*p.span/dt*3.6)
  }
 }
 if(maxspeed>=p.speed||ban.length||path.length)tell(2,[ban.length?'禁行区内 '+ban.length+' 辆':'',path.length?'步行区内 '+path.length+' 辆':'',maxspeed>=p.speed?'疑似快速穿行 '+maxspeed.toFixed(1)+' 公里/时':''].filter(Boolean).join(' · '));
 function duration(test){
   let j=i;while(j>=0&&test(frames[j]))j--;
   return j===i?0:(f.t-frames[j+1].t)/1000
 }
 const local=(x,flat)=>{
   const subject=g=>people(g).filter(b=>!flat||(b.r-b.l)*g.w>(b.b-b.t)*g.h*1.15);
   const u=subject(f),v=subject(x);
   return !u.length||!v.length||u.some(b=>v.some(c=>Math.abs(b.x-c.x)<.22&&Math.abs(b.y-c.y)<.28))
 };
 const downTime=duration(x=>evaluateFrame(x).down&&local(x,true)),maskTime=duration(x=>evaluateFrame(x).mask&&within(x.t,p.start,p.end)&&local(x,false));
 if(dec.down&&downTime>=p.down)tell(3,'疑似倒地持续 '+downTime+' 秒');
 if(dec.fight)tell(4,'疑似激烈肢体冲突');
 const groupCount=x=>people(x).filter(b=>inside(b,p.roi)&&!(p.white&&inside(b,p.white))).length;
 const counts=frames.map(groupCount),now=counts.at(-1),delta=now-Math.min(...counts.slice(-1-Math.floor(p.period/dt)));
 const held=duration(x=>groupCount(x)>=p.min),muted=p.exclude&&within(f.t,p.from,p.to);
 if(!muted&&(delta>=p.rise||held>=p.dwell))tell(5,[delta>=p.rise?'人数突增 '+delta+' 人':'',held>=p.dwell?'围聚 '+held+' 秒':''].filter(Boolean).join(' · '));
 if(dec.knife)tell(6,'疑似长刀类物品 · '+dec.confidence+'%');
 const active=p.mask&&within(f.t,p.start,p.end);
 if(active&&(dec.parcel||dec.mask&&maskTime>=p.linger))tell(8,dec.parcel?'疑似超大包裹':'疑似持续全脸遮挡 '+maskTime+' 秒');
 return {hints,traffic,n,level,vehicles,path,ban,maxspeed,passed,downTime,maskTime,muted,counts,delta,held,active,dec,prev,i}
}
function record(n,f,msg,refs=[],code=''){
 const id=[n,f.batch,f.cam,code].join(':');
 if(D.events.some(e=>e.key===id))return;
 D.events.unshift({id:D.next++,key:id,n,fid:f.id,cam:f.cam,t:f.t,msg,refs,state:0,logs:[],created:Date.now()})
}
function ingest(batch,only=0){
 const fs=D.frames.filter(f=>f.batch===batch);
 const prior={};
 for(const f of fs){
  const a=analyze(f),s=sequence(f);
  for(const [k,msg] of Object.entries(a.hints)){
   const n=+k;if(only&&only!==n)continue;
   const key=[k,f.cam].join('-');
   const kind=n===5?(Number(msg.includes('突增'))+2*Number(msg.includes('围聚'))):n===1?a.level:n===2?(a.ban.length?'禁行':'步行')+(msg.includes('快速')?'速度':''):n===8?msg.slice(0,4):1;
   if(n===5?(kind&~(prior[key]||0)):prior[key]!==kind){
    const refs=n===4?s.slice(Math.max(0,a.i-5),a.i+6):[3,5,8,1,2].includes(n)?s.slice(0,a.i+1):[f];
    record(n,f,msg,refs.map(y=>y.id),kind+'-'+a.i);
   }
   prior[key]=kind;
  }
  for(const k of Object.keys(prior))if(k.endsWith('-'+f.cam)&&!a.hints[k.split('-')[0]])delete prior[k]
 }
}
function report(date){
 const entries=D.events.filter(e=>day(e.created)===date);
 const changes=D.events.flatMap(e=>e.logs.filter(l=>day(l.at)===date).map(l=>({...l,id:e.id}))).sort((x,y)=>x.at-y.at);
 const totals=statuses.map((s,i)=>entries.filter(e=>e.state===i).length);
 return {entries,changes,totals,rate:entries.length?Math.round(100*(1-totals[0]/entries.length)):0}
}
function review(e,to,seat,reason){
 if(!reason.trim()||![[1,2],[3,0],[0],[0]][e.state].includes(to))return false;
 e.logs.push({from:e.state,to,seat,reason:reason.trim(),at:Date.now()});e.state=to;return true
}
