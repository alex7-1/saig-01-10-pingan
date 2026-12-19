'use strict'
let routeMode=null,routeFrom=0,lookupFocus='',snapshotSearch=null
const eligibleRoutes=()=>tracks.filter(x=>x.score>=cut&&!x.excluded)
const searchPicture=f=>btn('查看原图','zoom:'+f.id,'tiny')
function routeSnapshot(){
 if(!routeMode)return null
 return {root:routeMode.root,index:routeMode.index,fast:!!routeMode.fast,cut,rows:tracks.map(x=>({fid:x.f.id,score:x.score,crop:x.crop,excluded:!!x.excluded})),ms:routeMode.ms}
}
function restoreRoute(data){
 if(!data||!byId(data.root)||Casebook.of(byId(data.root))!==Casebook.scope)return false
 routeMode={root:data.root,index:data.index,ms:data.ms,fast:!!data.fast}
 tracks=data.rows.map(x=>({...x,f:byId(x.fid)})).filter(x=>x.f&&Casebook.of(x.f)===Casebook.scope)
 targetIdx=data.index;cut=data.cut;focusId=data.root
 return !!tracks.length
}
function routePanel(){
 const rows=eligibleRoutes()
 const extra=rows.filter(x=>x.f.id!==routeMode?.root)
 return `<div class="between"><b>相似候选 · ${extra.length} 张</b><span class="tag">${new Set(rows.map(x=>x.f.cam)).size} 个点位</span></div>
  ${mapView([],byId(focusId).cam,rows.map(x=>x.f))}
  <label>相似度下限　${Math.round(cut*100)}%<input aria-label="相似度下限" id="cut" type="range" min="20" max="99" value="${Math.round(cut*100)}"></label>
  <div class="actions">${btn('保存路线','routeSave','primary')}${btn('全部恢复','routeReset')}${btn('导出清单','routeExport')}</div>
  <small>${routeMode?.fast?'本机比色':'外观比对'} · 起始图单列 · ${tracks.filter(x=>x.excluded).length} 张排除 · 检索 ${routeMode?.ms||0} 毫秒</small>`
}
function showRoute(){
 const rows=eligibleRoutes()
 $('#results').innerHTML=`<div class="grid">${rows.map(({f,score},i)=>tile(f,btn('查看','candidate:'+f.id,'tiny primary')+(f.id!==routeMode?.root?btn('排除','exclude:'+f.id,'tiny')+btn('送复核','send:7:'+f.id,'tiny'):'<span class="tag">起始图</span>'),'<div id="route'+f.id+'" data-route-cam="'+f.cam+'" class="between"><b>'+pad(i+1)+'　'+esc(cams[f.cam])+'</b><span class="tag">'+Math.round(score*100)+'%</span></div><small>'+day(f.t)+'</small>')).join('')}</div>`
 $('#cut').onchange=e=>{cut=+e.target.value/100;analysisView()}
}
function routeCandidate(id){
 const list=eligibleRoutes(),i=list.findIndex(x=>x.f.id===id)
 if(i<0)throw Error('候选已变化')
 const {f,crop,score}=list[i]
 const nav=(delta,word)=>list[i+delta]?btn(word,'candidate:'+list[i+delta].f.id,'tiny'):''
 const area=crop?`<i style="left:${crop[0]*100}%;top:${crop[1]*100}%;width:${(crop[2]-crop[0])*100}%;height:${(crop[3]-crop[1])*100}%"></i>`:''
 dialog('候选 '+(i+1)+' / '+list.length,`<div class="routeImage"><img src="${getPic(f)}" alt="外观候选">${area}</div>
  <b>${esc(cams[f.cam])}　${Math.round(score*100)}%</b><small>${metaTime(f.t)}　${imgLabel(f)}</small>
  <div class="actions">${nav(-1,'上一张')}${nav(1,'下一张')}${btn('回到路线','close','tiny primary')}${id!==routeMode.root?btn('排除','exclude:'+id,'tiny'):''}</div>`)
}
function savedRoutes(){
 const routes=(D.routes||[]).filter(r=>r.lane===Casebook.scope)
 return routes.length?`<details class="savedRoutes"><summary>已存路线　${routes.length} 条</summary>${routes.map(r=>btn(esc(cams[byId(r.root)?.cam]||'起点')+' · '+metaTime(r.saved)+' · '+r.total+' 张','routeOpen:'+r.id,'rowLink')).join('')}</details>`:''
}
function openResearch(e){
 if(!e||!e.research)return false
 if(e.n===7){
  navigate(7,e.research.root)
  if(restoreRoute(e.research)){routeFrom=e.id;analysisView();document.getElementById('route'+e.fid)?.scrollIntoView({block:'center'});return true}
 }
 if(e.n===9){
  navigate(9,e.fid)
  const {q,cam,begin,end,on}=e.research
  query=q;found=search(q,cam,begin,end,on,true);found.ms=0;lookupFocus=e.fid;snapshotSearch=e
  lookup();document.getElementById('match'+e.fid)?.scrollIntoView({block:'center'});return true
 }
 return false
}
function searchNow(q,fields={}){
 const start=performance.now()
 const {cam=-1,begin='00:00',end='23:59',on='',fixed=false}=fields
 const result=search(q,cam,begin,end,on,fixed)
 result.ms=Math.ceil(performance.now()-start)
 query=q;found=result;lookupFocus='';snapshotSearch=null;lookup()
}
function lookup(){
 const rows=found?.rows||Casebook.frames().filter(f=>!f.measure).reverse().map(f=>({f}))
 const unknown=query&&found&&!found.keys.length&&!Object.keys(found.auto).length&&!/点|时|号|今天|昨天|昨日|前天/.test(query)&&!cams.some(s=>query.includes(s))
 const recent=Casebook.events().filter(x=>x.n===9&&x.research&&!x.metaOnly).slice(0,6)
 const scope=found?[found.on||'全部日期',cams[found.cam]||'全部点位',found.begin+' 至 '+(found.end<found.begin?'次日 ':'')+found.end].join(' · '):''
 $('#view').innerHTML=`<div class="stack">${snapshotSearch&&lookupFocus?Casebook.original(byId(lookupFocus),9):''}
  <form id="find" class="card stack"><label class="block query">描述画面<input id="query" value="${esc(query)}" placeholder="今天下午三点到五点有黄色行李箱" maxlength="120"></label>
  <div class="form2">${select('点位','location',cams,found?.cam??-1,'全部点位')+field('日期','searchDate',found?.on||'','date')+field('开始','begin',found?.begin||'00:00','time')+field('结束','end',found?.end||'23:59','time')}</div>
  <div class="actions"><button class="primary">查找图片</button>${found?btn('按条件筛选','useFilters'):''}${btn('重置','reset','flat tiny')}</div>
  <div id="searchError" role="alert" class="fail"></div></form>
  <div class="actions">${['红外套黑背包','黄色行李箱','骑自行车','坐着看书'].map((q,i)=>btn(q,'example:'+i,'tiny')).join('')}</div>
  ${recent.length?'<details><summary>已送复核</summary>'+recent.map(e=>btn(esc(e.research.q||'按时间查找')+' · '+Casebook.number(e),'choose:'+e.id,'rowLink')).join('')+'</details>':''}
  ${found?'<div class="scopeBar">'+esc(scope)+'</div>':''}<div id="results"></div></div>`
 $('#find').onsubmit=e=>{
  e.preventDefault()
  const q=$('#query').value.trim(),values={cam:+$('#location').value,begin:$('#begin').value||'00:00',end:$('#end').value||'23:59',on:$('#searchDate').value}
  const follow=found&&/^(只看|再看|改为|换到|改到|筛选|换成)/.test(q)
  if(!follow&&found&&q!==found.q)for(const [k,v] of Object.entries(found.auto))if(values[k]===v)delete values[k]
  try{
   if(follow){
    const implicit=!/凌晨|上午|早上|下午|晚上|傍晚|中午|夜间/.test(q)&&found.begin>='12:00'&&found.begin<=found.end
    const detail=TimeQuery.parse(implicit?q.replace(/(?<![\d一二两三四五六七八九十])([一二两三四五六七八九十\d]+)(?=点(?!位)|时|:|：)/,'下午$1'):q)
    const scene=terms(detail.text).length?detail.text:TimeQuery.parse(found.q).text
    const context={...values,...detail.auto,fixed:true};searchNow(scene,context);found.auto={...values,...detail.auto}
   }else searchNow(q,values)
  }catch(err){$('#searchError').textContent=err.message}
 }
 $('#results').innerHTML=unknown?'<div class="note amber">描述未覆盖，请换成颜色、物品或动作。</div>':`<div class="between cardhead"><h2>${found?'相似图片':'最近图片'}　<small>${rows.length} 张</small></h2><small>${found?esc(found.keys.join(' · '))+'　排序 '+found.ms+' 毫秒':'支持常用外观、动作和物品词'}</small></div>
  <div class="grid">${rows.map(({f},i)=>tile(f,btn('导出','save:'+f.id,'primary tiny')+btn('送复核','send:9:'+f.id,'tiny')+btn('查路线','traceFound:'+f.id,'tiny'),'<div id="match'+f.id+'" class="between"><b>'+pad(i+1)+'</b><small>'+day(f.t)+'</small></div>')).join('')}</div>${rows.length?'':'<p class="empty">此时间和点位没有图片</p>'}`
}
Object.assign(handlers,{
 track:async()=>{
  routeFrom=0;const f=byId(focusId),b=possible(f)[targetIdx];if(!b)return
  const t=performance.now();tracks=await waitFor('检索相似外观',()=>track(f,b))
  routeMode={root:f.id,index:targetIdx,fast:!!tracks[0]?.fast,ms:Math.ceil(performance.now()-t)};analysisView()
  toast('检索用时 '+(routeMode.ms/1000).toFixed(2)+' 秒')
 },
 candidate:routeCandidate,
 exclude:id=>{
  const hit=tracks.find(x=>x.f.id===id)
  if(!hit||id===routeMode?.root)throw Error('起始图不能排除')
  hit.excluded=true;pop.close();analysisView();toast('已排除，可点全部恢复')
 },
 routeReset:()=>{tracks.forEach(x=>x.excluded=false);analysisView()},
 routeSave:async()=>{
  const r=routeSnapshot()
  if(!r)return
  const prev=D.routes||[]
  D.routes=[{...r,lane:Casebook.scope,total:eligibleRoutes().length,id:uid(),saved:Date.now()},...prev]
  try{await persist()}catch(e){D.routes=prev;throw e}
  analysisView();toast(locker?'路线已保存在本机':'已存本次体验，退出前请导出')
 },
 routeOpen:id=>{
  const data=D.routes?.find(r=>r.id===id)
  if(!restoreRoute(data))throw Error('缺少原始图片')
  analysisView()
 },
 routeExport:()=>download('外观候选-'+day(Date.now())+'.txt','\uFEFF'+['平安街区　外观候选 · '+Casebook.label(),'相似度只供复核，不作身份判断。',...eligibleRoutes().map(({f,score},i)=>[i+1,metaTime(f.t),cams[f.cam],Math.round(score*100)+'%',f.id===routeMode.root?'起始图':'候选'].join('　'))].join('\r\n')),
 route:i=>{const el=$('[data-route-cam="'+i+'"]');if(el)el.scrollIntoView({block:'center'});else toast('此点位暂无候选')},
 example:i=>searchNow(['红外套黑背包','黄色行李箱','骑自行车','坐着看书'][i]),
 useFilters:()=>searchNow($('#query').value.trim(),{cam:+$('#location').value,begin:$('#begin').value||'00:00',end:$('#end').value||'23:59',on:$('#searchDate').value,fixed:true}),
 reset:()=>{query='';found=null;lookupFocus='';snapshotSearch=null;lookup()},
 save:id=>savePic(byId(id)),
 traceFound:id=>navigate(7,id),
 send:async(n,id)=>{
  n=+n
  if(!liveUnit(n))throw Error('业务维护中')
  const f=byId(id)
  if(!f||Casebook.of(f)!==Casebook.scope||![7,9].includes(n))throw Error('请重新查找')
  const root=byId(routeMode?.root),k=n===7?'相似外观 · '+shapeLabel(possible(root)[routeMode.index])+' · '+cams[root.cam]+'起查':'查图候选 · '+(found?.keys.join('、')||'按时间与点位')
  const research=n===7?routeSnapshot():{q:query,cam:found?.cam??-1,begin:found?.begin||'00:00',end:found?.end||'23:59',on:found?.on||''}
  const code=n===7?[routeMode.root,routeMode.index,id].join('-'):id
  const prior=Casebook.events().find(e=>e.n===n&&e.fid===id&&!e.metaOnly&&e.key===[n,f.batch,f.cam,code].join(':'))
  if(prior)return handlers.choose(prior.id)
  const e=record(n,f,k,n===7?eligibleRoutes().map(x=>x.f.id):[id],code,{research})
  if(!e)return
  try{await persist()}catch(err){D.events.shift();D.next--;throw err}
  handlers.choose(e.id);toast('已送至值班中心')
 }
})

