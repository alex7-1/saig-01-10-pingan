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
 const context=typeof Context16!=='undefined'?Context16:null
 const knives=f.boxes.filter(x=>x.cls===43&&x.score>=.43&&!context?.utensil(f,x));
 const down=FallRules.classify(f).down;
 const fight=!context?.solo(f)&&!conflictEvidence(f).pause&&check('冲突',26.3)&&m.冲突>Math.max(m.表演,m.拥抱)+.8&&people(f).length>=2;
 const long=Math.max(m.长刃||0,m.刀具||0),other=Math.max(m.雨伞||0,m.自拍杆||0,m.扇子||0,m.面包||0,m.收伞||0,m.纸卷||0,m.球拍||0,m.手杖||0)
 const contrast=long-other
 const slender=long>=24.9&&!context?.display(m)&&contrast>=1.5&&m.刀具>=24.5&&m.长刃>=24.5&&long>=rank[0][1]-.6
 const knife=!!f.local15?.blade||knives.length>0||!context?.ambiguous(f)&&(slender||long>=26&&contrast>1.45&&(check('刀具',26)||m.长刃>=27&&m.长刃>=rank[0][1]-.7));
 const face=Math.max(m.全脸面具||0,m.完整面具||0),normal=Math.max(m.日常口罩||0,m.口罩||0,m.节庆装扮||0,m.传统服饰||0)
 const mask=!!f.local15?.cover||!f.dark08&&!context?.indeterminate(f)&&face>=26&&face>normal-1.6&&(check('全脸面具',26,.6)||m.完整面具>=27&&m.完整面具>=rank[0][1]-.9);
 const parcelScore=Math.max(m.大箱||0,m.超大包裹||0)
 const parcel=!!f.local15?.parcel||!context?.loading(m,f)&&parcelScore>=26.2&&parcelScore>Math.max((m.行李箱||0)+.65,(m.普通快递||0)+.18,(m.拥抱||0)+.45,(m.纸卷||0)+.6)&&(check('大箱',26.2)||m.超大包裹>=rank[0][1]-.3);
 return {down,fight,knife,mask,parcel,rank,knifeRect:knives.length?rect(knives[0]):null,confidence:Math.round(knives.length?knives[0].score*100:f.local15?.confidence??Math.max(score('刀具')||0,m.长刃?100/(1+Math.exp(Math.max(other,...rank.filter(([k])=>k!=='刀具').map(x=>x[1]))-long)):0))}
}
function sequence(f){return D.frames.filter(x=>x.batch===f.batch&&x.cam===f.cam).sort((a,b)=>a.t-b.t)}
function analyze(f,seq=sequence(f),retrospective=false,settings=null){
 const p=settings||D.prefs[f.cam],i=seq.indexOf(f),frames=seq.slice(0,i+1),dt=f.dt;
 const inside=(x,r)=>Logic.inside(x,r),dec=evaluateFrame(f),hints={};
 const tell=(n,s)=>{if(enabled(n))hints[n]=s};
 const traffic=Motion15.traffic(frames,p)
 const n=traffic.counts.at(-1),level=(f.live||f.via)&&(!p.calibrated||f.zoom>1)?null:Logic.level(n,p.area,p.limits);
 if(level>=1)tell(1,Logic.levels[level]+'客流 · '+n+' 人 / '+p.area+' 平方米');
 const prev=frames.at(-2),vehicles=wheels(f),path=vehicles.filter(x=>inside(x,p.walk)),ban=vehicles.filter(x=>inside(x,p.noGo));
 const road=Motion15.road(frames,p)
 if((f.live||f.via)&&!p.roadReady)road.maxspeed=0
 const {maxspeed,passed,entered}=road
 if(!(f.zoom>1)&&(entered||maxspeed>=p.speed))tell(2,[entered?'驶入禁行区 '+entered+' 辆':'',maxspeed>=p.speed?'疑似快速穿行 '+maxspeed.toFixed(1)+' 公里/时':''].filter(Boolean).join(' · '))
 const positions=f.local15?.all
 const clocks={down:[],cover:[]}
 if(positions?.down)clocks.down=positions.down.map(({r})=>({r,...FallRules.chain(frames,r)}))
 if(positions?.cover&&p.mask)clocks.cover=positions.cover.map(({r})=>({r,seconds:Motion15.mask(frames,p,r)}))
 const evidence=clocks.down.length?clocks.down.reduce((a,b)=>a.seconds>b.seconds?a:b):FallRules.chain(frames)
 const downTime=evidence.seconds,maskTime=clocks.cover.length?Math.max(...clocks.cover.map(x=>x.seconds)):Motion15.mask(frames,p)
 if(FallRules.triggered(evidence,f.fallLimit??p.down))tell(3,'疑似倒地持续 '+(Math.floor(downTime*10)/10)+' 秒')
 const fight=Motion15.conflict(frames)
 if(fight.active)tell(4,'疑似激烈肢体冲突')
 const group=Motion15.crowd(frames,p),{counts,delta,held,muted}=group
 if(!(f.zoom>1)&&!muted&&(delta>=p.rise||held>=p.dwell))tell(5,[delta>=p.rise?'人数突增 '+delta+' 人':'',held>=p.dwell?'围聚 '+(Math.floor(held*10)/10)+' 秒':''].filter(Boolean).join(' · '));
 if(dec.knife)tell(6,(!dec.knifeRect&&dec.confidence<50?'长物待核 · 参考分 ':'疑似长刀类物品 · 参考分 ')+dec.confidence);
 const active=p.mask&&within(f.t,p.start,p.end)&&(retrospective||f.t>=(p.enabledAt||0));
 if(active&&(dec.parcel||dec.mask&&maskTime>=p.linger))tell(8,dec.parcel?'疑似超大包裹':'疑似持续全脸遮挡 '+(Math.floor(maskTime*10)/10)+' 秒');
 return {hints,traffic,road,group,fight,clocks,n,level,vehicles,path,ban,maxspeed,passed,downTime,maskTime,muted,counts,delta,held,active,dec,prev,i}
}
function record(n,f,msg,refs=[],code='',extra={}){
 const key=[n,f.batch,f.cam,code].join(':')
 if(D.events.some(e=>e.key===key))return
 const rules=structuredClone(f.measure||D.prefs[f.cam])
 if(f.fallLimit)rules.down=f.fallLimit
 if(n===8&&f.session08)Object.assign(rules,f.session08,{session:true})
 const e={id:D.next++,key,n,fid:f.id,cam:f.cam,t:f.t,msg,refs:[...new Set(refs.length?refs:[f.id])],state:0,logs:[],created:Date.now(),
  lane:typeof Casebook==='undefined'?'field':Casebook.of(f),pointName:cams[f.cam],rules,audit:{ms:f.ms||0,region:n===6?evaluateFrame(f).knifeRect:null},...extra}
 D.events.unshift(e)
 return e
}
function ingest(batch,only=0,{retrospective=false}={}){
 const fs=D.frames.filter(f=>!f.measure&&!f.libraryOnly&&f.batch===batch);
 const prior={};
 for(const f of fs){
  const s=sequence(f),a=analyze(f,s,retrospective);
  const marks=f.via&&typeof Labels15!=='undefined'&&!f.sample&&!f.exTrial&&!f.demonstration?
   Labels15.replay(f,a,D.prefs[f.cam]):[]
  for(const [k,msg] of Object.entries(a.hints)){
   const n=+k;if(!liveUnit(n)||only&&only!==n)continue;
   if(n===8&&!retrospective&&f.t<(D.prefs[f.cam].enabledAt||0))continue;
   const key=[k,f.cam].join('-');
   const kind=n===5?(Number(msg.includes('突增'))+2*Number(msg.includes('围聚'))):n===1?a.level:n===2?(a.road.entered?'驶入'+a.i:'')+(msg.includes('快速')?'速度':''):n===8?(a.dec.parcel?'包裹':'遮挡'):1;
   if(n===5?(kind&~(prior[key]||0)):prior[key]!==kind){
    const refs=n===4?s.slice(Math.max(0,a.i-5),a.i+6):[3,5,8,1,2].includes(n)?s.slice(0,a.i+1):[f];
    const hit=marks.filter(m=>m.n===n&&m.triggered),ids=n===3?FallRules.chain(s.slice(0,a.i+1)).refs:refs.map(y=>y.id)
    for(const [i,pin] of (hit.length?hit:[null]).entries()){
     const details=pin?{pin15:{...Labels15.summary(pin),batch:f.batch}}:{}
     const clue=hit.length>1?pin.text:msg
     record(n,f,clue,pin?.refs||ids,kind+'-'+a.i+(i?'-'+pin.key:''),{retrospective,automatic:!retrospective,...details})
    }
   }
   prior[key]=kind;
  }
  for(const k of Object.keys(prior))if(k.endsWith('-'+f.cam)&&!a.hints[k.split('-')[0]])delete prior[k]
 }
}
function report(date){return Casebook.dailyReport(date)}
function review(e,to,seat,reason){
 if(!reason.trim()||![[1,2],[3,0],[0],[0]][e.state].includes(to))return false;
 e.logs.push({from:e.state,to,seat,reason:reason.trim(),at:Date.now()});e.state=to;return true
}
