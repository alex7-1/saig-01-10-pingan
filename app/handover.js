'use strict'
const Shift=(()=>{
 let current=null,pending=false,epoch=0,stamp=0,note='',pulling=false
 const available=()=>location.protocol!=='file:'&&!!person&&!!locker&&!localMode&&signedIn
 const prefix=1e9
 const name=id=>'席位 '+id
 const ticket=c=>'协'+String(c.id).padStart(5,'0')
 const actions={share:'转入协同',sign:'签收',pass:'转交',return:'退回复核',reopen:'更正',confirm:'再次确认',dismiss:'排除',close:'处置完成'}
 const reasons=['','已完成现场核查','已完成提醒','已完成记录','请求复查原图','补充复核','已核对原图']
 function active(){return available()&&current?.uid===person.id?current:null}
 function reset(){
  current=null;stamp=0;note='';pending=false;pulling=false;epoch++
 }
 function log(s){
  const assignee=name(s.recipient)
  return {at:s.at,seat:name(s.actor),op:'shift',assignee,action:actions[s.op],
   reason:reasons[s.reason]||assignee,from:s.was,to:s.next}
 }
 // No remote pictures. Only a source device may display the original or recheck the evidence.
 function rows(){
  const data=active()
  if(!data)return D.events
  const local=new Map(D.events.filter(e=>e.shared).map(e=>[e.shared.ref,e]))
  const remote=[],updated=new Map()
  for(const c of data.items){
   const src=local.get(c.ref)
   const id=prefix+c.id
   const e=src||{id,fid:'shift-'+id,t:c.observed,n:c.topic,cam:c.cam,pointName:cams[c.cam],lane:c.lane,
    msg:names[c.topic]+' · 来源席位已核对',created:c.created,logs:[],refs:[],metaOnly:true}
   const value={...e,state:c.state,assigned:name(c.owner),logs:[...e.logs,...c.steps.map(log)],ticket:c}
   if(src)updated.set(src.id,value)
   else remote.push(value)
  }
  return [...D.events.map(e=>updated.get(e.id)||e),...remote].sort((a,b)=>b.created-a.created||b.id-a.id)
 }
 function placeholder(id){
  if(typeof id!=='string'||!id.startsWith('shift-'))return
  const c=active()?.items.find(x=>'shift-'+(x.id+prefix)===id)
  return c?{id,cam:c.cam,t:c.observed,source:c.topic,metaOnly:true}:undefined
 }
 function refreshView(){
  if(!signedIn||runTask||pop.open||pending)return
  if($('.scope15')){$('.shiftBar')?.remove();$('.scope15').outerHTML=Casebook.chooser()}
  if(tab===10){
   const pos=$('.list')?.scrollTop||0
   board()
   if($('.list'))$('.list').scrollTop=pos
  }else if(tab===11)daily()
  else if(tab===15)business()
 }
 async function pull(force=false){
  if(!available()||pending||pulling)return
  const token=epoch
  pulling=true
  try{
   const data=await api('handover')
   if(epoch!==token||!available()||pending)return
   if(data.uid!==person.id){reset();throw Error('账号已切换，请重新登录')}
   const sig=JSON.stringify(data.items.map(x=>[x.id,x.rev]))
   const changed=!current||stamp!==sig||!!note
   current=data;stamp=sig;note=''
   if(force||changed)refreshView()
  }catch(e){if(token===epoch){note=e.status===401?'登录已失效':'协同未连接';if(force)refreshView()}}
  finally{if(token===epoch)pulling=false}
 }
 function bar(){
  if(!available())return ''
  const data=active()
  const mine=data?.items.filter(c=>c.owner===data.uid&&c.state<2&&c.lane===Casebook.scope).length||0
  return `<div class="shiftBar"><span>${esc(note||(data?'协同在线 · 待办 '+mine:'协同连接中'))}</span>${btn('我的交接','shiftMine','tiny')}${btn('刷新','shiftPull','tiny flat')}</div>`
 }
 function details(e){
  if(!available()||!e)return ''
  if(!e.ticket&&!e.shared){
   if(e.state!==1||NoticeDesk.pending(e))return ''
   return '<div class="actions">'+btn('协同交接','shiftShare:'+e.id,'primary')+'</div>'
  }
  const c=e.ticket
  if(!c)return `<div class="snapshot15">交接待同步 ${btn('重试','shiftRetry:'+e.id)}</div>`
  const me=person.id,mine=c.owner===me,mgr=c.creator===me||isBoss()
  const control=(op,title)=>btn(title,'shiftDo:'+e.id+':'+c.rev+':'+op,'tiny '+(['sign','close','confirm'].includes(op)?'primary':''))
  return `<div class="snapshot15"><div class="between"><b>${ticket(c)} · ${name(c.owner)}</b><span>${c.state===1?(c.accepted?'已签收':'待签收'):statuses[c.state]}</span></div>
   <small>${e.metaOnly?'原图保留在来源设备':'联动状态由协同台账更新'} · 第 ${c.rev} 版</small><div class="actions">
   ${c.state===1&&mine?(c.accepted?control('close','登记处置'):control('sign','签收')):''}
   ${c.state===1&&(mgr||mine)?control('pass','转交')+control('return','退回核图'):''}
   ${!c.state&&c.creator===me&&!e.metaOnly?control('confirm','再次确认')+control('dismiss','排除'):''}
   ${!c.state&&e.metaOnly?'<small>等待来源设备核对原图</small>':''}
   ${c.state>1&&mgr?control('reopen','更正'):''}
   ${btn('刷新','shiftPull','flat tiny')}</div></div>`
 }
 function seats(except){
  const members=active()?.seats.filter(s=>s.id!==except)||[]
  return `<label class="block">接收席位<select id="shiftOwner"><option value="">请选择</option>${members.map(s=>`<option value="${s.id}">${name(s.id)} · ${esc(s.display)}${s.id===person.id?'（本人）':''}</option>`).join('')}</select></label>`
 }
 async function share(id){
  if(!available())throw Error('请先登录')
  if(!active())await pull()
  const e=Casebook.lookup(id)
  if(!active()||!e||e.ticket||e.shared||e.state!==1||NoticeDesk.pending(e))throw Error('请刷新并核对交接状态')
  dialog('协同交接',`<b>${Casebook.number(e)} · ${named(e.n)}</b><small>${Casebook.label()} · 仅限已确认事项</small>${seats()}
   <p>仅同步题号、点位代号、时间和处置状态到本站。照片、备注和检索内容留在本机。</p>
   <label><input id="shiftConsent" type="checkbox"> 同意同步这条摘要</label>${btn('确认交接','shiftCommit:'+id+':0:share','primary')}`)
 }
 function prepare(id,rev,op){
  const e=Casebook.lookup(id)
  if(!available()||!e?.ticket||e.ticket.rev!==+rev||!Object.hasOwn(actions,op))throw Error('提示已变化，请刷新')
  dialog(actions[op],`<b>${ticket(e.ticket)} · ${named(e.n)}</b><small>${Casebook.label()} · ${esc(e.pointName)}　${metaTime(e.t)}</small>
   ${op==='close'?select('处置记录','shiftReason',['请选择',...reasons.slice(1,4)],0):op==='pass'?seats(e.ticket.owner):'<p>请核对此次交接和状态。</p>'}
   ${btn('确认'+(op==='pass'?'转交':'登记'),'shiftCommit:'+id+':'+rev+':'+op,'primary')}`)
 }
 async function commit(id,rev,op,retry=false){
  if(!available()||pending)throw Error('请检查当前席位')
  const e=Casebook.lookup(id)
  if(!e||!Object.hasOwn(actions,op))throw Error('未找到交接')
  const b={op,uid:person.id}
  const owner=Number($('#shiftOwner')?.value)
  if(op==='share'||op==='pass'){
   if(!retry&&!owner)throw Error('请选择接收席位')
   b.owner=owner
  }
  const old=epoch
  pending=true
  try{
   if(op==='share'){
    if(e.state!==1||e.ticket||NoticeDesk.pending(e))throw Error('请刷新交接')
    if(!retry){
     if(!$('#shiftConsent')?.checked||e.shared)throw Error('请确认仅同步摘要')
     e.shared={ref:uid(),owner}
     try{await persist()}catch(err){delete e.shared;throw err}
    }
    Object.assign(b,{ref:e.shared.ref,owner:e.shared.owner,topic:e.n,lane:Casebook.lane(e),cam:e.cam,observed:e.t})
   }else{
    if(!e.ticket||e.ticket.rev!==+rev)throw Error('记录已更新，请刷新核对')
    if(['confirm','dismiss'].includes(op)&&e.metaOnly)throw Error('请回到来源设备核图')
    Object.assign(b,{ref:e.ticket.ref,rev:+rev,reason:op==='close'?Number($('#shiftReason').value):({return:4,reopen:5,confirm:6,dismiss:6})[op]||0})
   }
   const data=await api('handover',b)
   if(old!==epoch||data.uid!==person?.id)return
   current=data;note='';stamp=JSON.stringify(data.items.map(x=>[x.id,x.rev]))
   pop.close();state=-1;pending=false
   if(tab===10&&selected===e.id&&Casebook.lookup(e.id))handlers.choose(e.id)
   else refreshView()
   toast('协同记录已更新')
  }catch(err){
   if(old===epoch){
    if(op==='share'&&err.status===400){
     // A definite validation rejection allows a new recipient. Network failures
     // keep the same reference for idempotent retry.
     const marker=e.shared
     delete e.shared
     try{await persist()}catch(saveError){e.shared=marker;throw saveError}
     pending=false
     if(retry)refreshView()
     else if(pop.open)$('#shiftConsent').checked=false
    }
    if(err.status===409){pending=false;pop.close();await pull(true)}
    if(!err.status&&e.shared){pop.close();pending=false;refreshView()}
   }
   throw err
  }finally{if(old===epoch)pending=false}
 }
 function list(){
  const mine=Casebook.events().filter(x=>x.ticket&&x.ticket.owner===person?.id&&x.state<2)
  dialog('我的交接','<small>'+Casebook.label()+' · '+mine.length+' 条</small>'+(mine.map(eventRow).join('')||'<p>本组无协同待办</p>'))
 }
 Object.assign(handlers,{shiftMine:list,shiftPull:()=>pull(true),shiftShare:share,shiftDo:prepare,shiftCommit:commit,shiftRetry:id=>commit(id,'0','share',true)})
 if(location.protocol!=='file:'){
  setInterval(()=>{if(!document.hidden&&!pop.open&&[10,11,15].includes(tab))pull()},18000)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull()})
 }
 return {rows,reset,pull,bar,details,placeholder,ticket}
})()
