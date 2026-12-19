'use strict';
// Local exercise only. No network transport, phone link, directory lookup or identity lookup.
const NoticeDesk=(()=>{
 const renderText=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
 const time=t=>new Date(t+288e5).toISOString().slice(11,19)
 const roles={
  care:['急救中心','到场评估','M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'],
  watch:['辖区派出所','协助核查','M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8.5 11.5l2.5 2.5 5-5'],
  patrol:['街区巡逻队','现场查看','M3 17v-6l2-5h14l2 5v6H3zM5 17v3m14-3v3M4 11h16m-13 3h1m8 0h1M10 3h4'],
  duty:['值班指挥室','协调支援','M3 14v-3a9 9 0 0 1 18 0v3M3 12h4v6H3zm14 0h4v6h-4zM19 18q0 3-7 3']
 }
 const symbol=(d,s=21)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
 const bell=symbol('M4 17h16l-2-3V9a6 6 0 0 0-12 0v5l-2 3M10 20q2 3 4 0M12 2v1',23)
 const chevron=symbol('M9 5l7 7-7 7',15)
 const states=['待核对','已核对','已排除','已处置']
 const safeSrc=s=>typeof s==='string'&&(/^(?:data:image\/(?:png|jpeg|webp);base64,|blob:|app\/pics\/[a-z]\d+\.(jpg|png)$|app\/ex12\/(?:[CD][1-6][ab]\.png|[zyhn]\d{1,2}\.jpg)$)/.test(s))?s:''
 function describe(e){
  if(e.demoBulletin)return {title:'虚构协查通报',memo:'演练档案提示有既往案件记录，须由授权单位核实。',units:['watch','duty'],reason:'已核对模拟来函，申请核查通报'}
  if(e.n===3)return {title:'疑似倒地，需要核查',memo:'是否受伤尚不明确，请到场查看并评估是否需要救助。',units:['care','watch','patrol'],reason:'已核对倒地画面，申请到场查看'}
  if(e.n===8&&/遮/.test(e.msg))return {title:'持续遮面，待核查',memo:'画面仅提示面部遮挡，不能据此判断身份、意图或过往记录。',units:['patrol','watch','duty'],reason:'已人工查看画面，申请核实现场情况'}
  if(e.n===8)return {title:'大件物品提示',memo:'请核对画面与现场情况，不根据携带物品判断人员身份。',units:['patrol','duty','watch'],reason:'已核对大件物品提示，申请现场查看'}
  if(e.n===4)return {title:'疑似肢体冲突',memo:'需人工核查前后画面，确认是否需要现场协助。',units:['watch','patrol','care'],reason:'已核对画面，需要现场协助'}
  if(e.n===6)return {title:'疑似长刀类物品',memo:'仅为物品外形提示，请核对原图，不能直接认定物品性质。',units:['watch','patrol','duty'],reason:'已查看物品提示，需现场核实'}
  if(e.n===1||e.n===5)return {title:'客流情况核查',memo:'请核实现场客流和通行情况。',units:['duty','patrol','watch'],reason:'已核对现场提示，申请协助疏导'}
  return {title:'现场情况核查',memo:'请核实现场情况。仅传递模拟文字，不提供照片或身份信息。',units:['patrol','duty','watch'],reason:'已查看线索，申请现场核查'}
 }
 const sends=e=>e.logs.filter(x=>x.op==='sent')
 const active=(e,key)=>{
  const last=e.logs.slice(e.logs.findLastIndex(x=>x.to===0)+1).filter(x=>x.unit===key&&x.op).at(-1)
  return last&&last.op!=='cancelled'?last:null
 }
 const pending=e=>Object.keys(roles).some(k=>active(e,k)?.op==='sent')
 const status=e=>e.state===1?(pending(e)?'待签收':Object.keys(roles).some(k=>active(e,k)?.op==='signed')?'已签收':'待通知'):states[e.state]
 const label=(e,loc)=>e.demoBulletin?'演练协查单 · 仅供核验':loc+'　·　'+time(e.t)
 function append(e,actor,op,key){
  const d=describe(e),old=e.state
  let to=old,reason='',ref='',unit=''
  if(op==='confirm'&&old===0){to=1;reason=d.reason}
  else if(op==='exclude'&&old===0){to=2;reason=e.demoBulletin?'人工排除，演练通报无需转交':'经人工复核，本条提醒不需要通知'}
  else if(op==='close'&&old===1&&!pending(e)&&d.units.some(k=>active(e,k)?.op==='signed')){to=3;reason='已人工核对模拟回执，结束本次处置'}
  else if(op==='reopen'&&(old===2||old===3)){to=0;reason='手动重新复核'}
  else if(old===1&&d.units.includes(key)){
   const current=active(e,key)
   unit=key
   if(op==='sent'&&!current){
    ref='演练-'+String(e.id).padStart(3,'0')+'-'+String(sends(e).length+1).padStart(2,'0')
    reason='模拟通知已发出 · '+roles[key][0]
   }else if(op==='signed'&&current?.op==='sent'){
    ref=current.ref;reason='模拟签收 · '+roles[key][0]
   }else if(op==='cancelled'&&current?.op==='sent'){
    ref=current.ref;reason='模拟通知已撤回 · '+roles[key][0]
   }
  }
  if(!reason)throw Error('状态已变化，请核对后再操作。')
  const item={from:old,to,reason,seat:actor,at:Date.now(),op,unit,ref}
  e.logs.push(item);e.state=to
  return item
 }
 function mount(root,params){
  const {e,loc,frames,actor}=params
  let busy=false,index=frames.length-1,notice=''
  const d=describe(e)
  const control=(op,text,c='',key='',disabled=false)=>`<button type="button" data-notice="${op}" data-key="${key}" class="ndButton ${c}" ${disabled?'disabled':''}>${text}</button>`
  const imageCard=()=>!frames.length?`<div class="ndFile"><div>模拟来函　/　虚构档案</div><b>协查单　演练甲</b><p>历史记录　有既往案件记录（虚构）</p><p>核查结果　尚未核实</p><small>独立的虚构通报，未匹配照片，未查询任何人员数据库。</small></div>`:
  `<div class="ndEvidence"><div class="ndImage"><img src="${renderText(safeSrc(frames[index].src))}" alt="第 ${index+1} 张复核图"><span>${frames[index].sample?'合成演练图':'本机图片'} · ${time(frames[index].t)}</span></div>
  ${frames.length>1?'<div class="ndFrames">'+frames.map((f,i)=>control('photo','<img src="'+renderText(safeSrc(f.src))+'" alt="第 '+(i+1)+' 张"><span>'+time(f.t)+'</span>',i===index?'ndActive':'',i)).join('')+'</div>':''}</div>`
  const department=key=>{
   const [name,job,icon]=roles[key],last=active(e,key),recipient=last?.op==='sent'?'待签收':last?.op==='signed'?'已模拟签收':job
   return `<div class="ndDept" data-unit="${key}"><span class="ndUnitIcon">${symbol(icon,23)}</span><div class="ndDeptText"><b>${name}</b><small>${recipient}${last?' · '+time(last.at):''}</small></div>
   ${last?.op==='sent'&&e.state===1?control('signed','模拟签收','ndAccept',key):last?'<span class="ndDone">已签收</span>':control('sent','模拟通知','ndBlue',key,e.state!==1)}
   ${last?.op==='sent'&&e.state===1?'<div class="ndReceipt"><span>'+renderText(last.ref)+'</span>'+control('cancelled','撤回','ndLink',key)+'</div>':''}</div>`
  }
  function paint(){
   const unconfirmed=e.state===0,done=e.state>1
   const title=e.demoBulletin?'协查来函':'第 '+String(e.n).padStart(2,'0')+' 题'
   root.innerHTML=`<div class="ndPanel">
   <div class="ndAlarm">${bell}<div><small>${title}　·　${renderText(label(e,loc))}</small><strong>${d.title}</strong></div><span class="ndFlag">${status(e)}</span></div>
   <div class="ndColumns"><div class="ndFacts">
   ${imageCard()}
   <div class="ndCopy"><b>${renderText(e.msg)}</b><p>${d.memo}</p></div>
   ${unconfirmed?`<div class="ndAct">${control('confirm',e.demoBulletin?'已核对来函':'已核对画面','ndBlue') }${control('exclude','排除提醒')}</div>`:''}
   </div>
   <div class="ndTarget"><div class="ndRow"><h3>通知单位</h3><span class="ndLocal">仅本机模拟</span></div>
   <div class="ndText">${done?(e.state===2?'已排除，未发出新通知。':'处置已结束。'):unconfirmed?'先人工核对，再点选接收单位。':'点对应单位即模拟发送，不会拨号或外发。'}</div>
   ${!done?'<div class="ndPreview"><b>模拟内容</b><span>'+renderText((e.demoBulletin?'演练来函':loc+' · '+time(e.t))+'，'+e.msg+'。'+(e.n===3?'请到场核实是否需要救助。':'请人工核查。'))+'</span></div>':''}
   ${done?control('reopen','重新复核'):d.units.map(department).join('')}
   ${e.state===1&&d.units.some(k=>active(e,k)?.op==='signed')?control('close','登记处置','ndBlue ndWide','',pending(e)):''}
   <div id="ndResult" class="ndResult" role="status">${renderText(notice)}</div></div></div>
   <details class="ndLog" ${e.logs.length?'open':''}><summary>操作记录　${e.logs.length+1} 条</summary>
   ${[...e.logs].reverse().map(x=>`<div><time>${time(x.at)}</time><span>${renderText(x.reason)}<small>${renderText(x.seat)}　${renderText(x.ref)}</small></span></div>`).join('')}
   <div><time>${time(e.created)}</time><span>${e.demoBulletin?'收到虚构演练来函':'系统生成提示，等待人工复核'}</span></div></details></div>`
  }
  root.onclick=async ev=>{
   const b=ev.target.closest('[data-notice]')
   if(!b||!root.contains(b)||b.disabled||busy||ev.detail>1)return
   const op=b.dataset.notice,k=b.dataset.key
   if(op==='photo'){index=+k;paint();return}
   busy=true;const prev=e.state,len=e.logs.length
   try{
    const record=append(e,actor,op,k)
    await params.save?.(record)
    notice=op==='sent'?'已模拟发送至'+roles[k][0]+'，没有真实外发。':op==='signed'?'已生成本机模拟回执。':op==='confirm'?'核对完成，等待你选择单位。':record.reason
   }catch(err){e.state=prev;e.logs.length=len;notice=err.message||'操作未保存'}
   finally{busy=false;paint();params.updated?.(e);if(op==='confirm')root.querySelector('.ndTarget')?.scrollIntoView({block:'nearest'})}
  }
  paint()
 }
 return {mount,describe,active,pending,status,sends,bell,chevron}
})()
