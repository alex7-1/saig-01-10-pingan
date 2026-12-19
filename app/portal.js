'use strict';
let person=null,prefs={},version=0,localMode=false,adminInvite='',signedIn=false,stackPage=0,reportContext=null,cacheHealth=null
const originalNames=[...names,'交接日报','图片库'],originalCams=[...cams]
const tabText=n=>[...names,'交接日报','图片库','问题反馈','账号管理','业务总览','系统设置'][n]||'值班中心'
const category=n=>n===11?11:n===13?13:n===14||n===16?14:n===10?10:15
const writeOK=()=>!!person?.edit
const isBoss=()=>!!person?.admin
function artwork(){return `<svg class="horizon" viewBox="0 0 1080 245" preserveAspectRatio="xMaxYMax meet" aria-hidden="true"><defs><linearGradient id="skyline" x2="0" y2="1"><stop stop-color="#b4eaff"/><stop offset="1" stop-color="#f4fcff" stop-opacity=".28"/></linearGradient></defs>
<path d="M0 202Q170 127 285 163T480 139Q612 92 730 150T1080 120V245H0Z" fill="#9ce1ff" opacity=".16"/>
<g fill="url(#skyline)" opacity=".6">${Array.from({length:52},(_,i)=>{const h=16+(i*37%65)*(i<8?.6:1);return `<path d="M${i*21} 203v-${h}h${12+i%9}v${h}z"/>`}).join('')}</g>
<g fill="#96d5fa" opacity=".77"><path d="M834 205V70l16-23 6 8 7 150m-86 0V106l19-16 10 115m83 0V87h10V60h12v27h9v118M700 207l12-115 10-14 6 21 6 108Z"/><path d="M1004 44v-18h3v18l12 14q18 7 30 2l-10 10h-66l-12-10q15 5 30-2zM978 72h55v13h-55zM987 84h37l13 10 25-2-15 12h-85l-15-12 25 2zM970 106h71v14h-71zM978 118h55l12 10 26-2-17 13h-98l-17-13 26 2zM962 141h86v54h-86Z"/></g>
<g stroke="#d5f2ff" fill="none" opacity=".8"><path d="M-10 206 Q340 133 825 202 L1080 196 M-10 213Q340 140 825 209L1080 203" stroke-width="3"/><path d="M234 185V62h14v122m337 0V61h14v125M239 204V94m353 110V93" stroke-width="6"/><path d="M20 201Q162 156 236 69Q414 263 593 69Q707 172 841 204" stroke-width="3"/>${Array.from({length:25},(_,i)=>{let t=(i+1)/26;return `<path d="M${236+t*357} ${69+388*t*(1-t)}V${177+11*(t-.5)**2}"/>`}).join('')}<path d="M40 228H688m-301 9h520m-42-9h206m-370-8h177"/></g></svg>`}
const icons={
 home:'M3 10l9-8 9 8v11H3z M9 21v-7h6v7',daily:'M6 3H4v18h16V3h-3 M8 2h8v4H8z M8 11h8M8 16h6',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 talk:'M3 4h18v13H9l-5 4v-4H3z M7 9h10M7 13h6',user:'M7 7a5 5 0 1 0 10 0 5 5 0 1 0-10 0M3 22a9 8 0 0 1 18 0',
 arrow:'M9 5l7 7-7 7',add:'M12 4v16M4 12h16',back:'M20 12H4M11 5l-7 7 7 7',
 pick:'M3 10V3h7M14 3h7v7M3 14v7h7M21 14v7h-7M9 9l3 9 2-4 4-2z',settings:'M3 6h6m5 0h7M3 18h10m4 0h4M9 4h5v4H9zM13 16h4v4h-4z',
 shield:'M12 2 3 6v6q1 6 9 10 8-4 9-10V6zM8 11l3 3 5-5',
 clock:'M2 12a10 10 0 1 1 20 0 10 10 0 1 1-20 0M12 6v6l4 2',
 pin:'M12 22s8-7 8-13a8 8 0 1 0-16 0c0 6 8 13 8 13zM9 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
 eye:'M2 12Q12-3 22 12Q12 27 2 12 M9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
 ok:'M3 12l6 6L21 5',list:'M8 5h13M8 12h13M8 19h13M3 5h1M3 12h1M3 19h1'
}
const ic=(k,s=19)=>`<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]||icons.grid}"/></svg>`
const brand=()=>`<div class="identity"><span class="symbol">${ic('shield',36)}</span><div><strong>平安街区</strong><small>街区综合管理平台</small></div></div>`
async function api(endpoint,body){
 const ctl=new AbortController(),id=setTimeout(()=>ctl.abort(),18000)
 try{
 const r=await fetch('api/'+endpoint,{method:body?'POST':'GET',cache:'no-store',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Street':'desk-v2'},body:body?JSON.stringify(body):undefined,signal:ctl.signal})
 const data=await r.json().catch(()=>null)
 if(!r.ok||!data){let er=Error(data?.error||'连接失败，请从专属链接重开');er.status=r.status;throw er}
 return data
 }finally{clearTimeout(id)}
}
async function sync(){
 const payload=await api('session')
 person=payload.person;version=payload.version;prefs=payload.prefs
 names.forEach((x,n)=>{names[n]=prefs['name.'+n]||originalNames[n]})
 cams.forEach((x,i)=>{cams[i]=prefs['point.'+i]||originalCams[i]})
 document.body.dataset.theme=prefs.theme||'blue'
}
const applying=new Set()
function label(k,fallback){return esc(prefs[k]||fallback)}
function textTag(k,v,tag='span'){return `<${tag} data-change="${k}" data-base="${esc(v)}">${label(k,v)}</${tag}>`}
function named(n){return label('name.'+n,originalNames[n]||tabText(n))}
function adoptDefaults(force=false){
 D.applied??={}
 for(let i=0;i<4;i++){
 const key='params.'+i,rule=prefs[key],sig=JSON.stringify(rule||{})
 if(!force&&D.applied[key]===sig)continue
 if(rule)Object.assign(D.prefs[i],structuredClone(rule))
 else if(D.applied[key]&&D.applied[key]!=='{}'){
 const old=JSON.parse(D.applied[key]),defs=fresh().prefs[i]
 for(const k of Object.keys(old))D.prefs[i][k]=defs[k]
 }
 D.applied[key]=sig
 }
}
let claimKind='',claimCode=''
function enterPage(mode='login'){
 const local=mode==='legacy',open=mode==='claim',owner=open&&claimKind==='owner'
 const caption=open?owner?'开通管理员':'激活账号':local?'原席位登录':'账号登录'
 const passInput=(id,txt)=>field(txt,id,'','password','required maxlength="128" minlength="'+(local?8:10)+'" placeholder="至少 '+(local?8:10)+' 位" autocomplete="'+(open?'new-password':'current-password')+'"')
 shell.innerHTML=`<section class="signinScreen"><div class="welcome">${artwork()}<div class="welcomeTop">${brand()}<span class="mastRight"><span class="demoChip">内部演练</span>${window.SaigTheme?.button('mastBtn')??''}</span></div>
 <div class="welcomeTitle"><i></i><h1>街区值守与研判</h1><p>综合预警　　协同复核　　值班交接</p></div></div>
 <div class="signBox"><div class="signBody"><h2>${caption}</h2>
 ${!open&&!local?'<div class="photoStart">'+btn(ic('camera',22)+' 综合识别','hub:0','photoFast')+btn(ic('grid',19)+' 业务应用','topics','photoFast')+'</div>':''}<form id="entry" class="stack">
 ${!open||owner?field(local?'原席位名':'账号','account','','text','required minlength="2" maxlength="24" autocomplete="username" placeholder="请输入'+(local?'原席位名':'账号')+'"'):''}
 ${owner?field('显示名称','alias','','text','required maxlength="16" placeholder="例如 值班长"'):''}
 ${passInput('pass',open?'设置口令':'口令') }
 ${open?passInput('repeat','确认口令'):''}<div class="fail" id="loginError" role="alert"></div>
 <button class="primary" type="submit">${open?'开通并进入':'登　录'}</button></form>
 ${open||local?btn('返回登录','signin','flat'):btn('值班中心','guest','trybtn')+'<div class="between">'+btn('原席位','legacy','flat tiny')+btn('登录帮助','signHelp','flat tiny')+'</div>'}
 <small class="signTip">${open?'首次开通后请妥善保管口令。':local?'使用本浏览器原来保存的本机席位。':'只处理授权图片，禁用监控图。'}</small>
 </div></div></section>`
 $('#entry').onsubmit=async e=>{
  e.preventDefault()
  const account=$('#account')?.value.trim(),password=$('#pass').value
  if(open&&password!==$('#repeat').value){$('#loginError').textContent='两次口令不一致';return}
  try{
   await waitFor('打开工作台',async()=>{
    if(local){await unlock(account,password,false);localMode=true}
    else{
     await api(open?'claim':'login',open?{code:claimCode,account,password,display:$('#alias')?.value.trim()}:{account,password})
     claimCode='';claimKind='';await sync();await openAccount()
    }
   })
   await beginDesk(local)
  }catch(err){error(err)}
 }
}
async function openAccount(){
 if(!person)throw Error('登录已失效')
 const key='desk-v2-'+person.id,row=await store('get',key)
 await unlock(key,person.key,!row);activeName=person.name;localMode=false
}
async function beginDesk(legacy=false){
 clearCounter();signedIn=true;resetUI();reportContext=null;adoptDefaults();Casebook.initialise();clearFall();Shift.reset();render()
 if(person&&!legacy)Shift.pull(true)

}
async function startUI(){
 if(offlineCount)return handlers.countDesk()
 const h=location.hash.slice(1)
 if(h==='dispatch')return location.replace('dispatch.html')
 if(/^(owner|invite)=[0-9a-f]{64}$/.test(h)){
  ;[claimKind,claimCode]=h.split('=');history.replaceState(null,'',location.pathname)
 }
 try{
  await sync()
  if(claimCode)return enterPage('claim')
  if(/^verify(0[1-9]|10)?$/.test(h))return await Assessment.start(Number(h.slice(6)))
  if(/^exam(0[1-9]|10)?$/.test(h))return await Hub.enter(Number(h.slice(4))||15)
  if(h==='camera')return await Hub.enter(15)
  if(h==='fall'||h==='fall-local')return await handlers.fallDesk()
  if(h==='count'||h==='count-local')return await handlers.countDesk()
  if(person){await openAccount();return beginDesk()}
  enterPage()
 }catch(e){enterPage();error(e)}
}
const navList=[[10,'home','值班中心'],[15,'grid','业务应用'],[11,'daily','交接日报'],[13,'talk','问题反馈'],[14,'user','我的账号']]
function navigation(){
 const active=category(tab)
 return `<nav class="primaryNav">${navList.map(([n,i,t])=>btn(ic(i)+textTag(n===10||n===11?'name.'+n:'word.tab'+n,t),'tab:'+n,active===n?'current':'',active===n?'aria-current="page"':'')).join('')}</nav>`
}
function frameHeader(){
 return `<header class="mast">${artwork()}<div class="mastbody"><button class="brandClick" data-act="tab:10">${brand()}</button>
 <div class="mastRight"><span class="demoChip">${fallMode?modeName():measuring?countMode():Casebook.scope==='demo'?'演练样例':'本机采集'}</span><span class="desktop">${day(Date.now())}　北京</span>
 ${window.SaigTheme?.button('mastBtn')??''}
 ${btn(ic('pick',17)+'<span>点选反馈</span>','pick','mastBtn','aria-label="点选反馈"')}
 ${btn(ic('user',16)+'<span>'+esc(activeName)+'</span>','tab:14','mastBtn avatar')}</div></div></header>${navigation()}`
}
function render(){
 if([10,11,15].includes(tab)&&person&&signedIn)Shift.pull()
 if(tab!==1)measuring=false
 if(tab!==3)fallMode=false
 if(offlineCount)return offlineRender()
 const title=tab<=12?named(tab):label('word.tab'+tab,tabText(tab))
 const left=tab<10||tab===12?btn(ic('back',18),'tab:15','goBack','aria-label="返回业务"'):tab===16?btn(ic('back',18),'tab:14','goBack','aria-label="返回账号"'):''
 shell.innerHTML=frameHeader()+`<div class="page"><main>
 <div class="pagebar"><div class="row">${left}<h1 data-change="${tab<=12?'name.'+tab:'word.tab'+tab}" data-base="${originalNames[tab]||tabText(tab)}">${title}</h1></div>
 <div class="actions">${reportContext&&tab!==11?btn('返回日报','backDaily'):''}${Hub.toolbar()}${tab===11?btn('导出日报','export','primary'):''}${tab===13?btn('提问题','compose','primary'):''}${tab===15?btn('图片库','tab:12','primary'):''}</div></div>
 ${Casebook.chooser()}${examSection()}<section id="view"></section>${btn(ic('pick',16)+' 反馈','pick','floatingPick','aria-label="点选反馈"')}<div class="footnote">人工复核　·　图片留在本机${locker?'':'　·　体验记录刷新即清空'}</div></main></div>`
 if(typeof StreetUI!=='undefined')StreetUI.frame()
 if(tab===10)board()
 else if(tab===11)daily()
 else if(tab===13)issuesPage().catch(error)
 else if(tab===14)accountPage().catch(error)
 else if(tab===15)business()
 else if(tab===16)configCenter().catch(error)
 else if(tab<=9&&prefs['status.'+tab]==='维护')$('#view').innerHTML='<article class="card empty"><h2>维护中</h2>'+btn('查看状态','unit:'+tab)+btn('提问题','compose')+'</article>'
 else if(tab===3&&fallMode)fallUI()
 else if(tab===1&&measuring)showCounter()
 else if(tab===9)lookup()
 else if(tab<10&&!Casebook.frames().some(f=>!f.measure))$('#view').innerHTML=empty()
 else if(tab===12)library()
 else analysisView()
}
function navigate(n,fid){
 if(fid&&byId(fid))Casebook.show(byId(fid))
 fallMode=n===3&&!fid
 if(byId(fid)?.measure&&n!==1)fid=undefined
 measuring=false
 if(n===1&&byId(fid)?.measure){restoreCounter(byId(fid));measuring=true}
 else if(n===1&&!fid&&(deskShots.length||!Casebook.frames().some(f=>!f.measure)))measuring=true
 if(n===11&&tab!==11&&!reportContext)resetDrill()
 if(n!==11&&n!==10&&n>9)reportContext=null
 tab=n;drawMode='';camFilter=-1;origin=0;tracks=[];targetIdx=0;routeMode=null;routeFrom=0;lookupFocus='';snapshotSearch=null
 if(n===10){state=point=-1;kind=selected=0}
 if(n===9&&!fid){found=null;query=''}
 const scoped=Casebook.frames().filter(f=>!f.measure)
 focusId=fid||scoped.find(f=>f.source===n)?.id||scoped.at(-1)?.id
 if(!fid&&[3,4,5,8].includes(n)){const e=Casebook.events().find(e=>e.n===n);focusId=e?.fid||scoped.filter(f=>f.source===n).at(-1)?.id||focusId}
 render();scrollTo(0,0)
}
async function leaveDesk(){
 document.querySelector('#noticeFloat')?.remove()
 clearCounter()
 Shift.reset();clearFall();await saving.catch(()=>{})
 if(person)await api('logout',{})
 features.clear()
 pop.close();pop.innerHTML='';locker=null;activeName='';person=null;localMode=false;D=fresh();signedIn=false;reportContext=null
 resetUI();enterPage()
}
Object.assign(handlers,{
 guest:async()=>{if(person)await api('logout',{});person=null;locker=null;D=fresh();activeName='体验席';localMode=false;await beginDesk()},
 signin:()=>{claimCode='';enterPage()},legacy:()=>enterPage('legacy'),
 signHelp:()=>dialog('登录帮助','<p>首次体验可直接进入。正式账号由管理员邀请，打开邀请后设置个人口令。已有本机记录请选「原席位」。</p><p>授权图片可在本机或本站识别，服务器不存图。复核记录保存在本机，手动交接仅发送摘要。反馈、账号和统一设置由本站保存。</p>'+btn('知道了','close','primary')),
 exit:leaveDesk,tab:n=>{reportContext=null;navigate(+n)},new:()=>enterPage(),
 wipe:async()=>{clearFall();clearCounter();const old=D;D=fresh();D.wiped=true;try{await persist()}catch(err){D=old;throw err}pop.close();resetUI();Casebook.initialise();reportContext=null;render()}
})

