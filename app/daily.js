'use strict';
let drill={n:0,cam:-1,s:-1}
function resetDrill(){drill={n:0,cam:-1,s:-1}}
const units=Array.from({length:10},(_,i)=>i+1)
const liveUnit=n=>prefs['status.'+n]!=='维护'
const metaTime=t=>day(t)+' '+clock(t)
const dayHit=(e,n=drill.n,c=drill.cam)=>e&&(!n||e.n===n)&&(c<0||e.cam===c)
const stateHit=e=>drill.s<0||drill.s===4&&e.state!==0||drill.s===e.state
function stats(labels,values){
 return '<div class="summary">'+labels.map((v,i)=>btn(`<div><small>${textTag('word.stat'+tab+'_'+i,v)}</small><strong>${values[i]}</strong></div><i>${ic(['list','clock','eye','ok'][i],23)}</i>`,(tab===10?'homeStat:':'drill:s:')+[-1,0,1,tab===10?3:4][i],'stat '+(tab===11&&drill.s===[-1,0,1,4][i]?'chosen':''))).join('')+'</div>'
}
function eventRow(e){
 return btn(`<span class="entryNum">${Casebook.number(e)}</span><span class="entryIntro"><b>${e.work15?'工单 · ':''}${named(e.n)}　${esc(e.pointName||cams[e.cam])}</b><small>${e.prior?'上班遗留 · ':e.reopened?'更正 · ':''}${e.retrospective?'历史复查 · ':''}${esc(e.msg)}${e.assigned?' · '+esc(e.assigned):''}</small></span><span class="entryTime">${clock(e.created)}</span>${badge(e.state)}${ic('arrow',15)}`,'reportEvent:'+e.id,'itemRow','data-no="'+e.id+'"')
}
function miniIndex(n,rows){
 const hit=rows.filter(e=>dayHit(e,n===10?0:n)),wait=hit.filter(e=>e.state<2).length
 return `<div class="unitCell ${drill.n===n&&n<10?'activeCell':''}" data-module="${n}">${btn(`<div><span class="digit">${pad(n)}</span>${textTag('name.'+n,originalNames[n],'b')}${ic('arrow',15)}</div><div><small>${!liveUnit(n)?'维护中':wait?'待办 '+wait:'无待办'}</small><strong>${hit.length}<small> 条</small></strong></div>`,'drill:n:'+n,'unitMain')}${btn(ic('eye',14)+'查看状态','unit:'+n,'miniStatus')}</div>`
}
function daily(){
 const r=report(date),rows=r.entries.filter(e=>dayHit(e)),filtered=rows.filter(stateHit)
 const count=s=>rows.filter(e=>e.state===s).length
 const changes=r.changes.filter(l=>{let e=r.entries.find(o=>o.id===l.id);return dayHit(e)&&stateHit(e)})
 const reviewRate=rows.length?Math.round((rows.length-count(0))*100/rows.length):0
 const tool=`<div class="datePick">${btn('前一天','shift:-1')}<input type="date" id="reportDate" aria-label="日报日期" value="${date}">${btn('后一天','shift:1')}${btn('今天','shift:0','flat')}</div>`
 const scope=[drill.n?names[drill.n]:'全部业务',cams[drill.cam]||'全部点位',drill.s===4?'已复核':statuses[drill.s]||'全部状态']
 $('#view').innerHTML=`<div class="between dayToolbar">${tool}<small>北京时间 · 导出当前分组整日</small></div>
 ${handoverPanel(r)}
 ${stats(['本班合计','待复核','待处置','复核率'],[rows.length,count(0),count(1),reviewRate+'%'])}
 <div class="stack"><article class="card" id="modules">${titleBar('业务进度',btn('全部业务','drill:n:0','flat tiny'))}<div class="unitGrid">${units.map(n=>miniIndex(n,r.entries)).join('')}</div></article>
 <article class="card" id="points">${titleBar('点位状态',btn('全部点位','drill:cam:-1','flat tiny'))}<div class="pointGrid">
 ${cams.map((x,i)=>{const hits=r.entries.filter(e=>dayHit(e,drill.n,i));return btn(ic('pin')+`<span>${textTag('point.'+i,originalCams[i],'b')}<small>待办 ${hits.filter(e=>e.state<2).length}　共 ${hits.length} 条</small></span>`+ic('arrow',16),'drill:cam:'+i,drill.cam===i?'chosen':'','data-cam="'+i+'"')}).join('')}</div></article>
 <article id="dayResults" class="card stack"><div class="between"><h2>提示明细 <small>${filtered.length} 条</small></h2>${btn('重置筛选','resetDay','flat tiny')}</div>
 <div class="scopeBar">${esc(scope.join('　/　'))}</div><div class="actions">${btn('全部 '+rows.length,'drill:s:-1',drill.s<0?'primary':'')}${statuses.map((s,i)=>btn(s+' '+count(i),'drill:s:'+i,drill.s===i?'primary':'')).join('')}</div>
 <div class="actions">${btn('业务状态','unit:'+(drill.n||10))}${btn('进入业务','fromDay:'+(drill.n||10),'primary')}${drill.cam>=0?btn('点位详情','place:'+drill.cam):''}${btn('反馈此处','reportIssue','flat')}</div>
 <div>${filtered.map(eventRow).join('')||'<div class="blank">这组条件下没有提示</div>'}</div></article>
 ${ReviewDesk.recap(rows,date)}${noticeDaily()}<article class="card" id="dayActions">${titleBar('当日操作','<small>'+changes.length+' 条 · 按操作日</small>')}
 ${changes.map(l=>btn(`<span><b>${Casebook.number(Casebook.lookup(l.id))}　${esc(reportAction(l))}</b><small>${clock(l.at)}　${esc(l.seat)}　${esc(l.reason)}</small></span>`+ic('arrow'),'reportEvent:'+l.id,'rowLink','data-no="'+l.id+'"')).join('')||'<div class="blank">当日没有相关操作</div>'}</article>
 <article class="card" id="deskHealth">${titleBar('服务状态',btn('刷新','health','flat tiny'))}<div class="serviceGrid"></div></article></div>`
 $('#reportDate').onchange=e=>{date=e.target.value||day(Date.now());daily()}
 handlers.health()
}
function business(){
 $('#view').innerHTML=`<div class="stack">${Hub.launcher()}<article class="card topicDesk15"><div class="appsGrid subjects15">${units.map(n=>{
 const count=Casebook.events().filter(e=>(n===10||e.n===n)&&e.state<2).length
 return `<div data-module="${n}" class="appTile">${btn(`<span class="appNumber">${pad(n)}</span><span>${textTag('name.'+n,originalNames[n],'b')}<small>${liveUnit(n)?count?'待办 '+count:'暂无待办':'维护中'}</small></span>`+ic('arrow'),'paper:'+n,'appGo')}</div>`
 }).join('')}</div></article><article class="card">${titleBar('街区点位')}<div class="pointGrid">${cams.map((s,i)=>btn(ic('pin')+textTag('point.'+i,originalCams[i],'b')+ic('arrow'),'place:'+i,'','data-cam="'+i+'"')).join('')}</div></article>
 ${location.protocol==='file:'?'':`<article class="card">${titleBar('服务状态',btn('刷新','health','flat tiny'))}<div class="serviceGrid"></div></article>`}<div class="actions tools15">${btn('演练图库','samples')+btn('换图实测','examIndex')+btn('业务状态','units15')}</div></div>`
 if($('.serviceGrid'))handlers.health()
}
const srvDest=[14,14,13,16,14]
const srvInfo=['账号登录与邀请','唯一修改人','受理与回复','业务与点位','授权和设置变更']
const srvLabel=i=>[person?'已登录':'体验中',writeOK()?'可修改':isBoss()?'可转授':'仅查看',cacheHealth.count+' 项未结',writeOK()?'可修改':'仅查看',isBoss()||writeOK()?'可查阅':'需授权'][i]
function scopedPanel(n,cam=-1){
 if(tab===11){if(cam<0)cam=drill.cam;else n=drill.n} const today=tab===11?date:day(Date.now()),todayRows=report(today).entries.filter(e=>dayHit(e,n,cam))
 const title=cam>=0?(n?named(n)+' · ':'')+esc(cams[cam]):named(n||10)
 const frames=Casebook.frames().filter(f=>(!n||f.source===n||f.source===0)&&(cam<0||f.cam===cam))
 const latest=frames.reduce((last,f)=>Math.max(last,f.t),0)
 dialog(title+' · 状态',`<div class="between"><b>${today}</b><span class="state">${n&&!liveUnit(n)?'维护中':'开放'} · ${todayRows.length} 条</span></div>
 <div class="actions">${statuses.map((x,i)=>btn(x+' '+todayRows.filter(e=>e.state===i).length,'jumpDay:'+n+':'+cam+':'+i)).join('')}</div>
 <small>本机素材 ${frames.length} 张${latest?'　最近画面 '+metaTime(latest):''}</small>
 <div class="actions">${btn('看日报','jumpDay:'+n+':'+cam+':-1','primary')}${cam>=0?btn('点位列表','openPlace:'+cam):''}${n||cam<0?btn('进入业务','fromDay:'+(n||10)):''}${btn('反馈此处','areaIssue:'+n+':'+cam,'flat')}</div>
 ${cam>=0?'<h3>点位业务</h3><div class="actions">'+units.slice(0,9).map(i=>btn(named(i)+' '+report(today).entries.filter(e=>e.cam===cam&&e.n===i).length,'jumpDay:'+i+':'+cam+':-1',n===i?'primary':'')).join('')+'</div>':''}
 <h3>最近提示</h3>${todayRows.slice(0,4).map(eventRow).join('')||'<small>当天没有提示</small>'}
 ${writeOK()?(cam>=0?btn('点位参数','edit:params.'+cam):n?btn('业务设置','edit:status.'+n):''):''}`)
}
function rememberDay(){if(tab===11)reportContext={y:scrollY,date,drill:{...drill}}}
Object.assign(handlers,{
 homeStat:i=>{kind=selected=0;point=-1;state=+i;board();$('#queue')?.scrollIntoView({block:'nearest'})},
 shift:i=>{date=+i?day(Date.parse(date+'T00:00:00+08:00')+86400000*i):day(Date.now());daily()},
 resetDay:()=>{resetDrill();daily();$('#dayResults').scrollIntoView()},
 drill:(k,x)=>{drill[k]=k==='n'&&+x===10?0:+x;if(k!=='s')drill.s=-1;daily();$('#dayResults').scrollIntoView()},
 unit:n=>scopedPanel(+n===10?0:+n),place:i=>scopedPanel(0,+i),
 openPlace:i=>{pop.close();rememberDay();navigate(10);handlers.pin(i)},
 fromDay:n=>{
  pop.close();rememberDay();n=+n
  const cam=reportContext?drill.cam:-1
  const e=reportContext&&report(date).entries.find(e=>dayHit(e,n===10?drill.n:n,cam)&&stateHit(e))
  const frame=cam>=0&&Casebook.frames().find(f=>f.cam===cam&&!f.measure&&(f.source===n||!f.source))
  if(e?.metaOnly&&n!==10)return handlers.choose(e.id)
  navigate(n,n===10?undefined:e?.fid||frame?.id)
  if(n===10&&reportContext){kind=drill.n;point=cam;state=drill.s;selected=e?.id||0;board()}
  else if(n===9&&cam>=0&&$('#location'))$('#location').value=String(cam)
  else if(n<9&&cam>=0&&!e&&!frame)toast('该点位暂无匹配画面，已打开业务首页')
 },
 reportEvent:id=>{pop.close();rememberDay();handlers.choose(id);$('#case')?.scrollIntoView({block:'nearest'})},
 backDaily:()=>{const r=reportContext;if(!r)return navigate(11);date=r.date;drill=r.drill;reportContext=null;tab=11;render();scrollTo(0,r.y)},
 jumpDay:(n,c,s)=>{pop.close();if(tab!==11)date=day(Date.now());tab=11;reportContext=null;drill={n:+n,cam:+c,s:+s};render();$('#dayResults').scrollIntoView()},
 health:async()=>{
  const grid=$('.serviceGrid');if(!grid)return
  if(location.protocol==='file:'){grid.innerHTML=btn('本机席位 · '+(locker?'已登录':'体验中'),'localDesk','rowLink')+btn('离线识别 · 查看自测','examIndex','rowLink');return}
  grid.innerHTML='<small>正在查询…</small>'
  try{cacheHealth=await api('health')
  grid.innerHTML=cacheHealth.groups.map((s,i)=>btn(`<span>${esc(s)}<small>${srvLabel(i)}</small></span>`+ic('arrow',16),'srv:'+i,'rowLink')).join('')
  }catch{grid.innerHTML=btn('连接失败，重试','health')}
 },
 srv:i=>{i=+i;dialog(cacheHealth.groups[i],`<div class="between"><b>${srvInfo[i]}</b><span class="state">${srvLabel(i)}</span></div><small>服务连接成功　${metaTime(cacheHealth.time)}</small>
 ${i===1&&isBoss()?btn('查看授权','serviceGo:1','primary'):i===4&&!(isBoss()||writeOK())?'<p>仅管理员和修改人可查阅操作记录。</p>':btn(['账号管理','查看权限','查看反馈','查看设置','操作记录'][i],'serviceGo:'+i,'primary')}${btn('反馈此处','serviceIssue:'+i)}`)},
 serviceGo:i=>{pop.close();if(+i===4)return handlers.audit();navigate(srvDest[i])}
})
