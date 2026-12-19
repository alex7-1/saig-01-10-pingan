'use strict';
Object.assign(handlers,{
 snap:kind=>{
   if(kind==='series')return openPhotoInput('#snapBatch',false,'连续图')
   if(kind==='local')return openPhotoInput('#snapLocal',false,'相册')
   return openPhotoInput('#snapCamera',kind!=='new'&&deskShots.length>0,'拍摄')
 },
 prevGroup:switchGroup,
 countSwitch:()=>{if(offlineCount||deskBusy)return;CounterHost.toggle();render()},
 warmCount:()=>prepareCount().catch(()=>toast('加载失败，请重试')),
 densityHelp:()=>{const n=countNow(deskCurrent());dialog('密度分级',densityInfo(n,deskArea?Series01.level(n,deskArea,deskLimits):null))},
 jointInfo:()=>{
  const f=deskCurrent(),n=Review01.base(f).filter(b=>Logic.inside(b,deskRegion)),h=n.filter(x=>x.source==='head').length,both=n.filter(x=>x.source==='both').length
  dialog('计数依据',`<div class="scopeBar">原始识别　${n.length-h} 个人体点 + ${h} 个头部补点 = ${n.length} 人</div>
  ${f.joint?.density?`<p>密集人群模型按画面密度估算，当前约 ${Math.round(CrowdMap.inZone(f.joint.density.map,deskRegion))} 人。与标记人数分开显示，不直接相加。经密度图和头部位置共同支持的补点有 ${n.filter(x=>x.crowd).length} 个，已含在上方。</p>`:''}
  <p>${f.joint?.passes?`已对人群所在的 ${f.joint.passes} 个局部放大核对。`:''}人体点中有 ${both} 个同时匹配到头部，已合并，只计一次。蓝框只检出人体，绿框两者吻合，橙框仅检出头部，请重点核对。</p>
  <p>按框底部标记是否在选区内计数。仅头部可见时，用头部框下沿作位置参考。遮挡和海报可能造成漏计或误检。</p>
  <small>${f.computeMs!=null?'服务器运算 '+f.computeMs+' 毫秒　·　含传输 ':'本机图像处理 '}${f.ms} 毫秒。含读取与压缩，不含初始加载、选图及页面绘制。</small>${btn('人工核对','verifyCount','primary')}`)
 },
 series01:()=>dialog('进出与趋势',reportSteps(seriesSummary())),
 step01:i=>{pop.close();handlers.countFrame(i)},
 trendHelp:()=>dialog('识别说明',`<h3>画面怎么数</h3><p>${countOnline()?'缩小图去掉文件名和原始定位信息，发到本站服务器，在内存中分析，不留图。':'照片仅在本机处理。'}只用授权图片，禁用监控图。人体框与头部框逐一匹配，重叠的人只计一次。请人工核对标记。</p><h3>取景与放大</h3><p>实时取景约每秒分析一张静态图，不录音录像。点画面移动放大区，放大时只数局部。需要补回全图时请先回到全图，定格后点自动或手动放大，核对新增点。补拍尽量保留相同背景。仅按位置去重，移走、重叠或完全被挡的人可能漏计或重计。</p>
 <h3>遮挡与补拍</h3><p>遮挡提示根据重合框、局部密度、画面边缘和微小目标推断。完全挡住的人可能没有提示。换角度拍同一范围，系统按背景与位置去重，待核点经你选中后才加入。背景不同、镜头移动过大和人员走动会影响匹配。补拍不新增时间点。点图修正可增删标记，原始计数保留。</p>
  <h3>进出怎么算</h3><p>按同机位相邻两张的标记位置和大小配对。选择方向和计线位置，跨线才计进或出。同一个人从全身变成只露头、长间隔或多人遮挡时可能漏计。没有身份跟踪。</p>
 <h3>十分钟趋势</h3><p>同机位至少 3 张、跨度至少 2 分钟。按最近最多 12 张图两两计算每分钟变化，取中间值向前推十分钟。逐张查看可核对每分钟的估算及已有数据的下一张误差。突发散场等变化无法预知。</p>
 <small>密度按选区人数除以实际地面面积。默认分界仅作演练，实际使用请先按场地核定。</small>`),
 photoMode:k=>{deskCrop=false;deskMode=k;showCounter()},
 cropCount:()=>{deskCrop=!deskCrop;deskMode='boxes';showCounter()},
 resetCrop:()=>{deskRegion=freshZone();regionReset()},
 countFrame:i=>{deskIndex=+i;deskCrop=false;deskStatus="";deskError="";showCounter()},
 discardCount:()=>dialog('清空照片','<p>仅移除当前及上组暂存的照片，已送复核的记录保留。</p>'+btn('确认清空','clearPhotos','warn')),
 clearPhotos:()=>{clearCounter();pop.close();showCounter()},
 verifyCount:()=>dialog('人工核对',`<p>模型原始检出 ${Review01.original(deskCurrent())} 人，当前 ${countNow(deskCurrent())} 人。按原始结果计算误差。</p>${field('人工清点人数','humanRef',deskCurrent().ref??'','number','min="0" step="1"') }${btn('计算误差','saveHuman','primary')}`),
 saveHuman:()=>{
  const s=$('#humanRef').value,n=+s
  if(!s||!Number.isInteger(n)||n<0||n>100000)throw Error('请填写非负整数')
  deskCurrent().ref=n;pop.close();showCounter()
 },
 zoneOptions:()=>{
  dialog('区域设置',`<small>填入画面中统计范围对应的实际地面面积。留空时不判断密度。</small>
  <div class="form2">${field('面积（平方米）','realArea',deskArea||'','number','min="0" step="any"') }${field('计线位置（%）','realGate',deskGate,'number','min="1" max="99"')}</div>
  ${select('进入方向','gateDir01',gateNames,gateDir)}<h3>密度分界（人/㎡）</h3><div class="form2">${deskLimits.map((v,i)=>field(['黄色起点','橙色起点','红色起点'][i],'realLevel'+i,v,'number','step="any"')).join('')}</div>
  <small>低于黄色起点为蓝色。${!offlineCount&&Hub.shared(deskCurrent())&&!(Hub.shared(deskCurrent()).zoom>1)?'应用后同步到本点位。':'分界值仅用于本次估算。'}</small>${btn('应用设置','useZone','primary')}`)
 },
 useZone:async()=>{
   const r=$('#realArea').value,g=+$('#realGate').value,limits=[0,1,2].map(i=>+$('#realLevel'+i).value)
   if((r&&!(+r>0&&+r<=1000000))||$('#realArea').validity.badInput||!(g>0&&g<100)||!Logic.valid(limits))throw Error('请检查面积、计线位置和递增的分界值。')
   const dir=+$('#gateDir01').value,f=deskCurrent()
   if(!offlineCount&&f?.photoId)await Hub.linkZone(f,{area:+r,calibrated:+r>0,gate:g,dir,limits:[...limits],roi:[...deskRegion]})
   if(f!==deskCurrent())return
   deskArea=+r;deskGate=g;gateDir=dir;deskLimits=limits;pop.close();showCounter()
 },
 postCount:()=>{
  const f=deskCurrent()
  if(f.posted)return handlers.showPosted(f.posted)
  const shared=!offlineCount&&f.photoId&&Hub.shared(f)
  if(shared)return dialog('送复核',`<p>${esc(cams[shared.cam])} · ${countNow(f)} 人</p>
   <label><input type="checkbox" id="postAllowed"> 已获授权，可在本机留存</label>${btn('确认送审','save01:1','primary')}`)
  dialog('送复核',`<p>第 01 题　·　检出 ${countNow(f)} 人</p>
   ${select('归档点位','postCam',cams,deskCam,'请选择点位')}
   <small>请选实际对应的点位。照片和本次计数会加入本机值班中心和日报，${locker?'在当前账号的浏览器内加密保存。':'体验席刷新即清空。'}</small>
   <label><input type="checkbox" id="postAllowed"> 已获授权，可在本机留存</label>${btn('确认送审','savePosted','primary')}`)
 },
 savePosted:async()=>{
   const f=deskCurrent(),cam=+$('#postCam').value
   if(f.posted||deskBusy)return
   if(cam<0||!$('#postAllowed').checked)throw Error('请选点位并确认授权')
   if(!liveUnit(1))throw Error('此业务正在维护')
   deskBusy=true
   const a=D.next,ne=D.events.length,nf=D.frames.length
   try{
    const n=countNow(f),lev=deskArea?Series01.level(n,deskArea,deskLimits):null
    const frame={id:uid(),source:1,batch:uid(),title:'拍照数人',automatic:f.automatic,views:f.views,joint:f.joint,computeMs:f.computeMs,cam,dt:0,t:f.t,src:f.src,w:f.w,h:f.h,ms:f.ms,precise:f.precise,ref:f.ref,boxes:f.boxes,kind:f.kind,vec:[],m:{},measure:{area:deskArea,limits:[...deskLimits],gate:deskGate,dir:gateDir,roi:[...deskRegion]}}
    const msg=(lev==null?'人数核查':Logic.levels[lev]+'提示')+' · '+n+' 人'+(deskArea?' / '+deskArea+' ㎡':'')+(f.automatic?' · 原始 '+Review01.original(f)+' 人 · 已修正':'')+(f.ref==null?'':' · 人工 '+f.ref+' 人')
    D.frames.push(frame);record(1,frame,msg,[frame.id]);await persist()
    Casebook.show(frame);f.posted=a;deskCam=cam;pop.close();showCounter();toast('已送值班中心')
   }catch(e){D.frames.length=nf;D.events.splice(0,D.events.length-ne);D.next=a;throw e}finally{deskBusy=false}
 },
 showPosted:id=>{handlers.choose(id);$('#case')?.scrollIntoView({block:'nearest'})},
 exportCount:()=>{
  const seq=seriesSummary()
  const rows=['平安街区　01 号 · 客流人数核对','时间按北京时间，连续图按指定间隔倒推。','统计范围（比例） '+deskRegion.map(n=>n.toFixed(3)).join('　'),'进入方向 '+gateNames[gateDir]+'，线位置 '+deskGate+'%','面积 '+(deskArea?deskArea+' ㎡':'未填写')+'　黄、橙、红分界 '+deskLimits.join(' / '),'','序号　日期　时间　来源　原始　当前　人工清点　原始误差　依据　用时　修正记录',
   ...deskShots.slice(0,deskIndex+1).map((f,i)=>[i+1,day(f.t),clock(f.t),f.kind,Review01.original(f),countNow(f),f.ref??'未核对',f.ref!=null?checkText(f.ref,Review01.original(f)):'—',f.joint?.density?'三模型，密度估算 '+Math.round(CrowdMap.inZone(f.joint.density.map,deskRegion))+' 人':f.joint?'双模型':'原记录',f.ms+' 毫秒'+(f.recovered13?'，连续图补回 '+f.recovered13:'')+(f.missing13?'，待核 '+f.missing13:''),f.automatic?(f.views?.some(v=>v.zoom)?'核对补入 ':'补拍新增 ')+activePeople(f).filter(b=>b.source==='view').length+'，手动新增 '+activePeople(f).filter(b=>b.source==='manual').length+'，移除 '+(Review01.original(f)-activePeople(f).filter(b=>!Review01.reviewed(b)).length):'原始结果',...(f.views||[]).map(v=>(v.zoom?v.zoom+'倍局部检出 ':'全图补拍检出 ')+v.n+'，疑似重合 '+v.duplicates+'，当次确认 '+v.accepted+'，'+v.ms+' 毫秒')].join('　')),
   deskIndex?'进出估算　进 '+seq.enter+'　出 '+seq.leave:'单张不估进出',
   ...seq.steps.slice(1).map((s,i)=>'第 '+(i+2)+' 张　进 '+s.filter(x=>x.inward).length+'　出 '+s.filter(x=>!x.inward).length),seq.trend?'未来十分钟逐分推算　'+seq.trend.next.join('、')+' 人':seq.reason,seq.mae==null?'':'下一张平均相差 '+seq.mae.toFixed(1)+' 人','推算仅供参考，需人工复核。']
  download('人数核对-'+day(Date.now())+'.txt','\uFEFF'+rows.join('\r\n'))
 }
})
function offlineRender(){
 shell.innerHTML=`<header class="mast">${artwork()}<div class="mastbody">${brand()}<span class="mastRight"><span class="demoChip">离线计数</span>${window.SaigTheme?.button('mastBtn')??''}</span></div></header><div class="page"><main><div class="pagebar"><h1>拍照数人</h1>${btn('识别说明','trendHelp')}</div>${questionLine(1)}<section id="view"></section></main></div>`
 showCounter()
}
