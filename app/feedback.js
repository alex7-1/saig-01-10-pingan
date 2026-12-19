'use strict';
const ticketStates=['待受理','处理中','待补充','已改好','已关闭']
const feedbackButton=title=>!offlineCount&&signedIn&&!/^问题 #|邀请|反馈此处|修改口令|重置口令|修改名称|转交修改权/.test(title)?btn(ic('pick',15)+' 反馈','modalPick','tiny flat dialogPick'):''
function followScroll(){document.body.classList.toggle('belowTop',scrollY>105)}
addEventListener('scroll',followScroll,{passive:true})
const ticketBadge=s=>`<span class="stageCode stage${s}">${ticketStates[s]}</span>`
let picking=false,pickLocation=null,selectedTicket=null,ticketFilter=-1,pickKey='',pickBase='',selectedElem=null
const plainText=x=>x?.textContent?.trim().replace(/\s+/g,' ')||''
const pickAllowed=k=>/^(?:name\.(?:[1-9]|1[0-2])|point\.[0-3]|word\.[a-zA-Z0-9_.:-]{1,75})$/.test(k)
function tagWords(){
 if(!signedIn)return
 for(const group of ['metric','note','map','viewer','form2','scopeBar','chart','card']){
  $$('#view .'+group).forEach((el,i)=>{el.dataset.loc='region.'+group+'.'+i})
 }
 for(const el of $$('#view h2,#view h3,#view .metric small,#view button[data-act],.pagebar button[data-act]')){
  if(el.childElementCount||el.dataset.change||el.closest('#members,#case .trail,.logRow,.memberRow,.issueRow,#countPanel')||[13,14,16].includes(tab))continue
  const t=plainText(el),act=el.dataset.act||''
  if(!/^[\u3400-\u9fff]{2,10}$/.test(t)||(/^(choose|frame|zoom|route|source|tab|pin|filter|review|decide|clear|wipe|member|grant|leave|exit|demo|upload|save|drill|point|reportEvent|srv|reply|edit|pick|submit|close)(:|$)/.test(act))||act.length>35)continue
  if(!act&&[...names,...cams].includes(t))continue
  const id='word.'+tab+'.'+(act?act.replaceAll(':','_'):'h'+Array.from(t,s=>s.codePointAt(0).toString(16)).join(''))
  if(!pickAllowed(id))continue
  el.dataset.base=t;el.dataset.change=id
  if(prefs[id])el.textContent=prefs[id]
 }
}
new MutationObserver(tagWords).observe(shell,{childList:true,subtree:true})
function pickTarget(t){return t.closest('[data-change],[data-act],label,canvas,.map,.shot,.metric,.note,h1,h2,h3,.card,nav,header,article,#view,dialog')||$('#view')}
function stopPick(){
 picking=false;document.body.classList.remove('picking');$('#pickerStrip')?.remove()
 selectedElem?.classList.remove('targeted');selectedElem=null
}
function makeLocation(el=null){
 const area=el?.closest('.card,article,nav,header,dialog'),act=el?.closest('[data-act]')?.dataset.act||'',section=el?.closest('[id]')?.id||'view'
 const data=el?.closest('[data-change]')||(el?.matches('button,.metric')?el.querySelector('[data-change]'):null),node=el?.closest('[data-module]'),pos=el?.closest('[data-cam]')
 const id=+(el?.closest('[data-no]')?.dataset.no||act.match(/^(?:choose|reportEvent):(\d+)/)?.[1]||(el?.closest('#case')?selected:0))
 const evt=id&&D.events.find(x=>x.id===id),f=byId(evt?.fid||(tab<=9?focusId:undefined))
 const n=+(node?.dataset.module||evt?.n||(tab<=9?tab:tab===11?drill.n:0))
 const cam=+(pos?.dataset.cam??act.match(/^(?:pin|place|route):([0-3])$/)?.[1]??f?.cam??(tab===11?drill.cam:-1))
 const override=data?.dataset.change
 const modalTarget=$('#pop [data-act="apply"]')?'modal.config':$('#pop #files')?'modal.upload':$('#pop [data-act="demo"]')?'modal.samples':'id.view'
 const target=(override&&pickAllowed(override)?override:/^pin:[0-3]$/.test(act)?'point.'+cam:el?.closest('#pop')?modalTarget:act&&/^[a-zA-Z]+(?::\-?\d+){0,3}$/.test(act)?'act.'+act:el?.id?'id.'+section:el?.closest('[data-loc]')?.dataset.loc||'id.'+section)
 const safeTitle=el&&!el.closest('#members,.issueRow,.trail,.memberRow,.incident,.list,.itemRow,#case,.avatar,.logRow')&&el.matches('button,[data-change],h1,h2,h3,label')?plainText(el):''
 const areaTitle=tab===14?'账号管理':area?.querySelector('h2')?.childElementCount?'':plainText(area?.querySelector('h2'))
 const label=(plainText(data)||tab===14&&el?.matches('h2')&&'账号管理'||safeTitle||node&&names[n]||evt&&names[evt.n]||pos&&cams[cam]||el?.matches('canvas')&&'图表画面'||areaTitle||tabText(tab)).slice(0,68)
 return {tab,area:(areaTitle||tabText(tab)).slice(0,46),anchor:target,label,n:n<=9?n:0,cam:cam>=0&&cam<=3?cam:-1,sample:f?.sample||'',date:tab===11?date:'',no:evt?.id||0}
}
function showWhere(loc){
 return [...new Set([tabText(loc.tab),loc.area,loc.label,loc.n?names[loc.n]:'',cams[loc.cam],loc.no?'#'+loc.no:'',loc.date].filter(Boolean))].map(esc).join(' / ')
}
function composeAt(loc,base=''){
 stopPick();pickLocation=loc;pickKey=loc.anchor;pickBase=base||loc.label
 dialog('反馈此处',`<div class="scopeBar">${showWhere(loc)}</div>
 <label class="block">想改什么<textarea id="problem" maxlength="1200" rows="4" placeholder="写下问题或希望的改法"></textarea></label>
 <small>只提交位置和说明。请勿填写个人信息。</small>
 <div class="actions">${btn('提交问题','postIssue','primary')}${btn('重新点选','pick')}${writeOK()&&pickAllowed(pickKey)?btn('直接修改','directEdit'):''}${writeOK()&&loc.cam>=0?btn('点位参数','edit:params.'+loc.cam):''}${writeOK()&&loc.n?btn('业务状态','edit:status.'+loc.n):''}</div>`)
}
document.addEventListener('pointerover',e=>{
 if(!picking||e.target.closest('#pickerStrip'))return
 const target=pickTarget(e.target)
 if(target!==selectedElem){selectedElem?.classList.remove('targeted');selectedElem=target;target?.classList.add('targeted')}
},true)
document.addEventListener('pointerdown',e=>{if(picking&&!e.target.closest('#pickerStrip'))e.stopImmediatePropagation()},true)
document.addEventListener('click',e=>{
 if(!picking||e.target.closest('#pickerStrip'))return
 e.stopImmediatePropagation();e.preventDefault()
 const el=pickTarget(e.target)
 composeAt(makeLocation(el),el?.dataset.base)
},true)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&picking)stopPick()})
pop.addEventListener('close',()=>{if(picking&&$('#pickerStrip')?.parentElement===pop)stopPick()})
async function issuesPage(){
 const root=$('#view');root.innerHTML='<div class="blank">正在读取问题…</div>'
 await refreshDesk()
 const all=await api('issues')
 if(!root.isConnected)return
 const rows=all.filter(x=>ticketFilter===-1||x.state===ticketFilter)
 root.innerHTML=`<article class="card stack"><div class="between"><h2>${isBoss()||writeOK()?'全部问题':'我的问题'}</h2>${btn('刷新','reloadIssues','flat tiny')}</div>
 <div class="actions">${['全部',...ticketStates].map((s,i)=>btn(s+' '+(i?all.filter(x=>x.state===i-1).length:all.length),'ticketFilter:'+(i-1),ticketFilter===i-1?'primary':'')).join('')}</div>
 ${!person?'<small>仅显示本浏览器提交的体验问题。</small>':''}
 <div>${rows.map(q=>btn(`<div class="between"><b>#${q.id}　${esc(tabText(q.location.tab))}</b>${ticketBadge(q.state)}</div><p>${esc(q.body)}</p><small>${showWhere(q.location)}</small><div class="between"><small>${esc(q.authorName)}<tt-companion hidden data-seat="q${q.id}"></tt-companion> · ${metaTime(q.updated)}</small>${ic('arrow',15)}</div>`,'ticket:'+q.id,'issueRow')).join('')||'<div class="blank">暂无问题</div>'}</div></article>`
}
async function ticket(id){
 const q=selectedTicket=await api('issues/'+Number(id)),loc=q.location
 dialog('问题 #'+q.id,`<div class="between">${ticketBadge(q.state)}${btn('回到原处','locate','primary')}</div>
 <div class="scopeBar">${showWhere(loc)}</div>
 <div class="chatFeed">${[q,...q.conversation].map((r,ttIndex)=>`<div class="bubble"><small>${esc(r.author||q.authorName)}<tt-companion hidden data-seat="q${q.id}${ttIndex?'r'+ttIndex:''}"></tt-companion>　${metaTime(r.created)}</small><p>${esc(r.body)}</p>${r.choices?.length?'<div class="actions">'+r.choices.map((c,i)=>btn(esc(c),'choice:'+q.conversation.indexOf(r)+':'+i)).join('')+'</div>':''}</div>`).join('')}</div>
 ${writeOK()?`<div class="actions">${pickAllowed(loc.anchor)?btn('改此处','ticketEdit:text'):''}${loc.cam>=0?btn('改参数','ticketEdit:params'):''}${loc.n?btn('设状态','ticketEdit:status'):''}</div>
 ${select('处理状态','replyState',ticketStates,q.state)}${field('可选答复','choices','','text','placeholder="可不填，用竖线 | 分开，最多四项"')}`:''}
 <label class="block">回复<textarea id="replyText" rows="2" maxlength="1200" placeholder="填写处理结果或补充说明"></textarea></label>
 ${btn('发送回复','sendReply','primary')}`)
 const f=$('.chatFeed');f.scrollTop=f.scrollHeight
}
async function locate(){
 const l=selectedTicket.location;pop.close();reportContext=null
 const item=l.no&&l.sample?D.events.find(e=>e.id===l.no&&byId(e.fid)?.sample===l.sample&&e.n===l.n&&e.cam===l.cam):null
 if(l.tab===11){
  if(l.date)date=l.date
  drill={n:l.n||0,cam:l.cam,s:-1};tab=11;render()
 }else if(l.tab===10&&item){tab=10;selected=item.id;kind=0;state=point=-1;render()}
 else{
 const frame=l.sample&&D.frames.find(f=>f.sample===l.sample&&f.cam===l.cam)
 navigate(l.tab,frame?.id)
 }
 if(l.anchor==='modal.config'&&[1,2,3,5,8].includes(tab)&&liveUnit(tab)&&byId(focusId)){handlers.config();return}
 if(l.anchor==='modal.upload'&&tab<=12){handlers.upload();return}
 if(l.anchor==='modal.samples'){handlers.samples();return}
 for(let i=0;i<15;i++){
  await new Promise(r=>setTimeout(r,80))
  const candidates=$$('[data-change],[data-act],[data-loc],[id]')
  let el=candidates.find(x=>!x.closest('dialog')&&x.getClientRects().length&&(x.dataset.change===l.anchor||x.dataset.loc===l.anchor||'act.'+x.dataset.act===l.anchor&&(!l.no||item)||'id.'+x.id===l.anchor&&l.anchor!=='id.view'&&l.anchor!=='id.shell'))
  if(!el&&l.tab===10&&l.cam>=0&&l.anchor==='point.'+l.cam)el=$('[data-act="pin:'+l.cam+'"]')
  if(!el&&item)el=$('[data-no="'+item.id+'"]')||$('#case')
  if(!el&&l.n)el=$('[data-module="'+l.n+'"]')
  if(!el&&l.cam>=0)el=$('[data-cam="'+l.cam+'"]')
  if(!el&&i<14)continue
  el=el||$('#view');el.scrollIntoView({block:'center'});el.classList.add('located');setTimeout(()=>el.classList.remove('located'),5000);break
 }
 toast(l.no&&!item?'本机没有对应原图，已打开相关页面':'已定位到 '+l.label)
}
Object.assign(handlers,{
 modalPick:()=>{stopPick();picking=true;document.body.classList.add('picking');pop.insertAdjacentHTML('afterbegin','<div id="pickerStrip">点一下想反馈的位置'+btn('取消','cancelPick')+'</div>')},
 pick:()=>{pop.close();stopPick();picking=true;document.body.classList.add('picking');document.body.insertAdjacentHTML('beforeend','<div id="pickerStrip">点一下想反馈的位置'+btn('取消','cancelPick')+'</div>')},
 cancelPick:stopPick,directEdit:()=>editSetting(pickKey,pickBase),
 compose:()=>composeAt(makeLocation()),reportIssue:()=>composeAt({...makeLocation(),anchor:'id.dayResults',label:'提示明细'}),
 areaIssue:(n,c)=>composeAt({...makeLocation(),n:+n,cam:+c,label:+c>=0?cams[+c]:names[+n||10],anchor:+c>=0?'point.'+c:'name.'+(+n||10)}),
 serviceIssue:i=>composeAt({...makeLocation(),label:cacheHealth.groups[i],anchor:'act.srv:'+i}),
 postIssue:async()=>{const result=await api('issues',{location:pickLocation,text:$('#problem').value});ticketFilter=-1;await ticket(result.id);if(tab===13)await issuesPage()},
 reloadIssues:issuesPage,ticketFilter:i=>{ticketFilter=+i;return issuesPage()},ticket,locate,
 ticketEdit:mode=>{const q=selectedTicket,l=q.location;editSetting(mode==='text'?l.anchor:mode==='params'?'params.'+l.cam:'status.'+l.n,l.label,q.id)},
 choice:(i,j)=>{$('#replyText').value=selectedTicket.conversation[i].choices[j];$('#replyText').focus()},
 sendReply:async()=>{
 const id=selectedTicket.id
 await api('reply',{id,text:$('#replyText').value,state:writeOK()?+$('#replyState').value:undefined,choices:$('#choices')?.value.split(/[|｜]/).map(x=>x.trim()).filter(Boolean)})
 await ticket(id);if(tab===13)await issuesPage()
 }
})
startUI()
