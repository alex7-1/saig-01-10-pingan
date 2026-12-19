'use strict';
const logo=`<div class="brand"><svg viewBox="0 0 40 44" fill="none"><path d="M20 2 37 9v13q-1 12-17 20Q4 34 3 22V9Z" stroke="#63dfc3" stroke-width="3"/><path d="m10 23 7 6 13-15" stroke="white" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>平安街区</div>`;
let tab=10,focusId,selected=0,state=-1,point=-1,kind=0,date=day(Date.now()),heat='heat',drawMode='',targetIdx=0,tracks=[],cut=.69,query='',found=null,stamp=0,camFilter=-1,origin=0;
const pop=$('#pop'),busy=$('#busy'),shell=$('#shell'),handlers={},imgLabel=f=>f.metaOnly?'交接摘要':f.sample||f.exTrial?'AI 生成':f.live?'实时抓拍':'本机导入';
const btn=(title,act,cls='',extra='')=>`<button type="button" class="${cls}" data-act="${act}" ${extra}>${title}</button>`;
const shot=(f,cls='',act='')=>f.metaOnly?`<span class="shot ${cls} shiftShot">交接摘要</span>`:`<span class="shot ${cls}" ${act?'data-act="'+act+'"':''}><img src="${cls==='full'?getPic(f):mini(f)}" alt="${cams[f.cam]}现场图"><i>${imgLabel(f)}</i></span>`;
const opts=(list,value)=>list.map((n,i)=>`<option value="${i}" ${+value===i?'selected':''}>${esc(n)}</option>`).join('');
const field=(title,id,val,type='number',attrs='')=>`<label class="block">${title}<input type="${type}" id="${id}" value="${esc(val)}" ${attrs}></label>`;
const select=(title,id,data,val=-1,all='')=>`<label class="block">${title}<select id="${id}">${all?'<option value="-1">'+all+'</option>':''}${opts(data,val)}</select></label>`;
function toast(s){clearTimeout(stamp);$('#toast').textContent=s;stamp=setTimeout(()=>$('#toast').textContent='',4200)}
function dialog(title,body,cls=''){pop.className=cls;pop.innerHTML=`<div class="stack"><div class="between"><h2>${title}</h2>${feedbackButton(title)+btn('×','close','flat close','aria-label="关闭"')}</div>${body}<div class="fail" role="alert"></div></div>`;if(!pop.open)pop.showModal()}
function error(err){let msg=err?.message||'操作失败';const el=pop.open?$('#pop .fail'):$('#loginError');if(el)el.textContent=msg;else toast(msg)}
function progress(title,n,m){$('#job').textContent=title;$('#phase').textContent=n+' / '+m;$('#busy progress').max=m;$('#busy progress').value=n}
busy.oncancel=e=>e.preventDefault();
async function waitFor(title,fn){
 if(runTask)return;runTask=true;$('#job').textContent=title;$('#phase').textContent=/^(本站快测|本站识别|服务器识别)$/.test(title)?'正在本站识别':'正在本机处理';$('#busy progress').removeAttribute('value');busy.showModal();
 try{return await fn()}finally{busy.close();runTask=false}
}
function resetUI(){routeMode=null;routeFrom=0;lookupFocus='';snapshotSearch=null;tab=EDITION||10;selected=kind=origin=targetIdx=0;focusId=null;point=state=camFilter=-1;date=day(Date.now());found=null;query='';tracks=[];features.clear();drawMode='';cut=.69;heat='heat'}
function empty(){return Hub.empty(tab)}
Object.assign(handlers,{
 close:()=>pop.close(),login:()=>enterPage(),new:()=>login(true),menu:()=>$('.rail').classList.toggle('open'),tab:n=>navigate(+n),
 guest:async()=>{D=fresh();activeName='演练席';locker=null;resetUI();render();await demo()},
 help:()=>dialog('使用指引',`<div class="note">01　${EDITION===10?'载入模拟提示':'选图或载入演练'}</div><p>${EDITION===10?'此独立版展示九类虚构提示。':'只选有权使用的图片。连续图应同点位、同视角、等间隔，按文件名数字排序。'}</p><div class="note">02　查看提示</div><p>在地图点选位置，核对列表和画面。仅人工复核，禁止监控图及身份比对。${EDITION===10?'':'单张图不能证明速度、持续时间或趋势。'}</p><div class="note">03　记录结果</div><p>选择确认或误报，填写原因。确认后登记处置，在日报查交接和导出。${locker?'此浏览器保存加密记录。':'体验记录关闭即清空。'}</p>${btn('开始演练','demo','primary')}`),
 leave:()=>dialog('退出席位',`<p>${locker?'下次请在原浏览器登录。':'本次体验数据将清空。'}</p>${btn('确认退出','exit','primary')}`),
 exit:async()=>{await saving.catch(()=>{});pop.close();pop.innerHTML="";locker=null;activeName='';D=fresh();resetUI();login()},
 clear:()=>dialog('清空本席数据',`<p>图片、复核记录和区域设置都会删除，无法撤销。</p>${btn('确认清空','wipe','warn')}`),
 wipe:async()=>{const old=D;D=fresh();try{await persist()}catch(e){D=old;throw e}pop.close();resetUI();render()},
 zoom:id=>{const f=byId(id);dialog(cams[f.cam]+'　'+clock(f.t),shot(f,'full')+btn('关闭','close'),'zoom')},
 samples:()=>dialog('演练图库',`${typeof Mixed15==='undefined'?'':btn('同场复测','mixed15','primary')}<p class="muted">合成图片 · 模拟时间 · ${EDITION===10?'提示均为虚构':'演练使用预先识别结果'}</p><div class="form2">${EDITION===10?'':runs.map((r,i)=>applicable(r)?btn(r[1]+' ×'+r[2].length,'demo:'+i):'').join('')}</div>${btn(EDITION===10?'新增模拟提示':'载入整组','demo','primary')}`),
 demo:idx=>demo(idx),
 upload:()=>{
 const opened=Date.now()
 dialog('导入本机图片',`<div class="form2">${select('拍摄点位','camera',cams,Hub.point())}${field('起始日期','date',day(opened),'date') }${field('北京时间','at',clock(opened),'time','step="1"') }${field('间隔（秒）','dt',2,'number','min="0.1" max="3600" step="0.1"')}<label class="wide"><input type="checkbox" id="same"> 同机位连续图</label><label class="wide">选择图片<input type="file" multiple accept="image/*" id="files"></label><small class="wide">${Hub.method()}最多 40 张，每张 16 兆以内。按文件名排序。</small><label class="wide"><input type="checkbox" id="permitted"> 已获使用许可，不含真实监控图</label></div>${btn('开始识别','load','primary')}`)
 // 默认时间界面只显示到秒。同秒刚启用时保留打开时间的毫秒，手工改过日期或时间则精确用所填值。
 const at=$('#at'),forget=()=>{delete at.dataset.opened}
 at.dataset.opened=String(opened)
 for(const field of [at,$('#date')])for(const event of ['input','change'])field.addEventListener(event,forget,{once:true})
 },
 load:async()=>{
 const files=[...$('#files').files].sort((a,b)=>a.name.localeCompare(b.name,'zh',{numeric:true})),cam=+$('#camera').value,dt=$('#same').checked?+$('#dt').value:0;
 let h=$('#at').value;if(h.length===5)h+=':00';
 const parsed=Date.parse($('#date').value+'T'+h+'+08:00'),opened=Number($('#at').dataset.opened)
 const t=Number.isFinite(opened)&&Math.floor(opened/1000)*1000===parsed?opened:parsed;
 if(!files.length||files.length>40||files.some(x=>!x.size||x.size>16*1024*1024)||files.reduce((n,f)=>n+f.size,0)>80*1024*1024)throw Error('请选择 1 至 40 张照片，每张不超过 16 兆，总量不超过 80 兆');
 if(!$('#permitted').checked||!Number.isFinite(t)||$('#same').checked&&(!(dt>=.1&&dt<=3600)||files.length<2))throw Error('请核对许可、时间和连续图间隔');
 const online=!!$('#site15')?.checked,batch=uid(),plan=files.map((file,i)=>({file,online,t:t+Math.round(i*dt*1000),dt,cam,batch:dt?batch:uid(),source:0,title:'本机导入'}));
 pop.close();const xs=await waitFor(online?'本站识别':'本机识别',()=>readBatch(plan));found=null;query='';Hub.imported(xs,tab)
 }
});
async function demo(idx){
 pop.close();
 if(EDITION===10){const old=structuredClone(D);mock();try{await persist()}catch(e){D=old;throw e}state=point=-1;kind=selected=0;navigate(10);return}
 const rows=idx===undefined?runs.filter(applicable):[runs[+idx]],plan=demoPlan(rows);
 // Reuse today's matching rehearsal frames, including decisions made on them.
 const sampleKey=f=>JSON.stringify([f.source,f.sample,f.cam,f.t,f.title])
 const saved=new Map(D.frames.filter(f=>f.sample).map(f=>[sampleKey(f),f]))
 const missing=plan.filter(f=>!saved.has(sampleKey(f)))
 if(missing.length){
  const added=await waitFor('载入演练样例',()=>readBatch(missing))
  for(const f of added)saved.set(sampleKey(f),f)
 }
 const xs=plan.map(f=>saved.get(sampleKey(f)))
 Casebook.show(xs[0])
 if(!missing.length)toast('已打开本次演练')
 selected=kind=0;state=point=-1;found=null;
 const n=idx===undefined?EDITION||10:EDITION||rows[0][0],first=xs.find(x=>x.source===n);
 navigate(n,[1,2,6,7].includes(n)?first?.id:undefined)
}
document.addEventListener('click',async ev=>{
 const a=ev.target.closest('[data-act]');if(!pop.open&&$('.rail.open')&&!ev.target.closest('.rail')){$('.rail').classList.remove('open');return}if(!a)return;
 if(runTask)return;const [act,...args]=a.dataset.act.split(':');
 try{if(act!=='menu')$('.rail.open')?.classList.remove('open');await handlers[act](...args)}catch(e){error(e)}
});
