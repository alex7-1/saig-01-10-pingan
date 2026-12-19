'use strict';
let roster=null,editTarget=null
window.__ttPeople=()=>typeof signedIn!=='undefined'&&signedIn&&!localMode?{key:'street-'+(person?.id||'visitor')+'-'+(typeof selectedTicket==='object'&&selectedTicket?.id||''),load:look=>api('ttlooks',{look,issue:typeof selectedTicket==='object'?selectedTicket?.id:undefined})}:null

const roleTitle=()=>[isBoss()?'管理员':person?'成员':localMode?'本机席位':'体验用户',writeOK()?'唯一修改人':'只读设置'].join(' · ')
const memberLink=(icon,t,op,note)=>btn(ic(icon,21)+'<span><b>'+t+'</b><small>'+note+'</small></span>'+ic('arrow',16),op,'rowLink')
async function refreshDesk(){
 const last=person?.id
 await sync()
 if(person?.id!==last){signedIn=false;location.reload();throw Error('登录状态已变化')}
 adoptDefaults()
 if(person)activeName=person.name
}
async function accountPage(){
 const root=$('#view');root.innerHTML='<div class="blank">正在读取账号…</div>'
 await refreshDesk()
 if(!root.isConnected)return
 root.innerHTML=`<div class="stack"><article class="card"><div class="between"><div class="row"><span class="roundIcon">${ic('user',25)}</span><div><h2>${esc(activeName)}<tt-companion hidden data-seat="self"></tt-companion></h2><small>${roleTitle()}</small></div></div>${btn(person||localMode?'退出账号':'登录账号','leave')}</div></article>
 <div class="profileGrid"><article class="card">${titleBar('账号与设置',btn('刷新','tab:14','tiny flat'))}
 ${memberLink('settings','系统设置','tab:16','业务名称、入口、点位与界面')}
 ${memberLink('talk','问题反馈','tab:13',writeOK()?'查看和处理全部问题':'查看进度与回复')}
 ${person?memberLink('shield','修改口令','myPwd','登录口令'):''}
 ${isBoss()||writeOK()?memberLink('list','操作记录','audit','账号、授权和设置变更'):''}
 </article><article class="card">${titleBar('本机数据')}
 ${memberLink('grid','演练图库','samples','图片 '+D.frames.length+' 张　提示 '+D.events.length+' 条')}
 ${memberLink('eye','使用指引','help','查看演练步骤')}
 ${!localMode&&location.protocol==='https:'&&location.hostname==='js-sfhy.com'?memberLink('list','电脑复盘','streetPractice','十题演练 · 只用虚构案例'):''}
 ${memberLink('list','清空本机','clear','只清空当前席位的记录')}
 </article></div>
 ${isBoss()?'<article class="card stack" id="members"></article>':'<article class="card stack"><h2>我的权限</h2><p>'+(writeOK()?'你能更新共享设置和处理问题。账号由管理员管理。':'你可以体验业务、复核本机提示、提交问题并跟进回复。共享设置仅由获授权的人修改。')+'</p></article>'}</div>`
 if(!isBoss())return
 roster=await api('accounts')
 if(!root.isConnected)return
 const {accounts,pending,owner,editor}=roster
 $('#members').innerHTML=titleBar('账号管理',btn('邀请成员','invite','primary'))+`<div class="scopeBar">唯一修改人　<b>${esc(accounts.find(a=>a.id===editor)?.display)}</b></div>`+
 accounts.map(m=>`<div class="memberRow"><div><b>${esc(m.display)}<tt-companion hidden data-seat="u${m.id}"></tt-companion></b> <small>${esc(m.account)}</small><p>${m.off?'已停用':m.id===owner?'管理员':'成员'}${m.id===editor?'　·　唯一修改人':''}</p></div>
 <div class="actions">${!m.off&&m.id!==editor?btn(m.id===owner?'收回修改权':'转交修改权','member:grant:'+m.id,'primary'):''}${btn('改名','member:rename:'+m.id)}
 ${m.id===owner?'':(!m.off?btn('重置口令','member:reset:'+m.id):'')+btn(m.off?'启用':'停用','member:'+(m.off?'enable':'disable')+':'+m.id)}</div></div>`).join('')+
 (pending.length?'<h3>待激活</h3>'+pending.map((m,i)=>`<div class="memberRow"><span>${esc(m.display)} · ${m.uid?'重置':'邀请'}<small>${metaTime(m.expires)} 到期</small></span>${btn('撤销','cancelInvite:'+i)}</div>`).join(''):'')
}
function invitation(out){
 adminInvite=(out.gate||location.href.split('#')[0])+'#invite='+out.code
 dialog('专属邀请',`<p>账号　<b>${esc(out.account)}</b></p><p>仅限本人使用，24 小时内有效。请单独发送给对方。</p><textarea id="inviteLink" rows="4" readonly>${esc(adminInvite)}</textarea>${btn('复制邀请','copyInvite','primary')}`)
}
const paramsDict={area:'面积（平方米）',gate:'计线位置（%）',span:'横宽（米）',speed:'时速（公里）',down:'倒地秒数',rise:'突增人数',period:'窗口秒数',dwell:'围聚秒数',min:'围聚人数',linger:'遮面秒数',L0:'黄色起点',L1:'橙色起点',L2:'红色起点'}
const themeSet={blue:'政务蓝',navy:'藏青蓝',azure:'晴空蓝'}
function settingName(k){
 const [cat,i]=k.split('.')
 return ({name:originalNames[i]+' · 名称',status:originalNames[i]+' · 入口',point:originalCams[i]+' · 名称',params:originalCams[i]+' · 参数',theme:'界面配色',word:'界面文字'})[cat]||k
}
function settingValue(k){
 const [a,i]=k.split('.')
 return prefs[k]??({name:originalNames[i],point:originalCams[i],status:'开放',theme:'blue',params:fresh().prefs[i]})[a]??''
}
function changedText(k,v){
 if(v==='null'||v==null)return '默认'
 let x;try{x=JSON.parse(v)}catch{return esc(v)}
 if(k.startsWith('params.')&&x)return Object.keys(paramsDict).map(t=>paramsDict[t]+(t[0]==='L'?x.limits[t[1]]:x[t])).join('，')
 return esc(k==='theme'?themeSet[x]:x)
}
async function configCenter(){
 const root=$('#view');await refreshDesk();if(!root.isConnected)return
 const editBtn=(k,t)=>writeOK()?btn(t,'edit:'+k):''
 const words=Object.keys(prefs).filter(k=>k.startsWith('word.'))
 root.innerHTML=`<div class="stack"><article class="card"><div class="between"><h2>界面设置</h2><small>${roleTitle()}</small></div><div class="memberRow"><span>界面配色　${themeSet[prefs.theme||'blue']}</span><div class="actions">${editBtn('theme','换配色')}${btn(writeOK()?'点选修改':'点选反馈','pick','primary')}</div></div></article>
 <article class="card">${titleBar('业务入口','<small>维护期间可查历史提示</small>')}
 ${[...units,11,12].map(n=>`<div class="memberRow" data-module="${n}"><div><b>${pad(n)}　${named(n)}</b>　<small>${liveUnit(n)?'开放':'维护中'}</small></div><div class="actions">${editBtn('name.'+n,'改名')}${n<=9?editBtn('status.'+n,'设状态'):''}${btn('查看','tab:'+n)}</div></div>`).join('')}</article>
 <article class="card">${titleBar('点位与参数')}${cams.map((s,i)=>`<div class="memberRow" data-cam="${i}"><b>${esc(s)}</b><div class="actions">${editBtn('point.'+i,'改名')}${btn('参数','edit:params.'+i)}${btn('状态','place:'+i)}</div></div>`).join('')}</article>
 ${words.length?'<article class="card"><h2>已改文字</h2>'+words.map(k=>'<div class="memberRow"><b>'+esc(prefs[k])+'</b>'+editBtn(k,'编辑')+'</div>').join('')+'</article>':''}</div>`
}
function editSetting(k,base='',issue=0){
 const rule=k.startsWith('params.'),val=settingValue(k)||base,editable=writeOK()
 if(!editable&&!rule)throw Error('仅修改人能保存')
 editTarget={k,base,issue,version}
 let html
 if(k==='theme'||k.startsWith('status.')){
 const opts=k==='theme'?themeSet:{开放:'开放',维护:'维护'}
 html=`<select id="newValue" aria-label="选择设置">${Object.entries(opts).map(([x,y])=>`<option value="${x}" ${val===x?'selected':''}>${y}</option>`).join('')}</select>`
 }else if(rule){
 html='<div class="form2">'+Object.entries(paramsDict).map(([t,s])=>field(s,'par_'+t,t[0]==='L'?val.limits[t[1]]:val[t],'number',editable?'min="0" step="any"':'readonly')).join('')+'</div><small>新参数用于后续研判，历史记录保留。</small>'
 }else html=field('显示文字','newValue',val,'text','maxlength="'+(k.startsWith('word.')?18:8)+'"')
 dialog(esc(settingName(k)),html+(editable?`${issue?field('回复问题','editNote','已更新此处，请复查。','text','maxlength="300"'):'<small>保存后，其他人重新打开页面就能看到。</small>'}
 <div class="actions">${btn(issue?'保存并回复':'保存修改','setValue:save','primary')}${k in prefs?btn('恢复默认','setValue:reset'):''}</div>`:''))
}
Object.assign(handlers,{
 streetPractice:()=>{if(!localMode&&location.protocol==='https:')dialog('电脑复盘',
  '<p>从十个演练案例里选一项，生成讲解、复核清单或交接样例。</p>'+
  '<p class="note">只发送选中的虚构案例。不会读取照片、工单或值班记录。</p>'+
  '<p>请在电脑上解压，双击「复盘」。需要 Node.js 24，并在这台电脑设好自己的 Claude 密钥（Windows 用户环境变量 ANTHROPIC_API_KEY）。手机查看值班记录无需安装。</p>'+
  '<div class="actions">'+btn('下载复盘','streetPack','primary')+'</div>')},
 streetPack:async()=>{
  if(localMode||location.protocol!=='https:'||location.hostname!=='js-sfhy.com')throw Error('请从原入口打开')
  const r=await fetch('app/practice01.zip',{mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)})
  if(!r.ok)throw Error('请从原入口重开')
  const bytes=await r.arrayBuffer()
  if(bytes.byteLength!==783233||Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')!=='8597c7fa239548e9c553f3c05733a4828bf2af19eb54434b9eaa9af82cbcb3cc')throw Error('下载不完整，请刷新后重试')
  download('平安街区-电脑复盘.zip',bytes,'application/zip')
 },
 invite:()=>dialog('邀请成员',field('登录账号','inviteUser','','text','maxlength="24" placeholder="2 至 24 位汉字、字母或数字"')+field('显示名称','inviteName','','text','maxlength="16"')+btn('生成邀请','actMember:invite','primary')),
 member:(op,x)=>{
 const m=roster.accounts.find(a=>a.id===+x)
 const title={grant:'转交修改权',reset:'重置口令',disable:'停用账号',enable:'启用账号',rename:'修改名称'}[op]
 const desc={grant:'现有修改人将立即失去修改权。管理员仍能收回权限。',disable:'将立即退出该账号。如有修改权，将自动归还管理员。',reset:'将生成专属链接，对方设置新口令后旧口令失效。',enable:'恢复登录，不改变授权。'}
 dialog(title,`<b>${esc(m.display)} · ${esc(m.account)}</b>${op==='rename'?field('新名称','inviteName',m.display,'text','maxlength="16"'):'<p>'+desc[op]+'</p>'}${btn('确认','actMember:'+op+':'+x,'primary')}`)
 },
 actMember:async(action,x)=>{
 const result=await api('accounts',{action,id:+x||undefined,previous:roster.editor,account:$('#inviteUser')?.value,display:$('#inviteName')?.value})
 pop.close();await accountPage();if(result.code)invitation(result);else toast('账号已更新')
 },
 copyInvite:async()=>{try{await navigator.clipboard.writeText(adminInvite);toast('邀请已复制')}catch{$('#inviteLink').select();toast('请长按复制')}},
 cancelInvite:async i=>{await api('accounts',{action:'cancel',account:roster.pending[+i].account});await accountPage();toast('已撤销')},
 myPwd:()=>dialog('修改口令',field('原口令','oldPw','','password')+field('新口令','nextPw','','password','placeholder="至少 10 位"')+field('再次确认','againPw','','password')+btn('保存修改','savePwd','primary')),
 savePwd:async()=>{const password=$('#nextPw').value;if(password!==$('#againPw').value)throw Error('两次输入不一致');await api('password',{current:$('#oldPw').value,password});pop.close();toast('口令已修改')},
 audit:async()=>{const rows=await api('audit');dialog('操作记录',rows.map(r=>`<div class="logRow"><b>${esc(r.action)}　${esc(r.action==='修改设置'?settingName(r.target):r.target)}</b><small>${esc(r.actor)} · ${metaTime(r.created)}</small>${r.action==='修改设置'?'<p>'+changedText(r.target,r.prev)+' → '+changedText(r.target,r.next)+'</p>':''}</div>`).join('')||'<small>暂无变更</small>')},
 edit:(k,...args)=>editSetting([k,...args].join(':')),
 setValue:async how=>{
 const {k,base,issue,version:v}=editTarget
 let value=null
 if(how!=='reset'){
 if(k.startsWith('params.')){
 value={limits:[]};for(const t of Object.keys(paramsDict)){const n=Number($('#par_'+t).value);if(t[0]==='L')value.limits.push(n);else value[t]=n}
 }else value=$('#newValue').value.trim()
 }
 await api('settings',{version:v,key:k,value,issue,note:$('#editNote')?.value})
 pop.close();await refreshDesk();render();toast(issue?'已保存并回复':'设置已更新')
 }
})
