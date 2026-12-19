'use strict';
const noticeTypes=[1,2,3,4,5,6,8]
const needsDesk=e=>!e.ticket&&!e.shared&&[3,4,6,8].includes(e.n)&&e.state<2
function flashNotice(rows){
 const e=rows.find(x=>x.n===3&&needsDesk(x))||rows.find(needsDesk)
 if(!e)return
 document.querySelector('#noticeFloat')?.remove()
 const node=document.createElement('div')
 node.className='ndBand';node.id='noticeFloat';node.setAttribute('role','alert')
 node.innerHTML=NoticeDesk.bell+'<div><b>'+esc(e.msg)+'</b><small>'+esc(cams[e.cam])+' · 待人工核对</small></div>'+btn('查看提醒','notice:'+e.id)+btn('×','dismissNotice','','aria-label="收起提醒"')
 document.body.append(node);setTimeout(()=>node.remove(),15000)
}
const noticeLink=()=>`<a href="dispatch.html" class="ndDemoEntry" target="_blank" rel="noopener noreferrer">${NoticeDesk.bell}联动演练</a>`
function noticeSummary(){
 const relevant=Casebook.events().filter(needsDesk)
 const e=relevant.find(e=>e.n===3&&e.state===0)||relevant.find(e=>e.n===8&&e.state===0)||relevant.find(e=>NoticeDesk.pending(e))||relevant[0]
 return `<div class="ndLabLink">${noticeLink()}<small>第 03、08、10 题　·　仅本机模拟</small></div>`+
 (e?`<div class="ndBand" role="status">${NoticeDesk.bell}<div><b>${esc(cams[e.cam])} · ${esc(e.msg)}</b><small>${NoticeDesk.status(e)}　·　共 ${relevant.length} 条待办</small></div>${btn('查看提醒','noticeQueue')}</div>`:'')
}
function noticeFor(e){
 if(e.ticket||e.shared||!noticeTypes.includes(e.n))return ''
 return `<div class="ndLaunch">${btn(NoticeDesk.bell+(e.state>1?'联动记录':'模拟通知')+'　·　'+NoticeDesk.status(e),'notice:'+e.id,'','data-no="'+e.id+'"')}<small>演练专用　·　不拨号，不外发</small></div>`
}
function noticeForImage(f,n){
 if(![3,4,6,8].includes(n))return ''
 const e=Casebook.forFrame(f,n)
 return e?noticeFor(e):''
}
function readNoticeLogs(events,on){
 return events.flatMap(e=>e.logs.filter(x=>x.op&&x.unit&&day(x.at)===on).map(x=>({e,x}))).sort((a,b)=>b.x.at-a.x.at)
}
function noticeDaily(){
 const rows=readNoticeLogs(report(date).entries.filter(e=>dayHit(e)&&stateHit(e)),date)
 if(!rows.length)return ''
 return `<article class="card" id="noticeDay">${titleBar('模拟通知','<small>发出 '+rows.filter(i=>i.x.op==='sent').length+'　签收 '+rows.filter(i=>i.x.op==='signed').length+'　撤回 '+rows.filter(i=>i.x.op==='cancelled').length+'</small>')}${rows.map(({e,x})=>btn(`<span><b>#${e.id}　${esc(x.reason)}</b><small>${clock(x.at)}　${esc(cams[e.cam])}　${esc(x.ref)}</small></span>`+ic('arrow'),'notice:'+e.id,'rowLink','data-no="'+e.id+'"')).join('')}</article>`
}
const reportAction=x=>x.op==='shift'?x.action:x.op==='assign'?'交给 '+x.assignee:x.op&&x.unit?'模拟联动':statuses[x.from]+' → '+statuses[x.to]
function quickNotice(){
 const matches=Casebook.events().filter(needsDesk).sort((a,b)=>Number(b.n===3)-Number(a.n===3)||b.created-a.created)
 dialog('联动提醒',`<small>只模拟通知，不会联系真实单位。</small>${matches.map(e=>btn(`<span><b>${esc(cams[e.cam])} · ${esc(e.msg)}</b><small>${clock(e.t)}　${NoticeDesk.status(e)}</small></span>`+ic('arrow'),'notice:'+e.id,'rowLink')).join('')||'<p>没有待办提醒</p>'}`)
}
function noticeWindow(id){
 document.querySelector('#noticeFloat')?.remove()
 const e=typeof Casebook==='undefined'?D.events.find(r=>r.id===Number(id)):Casebook.lookup(id)
 if(e?.ticket||e?.shared){pop.close();return handlers.choose(id)}
 if(!e||!noticeTypes.includes(e.n))throw Error('请重新选择提示')
 const fs=(e.refs.length?e.refs:[e.fid]).map(byId).filter(Boolean)
 const frames=fs.map(f=>({sample:!!(f.sample||f.exTrial),t:f.t,src:getPic(f)}))
 dialog('联动演练','<div id="noticeBox"></div>','ndWindow')
 pop.scrollTop=0
 NoticeDesk.mount($('#noticeBox'),{e,loc:e.pointName||cams[e.cam],actor:activeName,frames,save:async()=>{
  const closeButton=pop.querySelector('[data-act="close"]')
  const lock=e=>e.preventDefault()
  closeButton.disabled=true;pop.addEventListener('cancel',lock)
  try{await persist()}finally{closeButton.disabled=false;pop.removeEventListener('cancel',lock)}
 },updated:()=>{
  if(tab===10){const y=$('.list')?.scrollTop||0;board();if($('.list'))$('.list').scrollTop=y}
  else if(tab===11)daily()
  else if(tab===3&&fallMode)fallUI()
  else if([3,4,6,8].includes(tab))analysisView()
 }})
}
const priorReview=handlers.review,priorDecide=handlers.decide
function allowReview(){
 const e=D.events.find(x=>x.id===selected)
 if(e&&NoticeDesk.pending(e))throw Error('还有模拟通知待签收，请先签收或撤回。')
}
Object.assign(handlers,{
 notice:noticeWindow,noticeQueue:quickNotice,dismissNotice:()=>document.querySelector('#noticeFloat')?.remove(),
 review:i=>{allowReview();return priorReview(i)},
 decide:i=>{allowReview();return priorDecide(i)}
})
