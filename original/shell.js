'use strict';
const logo=`<div class="brand"><svg viewBox="0 0 40 44" fill="none"><path d="M20 2 37 9v13q-1 12-17 20Q4 34 3 22V9Z" stroke="#63dfc3" stroke-width="3"/><path d="m10 23 7 6 13-15" stroke="white" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>平安街区</div>`;
let tab=10,focusId,selected=0,state=-1,point=-1,kind=0,date=day(Date.now()),heat='heat',drawMode='',targetIdx=0,tracks=[],cut=.69,query='',found=null,stamp=0,camFilter=-1,origin=0;
const pop=$('#pop'),busy=$('#busy'),shell=$('#shell'),handlers={},imgLabel=f=>f.sample?'AI 生成':'本机导入';
const btn=(title,act,cls='',extra='')=>`<button type="button" class="${cls}" data-act="${act}" ${extra}>${title}</button>`;
const shot=(f,cls='',act='')=>`<span class="shot ${cls}" ${act?'data-act="'+act+'"':''}><img src="${cls==='full'?getPic(f):mini(f)}" alt="${cams[f.cam]}现场图"><i>${imgLabel(f)}</i></span>`;
const opts=(list,value)=>list.map((n,i)=>`<option value="${i}" ${+value===i?'selected':''}>${esc(n)}</option>`).join('');
const field=(title,id,val,type='number',attrs='')=>`<label class="block">${title}<input type="${type}" id="${id}" value="${esc(val)}" ${attrs}></label>`;
const select=(title,id,data,val=-1,all='')=>`<label class="block">${title}<select id="${id}">${all?'<option value="-1">'+all+'</option>':''}${opts(data,val)}</select></label>`;
function toast(s){clearTimeout(stamp);$('#toast').textContent=s;stamp=setTimeout(()=>$('#toast').textContent='',4200)}
function dialog(title,body,cls=''){pop.className=cls;pop.innerHTML=`<div class="stack"><div class="between"><h2>${title}</h2>${btn('×','close','flat close','aria-label="关闭"')}</div>${body}<div class="fail" role="alert"></div></div>`;if(!pop.open)pop.showModal()}
function error(err){let msg=err?.message||'操作失败';const el=pop.open?$('#pop .fail'):$('#loginError');if(el)el.textContent=msg;else toast(msg)}
function progress(title,n,m){$('#job').textContent=title;$('#phase').textContent=n+' / '+m;$('#busy progress').max=m;$('#busy progress').value=n}
busy.oncancel=e=>e.preventDefault();
async function waitFor(title,fn){
 if(runTask)return;runTask=true;$('#job').textContent=title;$('#phase').textContent='正在本机处理';$('#busy progress').removeAttribute('value');busy.showModal();
 try{return await fn()}finally{busy.close();runTask=false}
}
function login(create=false){
 shell.innerHTML=`<section class="hero"><div class="cover"><svg viewBox="0 0 600 450" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${streets()}</svg>${logo}<div><div class="kicker">本机处理 · ${EDITION?'单项 '+pad(EDITION):'街区值班'}</div><h1>${EDITION?names[EDITION]:'一张地图，<br>看清街区动态。'}</h1><p>${EDITION?'独立工作台':'图片研判　/　人工复核　/　交接日报'}</p></div><small style="color:#bdd1d9" class="last">仅限导师席　·　演练素材非真实监控</small></div>
 <div class="signin"><div class="eyebrow">平安街区　/　${EDITION?pad(EDITION):'综合版'}</div><h1 style="margin:9px 0">${create?'新建席位':'值班登录'}</h1>
 <p class="muted">${create?'席位保存在此浏览器。口令丢失无法恢复。':'直接体验可看全部功能。演练图已预先识别。'}</p>
 <form id="entry" class="stack">${field('席位名','account','','text','required minlength="2" maxlength="16" autocomplete="username" placeholder="例如 东区甲席"') }
 ${field('本机口令','pass','','password','required minlength="8" maxlength="100" placeholder="至少 8 位" autocomplete="'+(create?'new-password':'current-password')+'"')}
 ${create?field('确认口令','repeat','','password','required autocomplete="new-password"'):''}<div id="loginError" class="fail"></div>
 <button class="primary">${create?'创建并进入':'登录'}</button></form>${btn('直接体验','guest','trybtn')}
 <div class="between">${btn(create?'返回登录':'新建席位',create?'login':'new','flat')}<small>体验记录仅本次有效</small></div></div></section>`;
 $('#entry').onsubmit=async e=>{
 e.preventDefault();
 if(create&&$('#pass').value!==$('#repeat').value){$('#loginError').textContent='两次口令不同';return}
 const k=$('#account').value.trim();if(k.length<2){$('#loginError').textContent='请填席位名';return}
 try{await waitFor('打开席位',()=>unlock(k,$('#pass').value,create));resetUI();render();if(create)handlers.help()}catch(e){error(e)}
 }
}
function resetUI(){tab=EDITION||10;selected=kind=origin=targetIdx=0;focusId=null;point=state=camFilter=-1;date=day(Date.now());found=null;query='';tracks=[];features.clear();drawMode='';cut=.69;heat='heat'}
function nav(){
 const it=(n,title)=>btn('<b>'+((n>0&&n<=10)?pad(n):n===11?'▤':'▦')+'</b>'+title,'tab:'+n,tab===n?'on':'');
 return `<aside class="rail">${logo}<div class="nav">${it(10,'值班中心')+it(11,'交接日报')}
 ${EDITION===10?'':it(12,'图片库')+'<div class="cap">分析工具</div>'+names.slice(1,10).map((v,i)=>enabled(i+1)?it(i+1,v):'').join('')}</div>
 <div class="foot">${btn('使用指引','help')+btn('清空数据','clear')}<div class="seat">${esc(activeName)}${btn('退出','leave')}</div></div></aside>`
}
function render(){
 const title=tab===11?'交接日报':tab===12?'图片库':names[tab];
 shell.innerHTML=nav()+`<div class="page"><header class="top"><div class="row">${btn('☰','menu','mobile','aria-label="菜单"')}<span class="mobile">平安街区</span><span class="desktop">${EDITION?pad(EDITION)+'　'+names[EDITION]:'街区工作台'}　<small> /　${locker?'本机席位':'临时体验'}</small></span></div>
 <div class="actions"><span class="live">本机处理</span><small class="desktop">北京时间　${day(Date.now())}</small>${btn('演练图库','samples')}${EDITION===10?btn('新一轮','demo','primary'):btn('＋ 导入','upload','primary')}</div></header>
 <main><div class="between"><h1>${title}</h1><div class="actions">${tab===10?btn('交接日报 →','tab:11','flat'):btn('值班中心','tab:10','flat')}${tab>=1&&tab<=9&&tab!==9&&D.frames.length?btn('全部图片','tab:12'):''}</div></div>
 <section id="view"></section><div class="footnote">演练图预先识别　·　仅供人工复核　·　不作自动认定　·　仅限导师席${locker?'':'　·　刷新或退出将清空体验记录'}</div></main></div>`;
 if(tab===10)board();else if(tab===11)daily();else if(!D.frames.length)$('#view').innerHTML=empty();else if(tab===12)library();else if(tab===9)lookup();else analysisView()
}
function empty(){return `<div class="card empty"><h2>从一组图片开始</h2><p>可载入带标识的合成演练图。</p>${btn('开始演练','demo','primary')}${EDITION!==10?btn('导入图片','upload'):''}</div>`}
function navigate(n,fid){
 tab=n;drawMode='';camFilter=-1;origin=0;tracks=[];targetIdx=0;
 focusId=fid||D.frames.find(f=>f.source===n)?.id||D.frames.at(-1)?.id;
 if(!fid&&[3,4,5,8].includes(n)){const e=D.events.find(e=>e.n===n);focusId=e?.fid||D.frames.filter(f=>f.source===n).at(-1)?.id||focusId}
 render();scrollTo(0,0)
}
Object.assign(handlers,{
 close:()=>pop.close(),login:()=>login(),new:()=>login(true),menu:()=>$('.rail').classList.toggle('open'),tab:n=>navigate(+n),
 guest:async()=>{D=fresh();activeName='演练席';locker=null;resetUI();render();await demo()},
 help:()=>dialog('使用指引',`<div class="note">01　${EDITION===10?'载入模拟提示':'选图或载入演练'}</div><p>${EDITION===10?'此独立版展示九类虚构提示。':'只选有权使用的图片。连续图应同点位、同视角、等间隔，按文件名数字排序。'}</p><div class="note">02　查看提示</div><p>在地图点选位置，核对列表和画面。仅人工复核，禁止监控图及身份比对。${EDITION===10?'':'单张图不能证明速度、持续时间或趋势。'}</p><div class="note">03　记录结果</div><p>选择确认或误报，填写原因。确认后登记处置，在日报查交接和导出。${locker?'此浏览器保存加密记录。':'体验记录关闭即清空。'}</p>${btn('开始演练','demo','primary')}`),
 leave:()=>dialog('退出席位',`<p>${locker?'下次请在原浏览器登录。':'本次体验数据将清空。'}</p>${btn('确认退出','exit','primary')}`),
 exit:async()=>{await saving.catch(()=>{});pop.close();pop.innerHTML="";locker=null;activeName='';D=fresh();resetUI();login()},
 clear:()=>dialog('清空本席数据',`<p>图片、复核记录和区域设置都会删除，无法撤销。</p>${btn('确认清空','wipe','warn')}`),
 wipe:async()=>{const old=D;D=fresh();try{await persist()}catch(e){D=old;throw e}pop.close();resetUI();render()},
 zoom:id=>{const f=byId(id);dialog(cams[f.cam]+'　'+clock(f.t),shot(f,'full')+btn('关闭','close'),'zoom')},
 samples:()=>dialog('演练图库',`<p class="muted">合成图片 · 模拟时间 · ${EDITION===10?'提示均为虚构':'演练使用预先识别结果'}</p><div class="form2">${EDITION===10?'':runs.map((r,i)=>applicable(r)?btn(r[1]+' ×'+r[2].length,'demo:'+i):'').join('')}</div>${btn(EDITION===10?'新增模拟提示':'载入整组','demo','primary')}`),
 demo:idx=>demo(idx),
 upload:()=>{dialog('导入本机图片',`<div class="form2">${select('拍摄点位','camera',cams,0)}${field('起始日期','date',day(Date.now()),'date') }${field('北京时间','at',clock(Date.now()),'time','step="1"') }${field('间隔（秒）','dt',2,'number','min="0.1" max="3600" step="0.1"')}<label class="wide"><input type="checkbox" id="same"> 同机位连续图</label><label class="wide">选择图片<input type="file" multiple accept="image/jpeg,image/png" id="files"></label><small class="wide">新图在本机识别，首次需下载约 108 兆，建议使用无线网络。最多 40 张，每张 16 兆以内。按文件名数字排序。独立图共用起始时间。</small><label class="wide"><input type="checkbox" id="permitted"> 已获使用许可，不含真实监控图</label></div>${btn('开始识别','load','primary')}`)},
 load:async()=>{
 const files=[...$('#files').files].sort((a,b)=>a.name.localeCompare(b.name,'zh',{numeric:true})),cam=+$('#camera').value,dt=$('#same').checked?+$('#dt').value:0;
 let h=$('#at').value;if(h.length===5)h+=':00';
 const t=Date.parse($('#date').value+'T'+h+'+08:00');
 if(!files.length||files.length>40||files.some(x=>!['image/jpeg','image/png'].includes(x.type)||x.size>16*1024*1024)||files.reduce((n,f)=>n+f.size,0)>80*1024*1024)throw Error('请选择 1 至 40 张静态图片，总量不超过 80 兆');
 if(!$('#permitted').checked||!Number.isFinite(t)||$('#same').checked&&(!(dt>=.1&&dt<=3600)||files.length<2))throw Error('请核对许可、时间和连续图间隔');
 const batch=uid(),plan=files.map((file,i)=>({file,t:t+Math.round(i*dt*1000),dt,cam,batch:dt?batch:uid(),source:0,title:'本机导入'}));
 pop.close();const xs=await waitFor('载入本机模型',()=>readBatch(plan));found=null;query='';navigate(tab===10?12:tab,xs.at(-1).id);toast('已识别 '+xs.length+' 张')
 }
});
async function demo(idx){
 pop.close();
 if(EDITION===10){const old=structuredClone(D);mock();try{await persist()}catch(e){D=old;throw e}state=point=-1;kind=selected=0;navigate(10);return}
 const rows=idx===undefined?runs.filter(applicable):[runs[+idx]],plan=demoPlan(rows);
 const xs=await waitFor('载入本机模型',()=>readBatch(plan));
 selected=kind=0;state=point=-1;found=null;
 const n=idx===undefined?EDITION||10:EDITION||rows[0][0],first=xs.find(x=>x.source===n);
 navigate(n,[1,2,6,7].includes(n)?first?.id:undefined)
}
document.addEventListener('click',async ev=>{
 const a=ev.target.closest('[data-act]');if(!pop.open&&$('.rail.open')&&!ev.target.closest('.rail')){$('.rail').classList.remove('open');return}if(!a)return;
 if(runTask)return;const [act,...args]=a.dataset.act.split(':');
 try{if(act!=='menu')$('.rail.open')?.classList.remove('open');await handlers[act](...args)}catch(e){error(e)}
});
