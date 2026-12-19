'use strict';
let roster=null,editTarget=null
window.__ttPeople=()=>typeof signedIn!=='undefined'&&signedIn&&!localMode?{key:'street-'+(person?.id||'visitor')+'-'+(typeof selectedTicket==='object'&&selectedTicket?.id||''),load:look=>api('ttlooks',{look,issue:typeof selectedTicket==='object'?selectedTicket?.id:undefined})}:null

const roleTitle=()=>[isBoss()?'管理员':person?'成员':localMode?'本机席位':'体验用户',writeOK()?'唯一修改人':'只读设置'].join(' · ')
// 电脑复盘只给扫过作者专用二维码的人（扫码时网关多留一个 streetkey=1 标记）和管理员看（D-029、D-033）
const streetKey=()=>/(?:^|;\s*)streetkey=1(?:;|$)/.test(document.cookie)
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
 ${!localMode&&location.protocol==='https:'&&location.hostname==='js-sfhy.com'&&(streetKey()||isBoss())?memberLink('list','电脑复盘','streetPractice','十题演练 · 只用虚构案例'):''}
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
// 电脑打开正式站时，左下角提醒用手机扫码打开（拍照识别在手机上用）。二维码就是公开网址，可收起，记在本机（D-033）
// 左边贴边是共用的「账号」小按钮（约 50 像素宽），卡片放在它右边，不盖住它
addEventListener('DOMContentLoaded',()=>{
 if(location.protocol!=='https:'||location.hostname!=='js-sfhy.com'||!matchMedia('(min-width:900px) and (hover:hover) and (pointer:fine)').matches)return
 const KEY='saig-street-phone-qr',QR='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 33 33" shape-rendering="crispEdges" role="img" aria-label="平安街区网址二维码"><path fill="#fff" d="M0 0h33v33H0z"/><path fill="#0b1f3a" d="M2 2h1v1h-1zM3 2h1v1h-1zM4 2h1v1h-1zM5 2h1v1h-1zM6 2h1v1h-1zM7 2h1v1h-1zM8 2h1v1h-1zM10 2h1v1h-1zM11 2h1v1h-1zM13 2h1v1h-1zM19 2h1v1h-1zM20 2h1v1h-1zM24 2h1v1h-1zM25 2h1v1h-1zM26 2h1v1h-1zM27 2h1v1h-1zM28 2h1v1h-1zM29 2h1v1h-1zM30 2h1v1h-1zM2 3h1v1h-1zM8 3h1v1h-1zM12 3h1v1h-1zM14 3h1v1h-1zM18 3h1v1h-1zM20 3h1v1h-1zM21 3h1v1h-1zM24 3h1v1h-1zM30 3h1v1h-1zM2 4h1v1h-1zM4 4h1v1h-1zM5 4h1v1h-1zM6 4h1v1h-1zM8 4h1v1h-1zM12 4h1v1h-1zM13 4h1v1h-1zM14 4h1v1h-1zM15 4h1v1h-1zM17 4h1v1h-1zM18 4h1v1h-1zM19 4h1v1h-1zM20 4h1v1h-1zM24 4h1v1h-1zM26 4h1v1h-1zM27 4h1v1h-1zM28 4h1v1h-1zM30 4h1v1h-1zM2 5h1v1h-1zM4 5h1v1h-1zM5 5h1v1h-1zM6 5h1v1h-1zM8 5h1v1h-1zM10 5h1v1h-1zM11 5h1v1h-1zM12 5h1v1h-1zM16 5h1v1h-1zM17 5h1v1h-1zM18 5h1v1h-1zM20 5h1v1h-1zM24 5h1v1h-1zM26 5h1v1h-1zM27 5h1v1h-1zM28 5h1v1h-1zM30 5h1v1h-1zM2 6h1v1h-1zM4 6h1v1h-1zM5 6h1v1h-1zM6 6h1v1h-1zM8 6h1v1h-1zM10 6h1v1h-1zM11 6h1v1h-1zM12 6h1v1h-1zM13 6h1v1h-1zM14 6h1v1h-1zM15 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM24 6h1v1h-1zM26 6h1v1h-1zM27 6h1v1h-1zM28 6h1v1h-1zM30 6h1v1h-1zM2 7h1v1h-1zM8 7h1v1h-1zM10 7h1v1h-1zM12 7h1v1h-1zM13 7h1v1h-1zM14 7h1v1h-1zM15 7h1v1h-1zM16 7h1v1h-1zM17 7h1v1h-1zM19 7h1v1h-1zM21 7h1v1h-1zM24 7h1v1h-1zM30 7h1v1h-1zM2 8h1v1h-1zM3 8h1v1h-1zM4 8h1v1h-1zM5 8h1v1h-1zM6 8h1v1h-1zM7 8h1v1h-1zM8 8h1v1h-1zM10 8h1v1h-1zM12 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM18 8h1v1h-1zM20 8h1v1h-1zM22 8h1v1h-1zM24 8h1v1h-1zM25 8h1v1h-1zM26 8h1v1h-1zM27 8h1v1h-1zM28 8h1v1h-1zM29 8h1v1h-1zM30 8h1v1h-1zM10 9h1v1h-1zM12 9h1v1h-1zM14 9h1v1h-1zM16 9h1v1h-1zM19 9h1v1h-1zM20 9h1v1h-1zM21 9h1v1h-1zM2 10h1v1h-1zM6 10h1v1h-1zM8 10h1v1h-1zM9 10h1v1h-1zM10 10h1v1h-1zM11 10h1v1h-1zM12 10h1v1h-1zM13 10h1v1h-1zM15 10h1v1h-1zM16 10h1v1h-1zM17 10h1v1h-1zM18 10h1v1h-1zM19 10h1v1h-1zM20 10h1v1h-1zM21 10h1v1h-1zM23 10h1v1h-1zM24 10h1v1h-1zM25 10h1v1h-1zM26 10h1v1h-1zM27 10h1v1h-1zM30 10h1v1h-1zM3 11h1v1h-1zM5 11h1v1h-1zM6 11h1v1h-1zM7 11h1v1h-1zM13 11h1v1h-1zM19 11h1v1h-1zM20 11h1v1h-1zM24 11h1v1h-1zM25 11h1v1h-1zM26 11h1v1h-1zM27 11h1v1h-1zM28 11h1v1h-1zM29 11h1v1h-1zM30 11h1v1h-1zM4 12h1v1h-1zM5 12h1v1h-1zM6 12h1v1h-1zM7 12h1v1h-1zM8 12h1v1h-1zM10 12h1v1h-1zM15 12h1v1h-1zM16 12h1v1h-1zM17 12h1v1h-1zM20 12h1v1h-1zM22 12h1v1h-1zM24 12h1v1h-1zM26 12h1v1h-1zM30 12h1v1h-1zM4 13h1v1h-1zM5 13h1v1h-1zM6 13h1v1h-1zM7 13h1v1h-1zM10 13h1v1h-1zM11 13h1v1h-1zM12 13h1v1h-1zM13 13h1v1h-1zM14 13h1v1h-1zM15 13h1v1h-1zM17 13h1v1h-1zM18 13h1v1h-1zM19 13h1v1h-1zM20 13h1v1h-1zM21 13h1v1h-1zM22 13h1v1h-1zM23 13h1v1h-1zM25 13h1v1h-1zM27 13h1v1h-1zM29 13h1v1h-1zM30 13h1v1h-1zM4 14h1v1h-1zM7 14h1v1h-1zM8 14h1v1h-1zM11 14h1v1h-1zM14 14h1v1h-1zM15 14h1v1h-1zM19 14h1v1h-1zM22 14h1v1h-1zM23 14h1v1h-1zM25 14h1v1h-1zM29 14h1v1h-1zM2 15h1v1h-1zM5 15h1v1h-1zM7 15h1v1h-1zM10 15h1v1h-1zM12 15h1v1h-1zM13 15h1v1h-1zM15 15h1v1h-1zM16 15h1v1h-1zM18 15h1v1h-1zM22 15h1v1h-1zM24 15h1v1h-1zM25 15h1v1h-1zM26 15h1v1h-1zM27 15h1v1h-1zM28 15h1v1h-1zM29 15h1v1h-1zM30 15h1v1h-1zM4 16h1v1h-1zM7 16h1v1h-1zM8 16h1v1h-1zM10 16h1v1h-1zM11 16h1v1h-1zM12 16h1v1h-1zM13 16h1v1h-1zM18 16h1v1h-1zM22 16h1v1h-1zM23 16h1v1h-1zM27 16h1v1h-1zM28 16h1v1h-1zM30 16h1v1h-1zM2 17h1v1h-1zM5 17h1v1h-1zM6 17h1v1h-1zM7 17h1v1h-1zM10 17h1v1h-1zM11 17h1v1h-1zM12 17h1v1h-1zM13 17h1v1h-1zM16 17h1v1h-1zM19 17h1v1h-1zM20 17h1v1h-1zM22 17h1v1h-1zM23 17h1v1h-1zM24 17h1v1h-1zM26 17h1v1h-1zM29 17h1v1h-1zM30 17h1v1h-1zM3 18h1v1h-1zM6 18h1v1h-1zM7 18h1v1h-1zM8 18h1v1h-1zM10 18h1v1h-1zM11 18h1v1h-1zM13 18h1v1h-1zM15 18h1v1h-1zM16 18h1v1h-1zM17 18h1v1h-1zM19 18h1v1h-1zM22 18h1v1h-1zM23 18h1v1h-1zM29 18h1v1h-1zM2 19h1v1h-1zM9 19h1v1h-1zM11 19h1v1h-1zM14 19h1v1h-1zM23 19h1v1h-1zM24 19h1v1h-1zM26 19h1v1h-1zM27 19h1v1h-1zM29 19h1v1h-1zM30 19h1v1h-1zM5 20h1v1h-1zM7 20h1v1h-1zM8 20h1v1h-1zM10 20h1v1h-1zM11 20h1v1h-1zM15 20h1v1h-1zM16 20h1v1h-1zM17 20h1v1h-1zM19 20h1v1h-1zM20 20h1v1h-1zM22 20h1v1h-1zM23 20h1v1h-1zM26 20h1v1h-1zM28 20h1v1h-1zM30 20h1v1h-1zM5 21h1v1h-1zM9 21h1v1h-1zM10 21h1v1h-1zM11 21h1v1h-1zM12 21h1v1h-1zM14 21h1v1h-1zM15 21h1v1h-1zM19 21h1v1h-1zM21 21h1v1h-1zM22 21h1v1h-1zM24 21h1v1h-1zM25 21h1v1h-1zM29 21h1v1h-1zM30 21h1v1h-1zM2 22h1v1h-1zM3 22h1v1h-1zM5 22h1v1h-1zM6 22h1v1h-1zM7 22h1v1h-1zM8 22h1v1h-1zM12 22h1v1h-1zM13 22h1v1h-1zM14 22h1v1h-1zM15 22h1v1h-1zM17 22h1v1h-1zM19 22h1v1h-1zM22 22h1v1h-1zM23 22h1v1h-1zM24 22h1v1h-1zM25 22h1v1h-1zM26 22h1v1h-1zM27 22h1v1h-1zM30 22h1v1h-1zM10 23h1v1h-1zM11 23h1v1h-1zM13 23h1v1h-1zM15 23h1v1h-1zM16 23h1v1h-1zM17 23h1v1h-1zM21 23h1v1h-1zM22 23h1v1h-1zM26 23h1v1h-1zM30 23h1v1h-1zM2 24h1v1h-1zM3 24h1v1h-1zM4 24h1v1h-1zM5 24h1v1h-1zM6 24h1v1h-1zM7 24h1v1h-1zM8 24h1v1h-1zM10 24h1v1h-1zM11 24h1v1h-1zM14 24h1v1h-1zM17 24h1v1h-1zM18 24h1v1h-1zM21 24h1v1h-1zM22 24h1v1h-1zM24 24h1v1h-1zM26 24h1v1h-1zM27 24h1v1h-1zM28 24h1v1h-1zM30 24h1v1h-1zM2 25h1v1h-1zM8 25h1v1h-1zM11 25h1v1h-1zM12 25h1v1h-1zM14 25h1v1h-1zM16 25h1v1h-1zM17 25h1v1h-1zM19 25h1v1h-1zM21 25h1v1h-1zM22 25h1v1h-1zM26 25h1v1h-1zM29 25h1v1h-1zM30 25h1v1h-1zM2 26h1v1h-1zM4 26h1v1h-1zM5 26h1v1h-1zM6 26h1v1h-1zM8 26h1v1h-1zM10 26h1v1h-1zM11 26h1v1h-1zM13 26h1v1h-1zM14 26h1v1h-1zM15 26h1v1h-1zM16 26h1v1h-1zM18 26h1v1h-1zM19 26h1v1h-1zM21 26h1v1h-1zM22 26h1v1h-1zM23 26h1v1h-1zM24 26h1v1h-1zM25 26h1v1h-1zM26 26h1v1h-1zM27 26h1v1h-1zM2 27h1v1h-1zM4 27h1v1h-1zM5 27h1v1h-1zM6 27h1v1h-1zM8 27h1v1h-1zM11 27h1v1h-1zM13 27h1v1h-1zM17 27h1v1h-1zM18 27h1v1h-1zM20 27h1v1h-1zM25 27h1v1h-1zM30 27h1v1h-1zM2 28h1v1h-1zM4 28h1v1h-1zM5 28h1v1h-1zM6 28h1v1h-1zM8 28h1v1h-1zM13 28h1v1h-1zM14 28h1v1h-1zM16 28h1v1h-1zM17 28h1v1h-1zM19 28h1v1h-1zM20 28h1v1h-1zM23 28h1v1h-1zM27 28h1v1h-1zM28 28h1v1h-1zM29 28h1v1h-1zM30 28h1v1h-1zM2 29h1v1h-1zM8 29h1v1h-1zM12 29h1v1h-1zM13 29h1v1h-1zM17 29h1v1h-1zM19 29h1v1h-1zM20 29h1v1h-1zM22 29h1v1h-1zM25 29h1v1h-1zM26 29h1v1h-1zM27 29h1v1h-1zM29 29h1v1h-1zM30 29h1v1h-1zM2 30h1v1h-1zM3 30h1v1h-1zM4 30h1v1h-1zM5 30h1v1h-1zM6 30h1v1h-1zM7 30h1v1h-1zM8 30h1v1h-1zM10 30h1v1h-1zM15 30h1v1h-1zM16 30h1v1h-1zM19 30h1v1h-1zM22 30h1v1h-1zM24 30h1v1h-1zM27 30h1v1h-1zM29 30h1v1h-1z"/></svg>'
 const css='.phoneQr{position:fixed;left:64px;bottom:16px;z-index:40;width:172px;padding:12px;border-radius:12px;background:#fff;color:#0b1f3a;border:1px solid #d6e2f0;box-shadow:0 6px 24px rgba(11,31,58,.18);font:14px/1.5 "Microsoft YaHei",sans-serif;text-align:center}'+
  '.phoneQr b{display:block;font-size:15px;margin-bottom:6px}.phoneQr svg{display:block;width:140px;height:140px;margin:0 auto}'+
  '.phoneQr span{display:block;margin-top:6px;color:#3d5a80;font-size:13px}'+
  '.phoneQr button{margin-top:8px;border:1px solid #c8d6e8;background:#f4f8fc;color:#0b1f3a;border-radius:8px;padding:3px 14px;font:inherit;cursor:pointer}'+
  '.phoneQr.small{width:auto;padding:0;border:0;background:none;box-shadow:none}.phoneQr.small button{margin:0;padding:8px 14px;background:#fff;box-shadow:0 4px 16px rgba(11,31,58,.18)}'+
  '@media print{.phoneQr{display:none}}'
 const style=document.createElement('style');style.textContent=css;document.head.append(style)
 const box=document.createElement('aside');box.className='phoneQr'
 const remember=v=>{try{localStorage.setItem(KEY,v)}catch{}}
 const show=open=>{
  box.classList.toggle('small',!open)
  box.innerHTML=open?'<b>手机扫码打开</b>'+QR+'<span>拍照识别用手机</span><button type="button">收起</button>':'<button type="button">手机扫码</button>'
  box.querySelector('button').onclick=()=>{remember(open?'small':'open');show(!open)}
 }
 let saved='open';try{saved=localStorage.getItem(KEY)||'open'}catch{}
 show(saved!=='small');document.body.append(box)
})
