'use strict';
function strip(frames,cur,act='frame',all=frames){
 const order=new Map(all.map((f,i)=>[f.id,i+1]))
 return '<div class="strip">'+frames.map((f,i)=>{
  const selected=f.id===cur,n=order.get(f.id)??i+1,tag='第'+n+'张',stamp=clock(f.t)
  const label='<img src="'+mini(f)+'" alt=""><b style="display:block">'+tag+'</b>'+stamp
  return btn(label,act+':'+f.id,'thumb '+(selected?'on':''),'aria-label="'+tag+'，'+stamp+'"'+(selected?' aria-current="true"':''))
 }).join('')+'</div>'
}
const metric=(title,value)=>`<div class="metric"><small>${title}</small><b>${value}</b></div>`;
function tile(f,actions,heading=''){
 return `<article class="tile card">${heading}${shot(f,'','zoom:'+f.id)}<small>${cams[f.cam]}　${clock(f.t)}</small><div class="actions">${actions}</div></article>`
}
function library(){
 const frames=Casebook.frames().filter(f=>(camFilter<0||f.cam===camFilter)&&(!origin||f.source===origin));
 $('#view').innerHTML=`<div class="stack"><div class="card filter">${select('点位','cam',cams,camFilter,'全部点位')}<label class="block">分组<select id="group"><option value="0">全部图片</option>${[...new Set(Casebook.frames().map(f=>f.source).filter(Boolean))].map(n=>'<option value="'+n+'" '+(origin===n?'selected':'')+'>'+names[n]+'</option>').join('')}</select></label><small>${frames.length} 张</small></div>
 <div class="grid">${frames.slice().reverse().map(f=>tile(f,btn('分析','inspect:'+f.id,'primary tiny')+btn('放大','zoom:'+f.id,'tiny'),'<b>'+esc(f.title)+'</b>')).join('')}</div></div>`;
 $('#cam').onchange=e=>{camFilter=+e.target.value;library()};$('#group').onchange=e=>{origin=+e.target.value;library()}
}
const mark=(key,text)=>btn(text,'draw:'+key,'mode '+(drawMode===key?'on':''));
const config=(text='调整参数')=>btn(text,'config');
const metrics=(...items)=>'<div class="form2">'+items.map(a=>metric(...a)).join('')+'</div>';
const shapeLabel=b=>({0:'衣着',1:'自行车',2:'汽车',3:'摩托',5:'客车',7:'货车',24:'背包',26:'手提包',28:'行李箱'}[b.cls]);
const possible=f=>f.boxes.filter(shapeLabel).sort((a,b)=>+(b.cls===28)-+(a.cls===28)||b.score-a.score);
function info(f,a,p,s){
 const d=a.dec,yes=a.hints[tab],seq=s.length>1,F=d.rank[0],note=v=>'<div class="note '+(yes?'amber':'')+'">'+v+'</div>',na='—';
 let body='';
 if(tab===1){
 body=Hub.checked(f)+metrics(['区域人数',a.n+' 人'],['密度（人/㎡）',a.level==null?'待标定':(a.n/p.area).toFixed(2)],['累计进 / 出',seq?a.traffic.enter+' / '+a.traffic.leave:na],['十分钟后',a.traffic.trend?a.traffic.trend.next.at(-1)+' 人':na])+
 `<div class="note" style="border-left:5px solid ${Logic.palette[a.level]||'#89a3bd'}">${a.level==null?'需填写实际面积':Logic.levels[a.level]+'提示 · '+p.area+' 平方米'}</div><small>黄 / 橙 / 红分界　${p.limits.join('　')}</small>`+
 '<canvas id="chart" class="chart"></canvas><small>虚线为直线推算，需至少三张同机位等间隔图片，跨度至少两分钟。</small><div class="actions">'+config('区域与阈值')+btn('核对人数','compare')+(f.countBoxes&&f.src&&Casebook.of(f)==='field'?btn('精查数人','open01:'+f.id,'primary'):'')+'</div>'
 }else if(tab===2){
 body=metrics(['行人',people(f).length],['机动车',a.vehicles.filter(car).length],['非机动车',a.vehicles.filter(bike).length],['累计过线',seq?a.passed:na])+note(ReviewSignals.singleNote(2,f,a)||'当前区域未触发提示')+
 metrics(['禁行区',a.ban.length+' 辆'],['步行区',a.path.length+' 辆'],['过线 左 / 右',seq?a.road.left+' / '+a.road.right:na],['区内 进 / 出',seq?a.road.totalIn+' / '+a.road.totalOut:na])+
 `<small>红框禁行 · 青框步行 · 黄线计次<br>非机动车横向估速　${a.maxspeed?a.maxspeed.toFixed(1)+' 公里/时':!seq?'缺连续图':(f.live||f.via)&&!p.roadReady?'请填路宽':'条件不足'}<br>同机位连续图中，车辆经过步行区至少两人附近才估速。</small>${config('速度与计线')}`
 }else if(tab===3){
 body=metrics(['倒地候选',d.down?'有':'未见'],['连续时长',seq?fallFmt(a.downTime)+' 秒':na])+note(yes||(d.down?'尚缺持续时间证据':'未触发倒地提示'))+
 `<small>设定 ${f.fallLimit??p.down} 秒　·　图间隔 ${f.dt||'—'} 秒</small>${config('调整计时')}`
 }else if(tab===4){
 body=note(ReviewSignals.singleNote(4,f,a)||(conflictEvidence(f).pause?conflictEvidence(f).label:'未触发冲突提示'))+metrics(['之前图片',Math.min(a.i,5)+' / 5'],['之后图片',Math.min(5,s.length-a.i-1)+' / 5'])+'<small>同批前后各取五张，缺图时按实际展示。</small>'
 }else if(tab===5){
 body=metrics(['有效人数',a.counts.at(-1)],['窗口增量',a.group.pendingRise&&!yes?'待核':'+'+a.delta],['中心聚集',a.group.groupSize+' / '+p.min+' 人'],['持续围聚',a.held+' 秒'])+note(a.muted?'已按活动时段静默':yes||(a.group.pendingRise?'可能增加 '+a.group.pendingRise+' 人，请核对前后图':'未触发聚集提示'))+
 `<canvas id="chart" class="chart"></canvas><small>${p.period} 秒内增加 ${p.rise} 人　·　围聚 ${p.dwell} 秒<br>排除区域　${p.white?'已设定':'未设置'}　·　活动时段　${p.exclude?p.from+' 至 '+p.to:'关闭'}</small>${config('聚集与时段')}`
 }else if(tab===6){
 body=note(yes||'未触发刀具提示')+metrics(['刀具置信度',d.confidence+'%'],['识别范围',d.knifeRect?'目标框':f.crop?'人工选区':f.contextOnly?'持物区':f.proposal?'局部候选':'全图待核'])+
 (f.contextOnly?'<small>物品未定位，已放大手臂附近</small>':'<small>模型参考分，需人工核对</small>')+(f.crop||d.knifeRect||f.proposal?'<canvas id="crop" class="crop"></canvas>'+btn('放大局部','bigcrop'):'<p class="note">未定位物品，请在原图框选</p>')
 }else if(tab===8){
 const prior=p.mask&&!a.active&&within(f.t,p.start,p.end)&&f.t<(p.enabledAt||0)
 const seen=prior&&Casebook.forFrame(f,tab)?.retrospective
 body=`<div class="between"><span class="state ${a.active?'':'off'}">${a.active?(f.session08?.mask?'取景时已开':'本时段已开'):prior?'启用前拍摄':p.mask?'不在时段':'提示关闭'}</span>${config('开关与时段')}</div><small>${p.start} 至 ${p.end}　·　持续 ${p.linger} 秒</small>`+
 (a.active?metrics(['全脸遮挡',d.mask?'候选':'未见'],['大件包裹',d.parcel?'候选':'未见'],['连续时长',seq?fallFmt(a.maskTime)+' 秒':na],['停留要求',p.linger+' 秒'])+note(yes||'当前未触发提示'):note(prior?(seen?'已历史复查':'可复查本组'):p.mask?'按拍摄时间判断':'仅值班人员按需开启'))+'<small>不按服装风格或身份判断。</small>'
 }else if(tab===7){
 const choices=possible(f);
 return `${routeFrom?btn('返回复核','choose:'+routeFrom,'primary'):''}${savedRoutes()}<h2>选取外观</h2>${choices.length?select('框内目标','target',choices.map((b,i)=>i+1+' · '+shapeLabel(b)),targetIdx)+btn('查找相似','track','primary'):'<p>未检出可检索目标，请更换图片。</p>'}<small>只比较衣着或物品，不做身份判断。绿色框为比对范围。</small>${tracks.length?routePanel():''}`
 }
 const semantic=[3,4,6].includes(tab)?'<small>场景参考　'+F[0]+'　/　'+d.rank[1][0]+'</small>':'';
 return Casebook.original(f,tab)+'<h2>本图分析</h2>'+body+semantic+noticeForImage(f,tab)+Hub.manualAction(f,tab)+Casebook.links(f,tab)+(tab===8&&D.prefs[f.cam].mask?btn('复查本组','rescan:'+f.id):'')
}
function analysisView(){
 const f=byId(focusId)||Casebook.frames().at(-1);if(!f||Casebook.of(f)!==Casebook.scope){$('#view').innerHTML=empty();return}focusId=f.id;
 const s=sequence(f),p=SignalLog.recorded(f),a=SignalLog.replay(f,analyze(f,s,false,p),p);
 const frames=Casebook.frames().filter(x=>!x.measure).filter(x=>!EDITION?x.source===tab||x.source===0||x.batch===f.batch:true);
 const tools=tab===1||tab===5?btn('热力','mode:heat','mode '+(heat==='heat'?'on':''))+btn('点位','mode:points','mode '+(heat==='points'?'on':''))+mark('roi','统计区')+(tab===5?mark('white','排除区'):'')+btn('还原','restore','mode'):tab===2?mark('walk','步行区')+mark('noGo','禁行区')+btn('还原','restore','mode'):tab===6?mark('crop','框选放大'):'';
 $('#view').innerHTML=`<div class="two"><article class="card stack"><div class="between"><h2>${cams[f.cam]}</h2><small>${day(f.t)}　${clock(f.t)}</small></div>
 <div class="actions">${tools}${btn('原图','zoom:'+f.id,'mode')}${drawMode?'<span class="tag">在图上拖动</span>':''}</div>
 <div class="viewer ${drawMode?'draw':''}"><canvas id="pic"></canvas><i class="labelAI">${imgLabel(f)}${f.title&&f.title!==imgLabel(f)?'　·　'+esc(f.title):''}</i></div>
 <div class="between"><small>${f.w} × ${f.h}　·　${f.sample?'演练预识别':'识别 '+f.ms+' 毫秒'}</small><small>${s.length>1?'连续图 '+(a.i+1)+' / '+s.length:'独立图片'}</small></div>
 ${tab===4&&s.length>1?'<h3>前后证据</h3>'+strip(s.slice(Math.max(0,a.i-5),a.i+6),f.id,'frame',frames):''}
 <h3>切换图片　<small>${frames.length} 张</small></h3>${strip(frames,f.id)}</article><article class="card stack">${info(f,a,p,s)}</article></div><div id="results" style="margin-top:16px"></div>`;
 if($('#target'))$('#target').onchange=e=>{targetIdx=+e.target.value;tracks=[];analysisView()};
 if($('#chart'))Paint.chart($('#chart'),tab===1?a.traffic:{counts:a.counts},f.dt||1);
 if(tab===7&&tracks.length)showRoute();
 drawFrame(f,a,p).catch(error);
 const el=$('.thumb.on');if(el)el.parentElement.scrollLeft=el.offsetLeft-el.parentElement.offsetLeft-90
}
async function drawFrame(f,a,p){
 const c=$('#pic'),im=await decode(getPic(f));if(c!==$('#pic'))return;
 const w=im.width,h=im.height,ctx=c.getContext('2d'),scale=Math.max(1,w/550);
 const box=(r,color,text='')=>{
 if(!r)return;const [l,t,x,y]=r;ctx.strokeStyle=color;ctx.lineWidth=2*scale;ctx.strokeRect(l*w,t*h,(x-l)*w,(y-t)*h);
 if(text){ctx.fillStyle=color;ctx.font='bold '+(12*scale)+'px Microsoft YaHei';const len=ctx.measureText(text).width+6;ctx.fillRect(l*w,t*h,len,17*scale);ctx.fillStyle='#112b3a';ctx.fillText(text,l*w+3,t*h+13*scale)}
 };
 const zone=[1,5].includes(tab);
 Paint.image(c,{im,boxes:f.check01?.boxes||f.countBoxes||people(f)},p.roi,zone?heat:'raw',tab===1?{vertical:(p.dir||0)<2,reverse:!!(p.dir%2),percent:p.gate}:null);
 if(tab===5)box(p.white,'#c1a0ff','排除');
 if(tab===2){
 box(p.walk,'#48ebcc');box(p.noGo,'#ff745d');ctx.strokeStyle='#ffdb62';ctx.lineWidth=2*scale;ctx.setLineDash([6,4]);ctx.beginPath();ctx.moveTo(w*p.gate/100,0);ctx.lineTo(w*p.gate/100,h);ctx.stroke();ctx.setLineDash([]);
 for(const b of [...people(f),...a.vehicles])box(rect(b),!b.cls?'#80dfff':bike(b)?'#ffcd50':'#75f4ba',!b.cls?'人':bike(b)?'非机':'机')
 }
 if(tab===2)for(const [x,y,u,v] of a.road.arrows){
  const angle=Math.atan2((v-y)*h,(u-x)*w)
  ctx.strokeStyle='#ffde65';ctx.lineWidth=3*scale;ctx.beginPath();ctx.moveTo(x*w,y*h);ctx.lineTo(u*w,v*h)
  for(const d of [-.54,.54]){ctx.moveTo(u*w,v*h);ctx.lineTo(u*w-12*scale*Math.cos(angle+d),v*h-12*scale*Math.sin(angle+d))}
  ctx.stroke()
 }
 if(tab===3&&a.dec.down&&FallRules.classify(f).box)box(rect(FallRules.classify(f).box),'#ffb541','姿态待核')
 if(tab===7){const b=possible(f)[targetIdx];if(b)box(target(b),'#50f0c9','比对')}
 if(tab===6&&$('#crop')){const r=f.crop||a.dec.knifeRect||f.proposal;box(r,'#ffcc77',f.crop?'手动框选':a.dec.knifeRect?'目标':f.contextOnly?'持物区':'候选区域');const g=$('#crop');g.width=600;g.height=Math.round(600*(r[3]-r[1])*h/((r[2]-r[0])*w));g.height=Math.min(1600,Math.max(60,g.height));g.getContext('2d').drawImage(im,r[0]*w,r[1]*h,(r[2]-r[0])*w,(r[3]-r[1])*h,0,0,g.width,g.height)}
 if(!drawMode){
  if(typeof Work15!=='undefined')Work15.still(c,f,a,p)
  return
 }
 const pt=e=>{const r=c.getBoundingClientRect(),cl=x=>Math.max(0,Math.min(1,x));return [cl((e.clientX-r.left)/r.width),cl((e.clientY-r.top)/r.height)]};
 let anchor,old;
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);anchor=pt(e);old=ctx.getImageData(0,0,w,h)};
 const area=e=>{const [x,y]=pt(e),[l,t]=anchor;return [Math.min(l,x),Math.min(t,y),Math.max(l,x),Math.max(t,y)]};
 c.onpointermove=e=>{if(anchor){ctx.putImageData(old,0,0);box(area(e),'#fff68c')}};
 c.onpointerup=async e=>{
 if(!anchor)return;
 const r=area(e);anchor=null;
 if(r[2]-r[0]<.03||r[3]-r[1]<.03){toast('请框选更大区域');analysisView();return}
 const k=drawMode;drawMode='';
 if(k==='crop'){const old=f.crop;f.crop=r;try{await persist()}catch(e){f.crop=old;error(e)}analysisView();return}
 if(k==='roi'&&tab===1){pendingArea=r;handlers.config();return}
 try{await revise({...p,[k]:r})}catch(e){error(e)}
 }
}
let pendingArea=null;
async function revise(p){
 const f=byId(focusId),old=D.prefs[f.cam],count=D.events.length,counter=D.next;
 D.prefs[f.cam]=p;
 if(tab===8){if(p.mask&&!old.mask)p.enabledAt=Date.now();if(!p.mask)delete p.enabledAt}
 else ingest(f.batch,tab,{retrospective:true});
 try{await persist()}catch(err){D.events.splice(0,D.events.length-count);D.next=counter;D.prefs[f.cam]=old;throw err}
 pop.close();pendingArea=null;analysisView();flashNotice(D.events.slice(0,D.events.length-count));toast(tab===8?(p.mask?'已开启，仅提示新图':'已关闭，原记录保留'):'已更新本组，原记录保留')
}
const settings={
 1:[['area','面积（平方米）'],['gate','进线位置（%）'],['L0','黄色起点'],['L1','橙色起点'],['L2','红色起点']],
 2:[['span','画面横宽（米）'],['speed','快速（公里/时）'],['gate','计线位置（%）']],
 3:[['down','持续秒数']],
 5:[['rise','突增人数'],['period','窗口秒数'],['min','围聚人数'],['dwell','围聚秒数'],['exclude','活动免提示','checkbox'],['from','开始时间','time'],['to','结束时间','time']],
 8:[['mask','开启提示','checkbox'],['linger','遮面秒数'],['start','开始时间','time'],['end','结束时间','time']]
};
Object.assign(handlers,{
 inspect:id=>{if(byId(id)?.measure)return navigate(1,id);if(EDITION)return navigate(EDITION,id);dialog('选择分析',`<div class="form2">${names.slice(1,10).map((s,i)=>btn(s,'openpic:'+(i+1)+':'+id)).join('')}</div>`)},
 openpic:(n,id)=>{pop.close();navigate(+n,id)},
 frame:id=>{if(tab===7&&tracks.length&&eligibleRoutes().some(x=>x.f.id===id))return handlers.candidate(id);focusId=id;routeFrom=0;targetIdx=0;drawMode='';tracks=[];analysisView()},
 draw:k=>{drawMode=k===drawMode?'':k;analysisView()},
 mode:k=>{heat=k;drawMode='';analysisView()},
 restore:async()=>{const p=D.prefs[byId(focusId).cam],def=fresh().prefs[0];drawMode='';if(tab===1){pendingArea=def.roi;handlers.config();return}await revise({...p,...(tab===2?{noGo:def.noGo,walk:def.walk}:{white:null,roi:def.roi})})},
 bigcrop:()=>dialog('局部放大','<img src="'+$('#crop').toDataURL()+'" alt="局部图">','zoom'),
 compare:()=>dialog('人工复点',field('参考人数','ref','')+btn('核对','difference','primary')+'<p id="diff"></p>'),
 difference:()=>{
  const n=+$('#ref').value
  if(!$('#ref').value||!Number.isInteger(n)||n<0)throw Error('请填非负整数')
  const f=byId(focusId),roi=D.prefs[f.cam].roi
  const raw=(f.countBoxes||people(f)).filter(b=>Logic.inside(b,roi)).length
  const res=Logic.compare(n,raw)
  $('#diff').textContent='模型原始 '+raw+' 人　相差 '+res.diff+' 人　'+(res.error==null?'参考为零，无法计算比例':'误差 '+res.error.toFixed(2)+'%')+(f.check01?'　修正后 '+analyze(f).n+' 人，未计入误差':'')
 },
 config:()=>{
 const f=byId(focusId),p=D.prefs[f.cam];
 dialog(cams[f.cam]+' · 参数',`<div class="form2">${settings[tab].map(([key,title,type])=>type==='checkbox'?'<label class="wide"><input id="v'+key+'" type="checkbox" '+(p[key]?'checked':'')+'> '+title+'</label>':field(title,'v'+key,key==='area'&&pendingArea?'':key.startsWith('L')?p.limits[+key[1]]:p[key],type||'number','step="any"')).join('')}</div><small>本机点位设置，已有提示保留。${pendingArea?'区域已变，请填写新面积。':''}</small>${btn('保存设置','apply','primary')}`);
 pop.onclose=()=>{pendingArea=null;pop.onclose=null}
 },
 apply:async()=>{
 const p=structuredClone(D.prefs[byId(focusId).cam]);
 for(const [key,title,type] of settings[tab]){
 const el=$('#v'+key),v=type==='checkbox'?el.checked:type==='time'?el.value:+el.value;
 if(!type&&(!(v>0)||!Number.isFinite(v)||v>100000||key==='gate'&&v>=100||['min','rise'].includes(key)&&!Number.isInteger(v))||type==='time'&&!v)throw Error('请检查'+title);
 if(key.startsWith('L'))p.limits[+key[1]]=v;else p[key]=v
 }
 if(!Logic.valid(p.limits))throw Error('请按黄、橙、红从小到大填写');
 if(tab===1)p.calibrated=true
 if(tab===2)p.roadReady=true
 if(pendingArea)p.roi=pendingArea;
 await revise(p)
 },
 rescan:id=>{
 const f=byId(id);if(!f||tab!==8||f.id!==focusId||!D.prefs[f.cam].mask)throw Error('请先开启本点位')
 dialog('历史复查',`<p>${esc(cams[f.cam])}　${sequence(f).length} 张</p><p>仅复查这组图片。重复结果不再登记，新增提示标为历史复查。</p>${btn('开始复查','rescanNow:'+id,'primary')}`)
},
rescanNow:async id=>{
 const f=byId(id);if(!f||tab!==8||f.id!==focusId||!D.prefs[f.cam].mask)throw Error('请重新选择图片')
 const count=D.events.length,counter=D.next
 try{ingest(f.batch,8,{retrospective:true});await persist()}catch(e){D.events.splice(0,D.events.length-count);D.next=counter;throw e}
 const added=D.events.length-count;pop.close()
 if(added)focusId=D.events[0].fid
 analysisView();toast('复查新增 '+added+' 条')
},
event:id=>{const f=byId(id),x=f&&Casebook.forFrame(f,tab);if(x)handlers.choose(x.id);else toast('本图未登记提示')}
})
