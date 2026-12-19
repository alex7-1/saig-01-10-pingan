'use strict'
// IDs in links always identify exactly one row. Group IDs only join related photos.
const Casebook=(()=>{
 let scope='field',source=0,edit=null
 const namesByScope={demo:'演练',field:'本机'}
 const of=f=>f?.sample||f?.exTrial||f?.demonstration?'demo':'field'
 const lane=e=>e.lane||of(byId(e.fid))
 const events=()=>Shift.rows().filter(e=>lane(e)===scope)
 const frames=()=>D.frames.filter(f=>of(f)===scope)
 const label=()=>namesByScope[scope]
 const number=e=>e.ticket?Shift.ticket(e.ticket):pad(e.n)+'-'+String(e.id).padStart(4,'0')
 const lookup=id=>Shift.rows().find(e=>e.id===Number(id))
 const forFrame=(f,n)=>{
  const choices=Shift.rows().filter(e=>e.n===n&&(e.fid===f.id||e.work15?.fid===f.id))
  return choices.find(e=>e.id===source)||choices[0]
 }
 function select(next){
  if(!Object.hasOwn(namesByScope,next))throw Error('分组无效')
  if(scope!==next){
   scope=next;source=0;edit=null;found=null;query='';tracks=[];selected=0
   reportContext=null;resetDrill()
   document.querySelector('#noticeFloat')?.remove()
  }
 }
 function initialise(){
  scope='field';source=0;edit=null;resetDrill()
  for(const e of D.events){
   e.lane??=of(byId(e.fid))
   e.pointName??=cams[e.cam]
  }
  D.next=Math.max(D.next||1,D.events.reduce((v,e)=>Math.max(v,e.id+1),1))
 }
 const show=f=>select(of(f))
 const showRecord=e=>{select(lane(e));source=e.id}
 function chooser(){
  if(![10,11,12,15].includes(tab))return ''
  const total={demo:0,field:0}
  for(const e of Shift.rows())if(e.state<2)total[lane(e)]++
  return `<div class="scope15"><div class="switch15" role="group" aria-label="数据分组">${['field','demo'].map(k=>btn((k==='field'?'本机采集':'演练样例')+' <b>'+total[k]+'</b>','lane:'+k,scope===k?'current':'','aria-pressed="'+(k===scope)+'"')).join('')}</div>
   <small>${label()}待办 · ${locker?'本机已加密':'刷新即清空'}</small>${canOpenLocal15()?btn(locker?'锁定席位':location.protocol==='file:'?'本机席位':'本机存档','localDesk','tiny'):''}</div>${Shift.bar()}`
 }
 function pin(e){
  if(!e||e.ticket||e.shared)throw Error('请回到协同交接处理')
  edit={id:e.id,state:e.state,index:e.logs.length,scope}
 }
 function check(){
  const e=lookup(edit?.id)
  if(!e||e.shared||e.ticket||edit.scope!==scope||e.id!==selected||e.state!==edit.state||e.logs.length!==edit.index)throw Error('记录已变，请重新核对')
  return e
 }
 function original(f,n){
  const e=forFrame(f,n)
  if(!e)return ''
  return `<div class="snapshot15"><div class="between"><b>原提示 · ${number(e)}</b>${badge(e.state)}</div><p>${esc(e.msg)}</p><small>${esc(e.pointName||cams[e.cam])}　${metaTime(e.t)}${e.retrospective?'　历史复查':''}</small>
   <div class="actions">${btn('查看复核','event:'+f.id,'primary')}${e.rules?btn('当时设置','rulesAt:'+e.id):''}</div></div>`
 }
 function links(f,n){
  const related=events().filter(e=>(e.fid===f.id||e.work15?.fid===f.id)&&e.n!==n)
  return related.length?'<div class="actions"><small>同图提示</small>'+related.map(e=>btn(number(e)+' '+named(e.n),'choose:'+e.id,'tiny')).join('')+'</div>':''
 }
 function openRules(id){
  const e=lookup(id)
  if(!e||!e.rules)return
  const p=e.rules,coords=a=>a?.map(x=>Math.round(x*100)+'%').join(' / ')||'未设'
  const details=({
   1:['面积 '+(p.area||'未填写')+' ㎡','黄橙红 '+p.limits?.join(' / '),'范围 '+coords(p.roi)],
   2:['禁行区 '+coords(p.noGo),'步行区 '+coords(p.walk),'速度 '+p.speed+' 公里/时，横宽 '+p.span+' 米'],
   3:['超过 '+p.down+' 秒后提示'],
   4:['前后各 5 张，实际关联 '+e.refs.length+' 张'],
   5:['窗口 '+p.period+' 秒，增加 '+p.rise+' 人','围聚 '+p.min+' 人，持续 '+p.dwell+' 秒','排除区 '+coords(p.white),'活动免提示 '+(p.exclude?p.from+' 至 '+p.to:'关闭')],
   6:['识别范围 '+(e.audit?.region?'目标框':'全图候选')],
   7:['按外观比对，候选 '+e.refs.length+' 张'],
   8:[(p.session?'仅本次取景 ':'启用时段 ')+p.start+' 至 '+p.end,'遮挡持续 '+p.linger+' 秒'],
   9:['人工选取的查图候选']
  })[e.n]||[]
  dialog('当时设置',`<b>${number(e)}　${named(e.n)}</b><small>${esc(e.pointName)}　${metaTime(e.t)}</small>${details.map(s=>'<div class="note">'+esc(s)+'</div>').join('')}${btn('关闭','close')}`)
 }
 // Reconstruct end-of-day state without letting later corrections rewrite history.
 function statusAt(e,until){
  let s=0
  for(const l of e.logs)if(l.at<until&&Number.isInteger(l.to))s=l.to
  return s
 }
 function dailyReport(date,all=events()){
  const start=Date.parse(date+'T00:00:00+08:00'),end=start+86400000
  const entries=[],received=[],carry=[],changes=[],pending=[]
  for(const e of all){
   if(e.created>=end)continue
   const list=e.logs.filter(l=>l.at>=start&&l.at<end)
   const prior=e.created<start&&statusAt(e,start)<2
   const touched=list.length>0
   if(e.created<start&&!prior&&!touched)continue
   const state=end>Date.now()?e.state:statusAt(e,end)
   const x={...e,state,prior,assigned:ownerAt(e,end),reopened:e.created<start&&!prior&&touched}
   entries.push(x)
   if(e.created>=start)received.push(x)
   if(prior)carry.push(x)
   if(state<2)pending.push(x)
   for(const l of list)changes.push({...l,id:e.id})
  }
  changes.sort((a,b)=>a.at-b.at)
  const totals=statuses.map((_,i)=>entries.filter(e=>e.state===i).length)
  return {entries,received,carry,changes,pending,totals,rate:entries.length?Math.round(100*(1-totals[0]/entries.length)):0}
 }
 function ownerAt(e,end){
  return e.logs.filter(x=>['assign','shift'].includes(x.op)&&x.at<end).at(-1)?.assignee||''
 }
 function task(e){
  const who=e.assigned||ownerAt(e,Infinity)
  const waiting=e.state<2?Math.max(0,Math.floor((Date.now()-e.created)/60000)):0
  return `<div class="task15"><span><small>${e.state<2?'当前负责':'经办席位'}</small><b>${esc(who||'未分配')}</b></span>
   ${e.state<2?`<span><small>待办时长</small><b>${waiting>=60?Math.floor(waiting/60)+'时'+waiting%60+'分':waiting+' 分钟'}</b></span>${e.shared||e.ticket?'':btn(who?'转交':'接手','assign:'+e.id,'tiny')}`:''}</div>`
 }
 function assign(id){
  const e=lookup(id)
  if(e?.state>=2||e?.id!==selected)throw Error('请重新选择待办')
  pin(e)
  dialog('分配待办',`<b>${number(e)}　${named(e.n)}</b>${field('席位代号','assignee',activeName,'text','maxlength="24"')}<label class="block">交接要点<textarea id="assignNote" maxlength="160" placeholder="请写明待核对的情况"></textarea></label><small>只在本机登记，不对外发送</small>${btn('确认登记','assignSave','primary')}`)
 }
 async function assignSave(){
  const e=check(),assignee=$('#assignee').value.trim(),reason=$('#assignNote').value.trim()
  if(!assignee||assignee.length>24||!reason||reason.length>160)throw Error('请填写席位和交接要点')
  const l={op:'assign',at:Date.now(),seat:activeName,assignee,reason,from:e.state,to:e.state}
  e.logs.push(l)
  try{await persist()}catch(err){e.logs.pop();throw err}
  pop.close();board();toast('已登记交接')
 }
 function change(k){
  if(k===scope)return
  select(k);navigate(tab)
 }
 Object.assign(handlers,{lane:change,rulesAt:openRules,assign,assignSave})
 return {of,lane,events,frames,number,label,select,show,showRecord,initialise,chooser,lookup,forFrame,pin,check,original,links,dailyReport,task,get scope(){return scope}}
})()

function handoverPanel(r){
 const current=rows=>rows.filter(e=>dayHit(e))
 const counts=[['carry','上班遗留',r.carry],['received','本班新增',r.received],['pending','待移交',r.pending]]
 return `<article class="card transfer15"><div class="between"><h2>值班交接</h2><small>${Casebook.label()} · ${date===day(Date.now())?'截至现在':'按当日记录'}</small></div><div class="switch15">
  ${counts.map(([k,label,rows])=>btn(label+' <b>'+current(rows).length+'</b>','transferList:'+k,k==='pending'&&current(rows).length?'waiting':'')).join('')}</div>
  ${current(r.pending).length?`<details><summary>移交清单　${current(r.pending).length} 条</summary>${current(r.pending).map(eventRow).join('')}</details>`:'<small>当前范围无待移交事项</small>'}</article>`
}
function dayText(r,date){
 const id=e=>Casebook.number(e),owner=e=>e.assigned||'未分配'
 const describe=e=>[id(e),e.work15?'工单 · '+e.work15.label+' · '+metaTime(e.work15.at):'',e.follow15?.text,e.prior?'上班遗留':e.reopened?'更正':'本班新增',e.retrospective?'历史复查':'',metaTime(e.created),names[e.n],e.pointName||cams[e.cam],imgLabel(byId(e.fid)),e.msg,statuses[e.state],owner(e)].filter(Boolean).join('　')
 return ['平安街区　值班日报　'+date+'（北京时间）',Casebook.label()+' · 仅限本机和导师席 · 含人工复核记录',
  '上班遗留 '+r.carry.length+' 条　接收 '+r.received.length+' 条　更正回流 '+r.entries.filter(e=>e.reopened).length+' 条　复核率 '+r.rate+'%',
  statuses.map((s,i)=>s+' '+r.totals[i]).join('　'),
  '交接编号　'+(r.pending.map(id).join('、')||'无'),'','待移交 '+r.pending.length+' 条',...r.pending.map(describe),
  '','本班明细（截至当日）',...r.entries.map(describe),...ReviewDesk.text(r.entries,date),'','当日操作',
  ...r.changes.map(l=>[id(Casebook.lookup(l.id)),clock(l.at),l.seat,reportAction(l),l.reason,l.ref||''].join('　'))].join('\r\n')
}
// Local archives never register an account or inherit a website role.
function canOpenLocal15(){
 return location.protocol==='file:'||!person&&signedIn&&(!locker||localMode&&locker.key.startsWith('street-archive15-'))
}
function localDesk(create=false){
 if(!canOpenLocal15())return
 const archived=location.protocol!=='file:'
 if(locker){
  dialog(archived?'本机存档':'本机席位','<p>已加密保存，请在原浏览器打开。</p>'+btn('锁定退出','lockSeat','primary'));return
 }
 dialog(archived?'本机存档':'本机席位',`<div class="actions">${btn(archived?'打开存档':'登录席位','localDesk',create?'':'primary')}${btn(archived?'新建存档':'新建席位','localCreate',create?'primary':'')}</div>
  ${field(archived?'存档代号':'席位代号','seatName','','text','maxlength="20" autocomplete="off"')}
  ${field('口令','seatCode','','password','maxlength="128" minlength="10" placeholder="至少 10 位"')}
  ${create?field('再输一次','seatAgain','','password','maxlength="128"'):''}
  <small>${create?'本次图片和工单仅加密保存在本机。清空网站数据或忘记口令后无法找回。':'切换后未保存的体验记录将清空。'}</small>
  <label><input type="checkbox" id="seatConsent"> ${create?'同意在本机保存':'已保存需要的记录'}</label>
  ${btn(create?'保存并进入':archived?'打开':'登录','unlockDesk:'+(create?1:0),'primary')}`)
}
Object.assign(handlers,{
 transferList:k=>{
  const rows=report(date)[k].filter(e=>dayHit(e))
  dialog(({carry:'上班遗留',received:'本班新增',pending:'待移交'})[k],`<small>${date}　${Casebook.label()} · ${rows.length} 条</small>${rows.map(eventRow).join('')||'<p>暂无记录</p>'}`)
 },
 localDesk:()=>localDesk(),localCreate:()=>localDesk(true),
 lockSeat:async()=>{
  if(!canOpenLocal15()||!locker)return
  await saving;clearCounter();clearFall();pop.close();pop.innerHTML=''
  locker=null;activeName='';signedIn=false;localMode=false;D=fresh();features.clear();Shift.reset();resetUI();Casebook.initialise()
  await Hub.enter(15)
 },
 unlockDesk:async k=>{
  if(!canOpenLocal15()||locker||!$('#seatName'))return
  const name=$('#seatName').value.trim(),code=$('#seatCode').value,create=!!Number(k)
  if(!/^[\p{L}\d_-]{2,20}$/u.test(name)||code.length<10||!$('#seatConsent').checked)throw Error('请核对代号、口令与勾选项')
  if(create&&code!==$('#seatAgain').value)throw Error('两次口令不一致')
  const old=D,seat=activeName,scope=Casebook.scope,chosen=create&&tab===10?selected:null
  const prefix=location.protocol==='file:'?'desk-offline-':'street-archive15-'
  try{
   await waitFor('打开席位',async()=>{
    await unlock(prefix+name,code,create,create?old:null)
    activeName=name;localMode=true
   })
  }catch(e){locker=null;D=old;activeName=seat;throw e}
  pop.close();pop.innerHTML='';features.clear()
  await beginDesk(true)
  if(create)Casebook.select(scope)
  else if(!Casebook.frames().length&&D.frames.length)Casebook.select('demo')
  navigate(10)
  if(chosen&&Casebook.lookup(chosen))handlers.choose(chosen)
 }
})
