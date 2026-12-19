'use strict'
// Review aids never change the finding, share an image or close a case.
const ReviewDesk=(()=>{
 const focus=['','核对区域、面积和漏算重算','核对车辆类型与进出方向','核对姿势和持续时间','对照前后动作，留意表演或玩闹','对照人数曲线和排队区域','放大查看物品形状','逐图核对衣着或随身物品','核对启用时段和装束、物品','核对描述、点位和时间']
 const alternatives=[[],
  ['重复计数','漏算人数','面积有误','区域有误'],
  ['车型不符','未驶入','机位移动','路宽有误'],
  ['系鞋带','下蹲拍照','正常坐卧','遮挡误判'],
  ['玩闹','拥抱','跳舞','表演'],
  ['正常排队','活动时段','计数波动','机位移动'],
  ['雨伞','自拍杆','扇子','普通物品'],
  ['衣着不符','物品不符','时间不符'],
  ['日常口罩','帽子','节庆装扮','普通包裹'],
  ['描述不符','时间不符','点位不符']]
 const confirm=['','请填写核对后的人数和区域','请填写所见车型和方向','请填写姿势和持续时间','请填写前后画面的变化','请填写人数和持续时间','请填写可见物品特征','请填写衣着或物品特征','请填写装束或物品特征','请填写匹配到的条件']
 const isAuto=e=>!e.manual&&!e.metaOnly&&(e.live||e.automatic)&&[1,2,3,4,5,6,8].includes(e.n)
 function advice(e){
  if(e.shared||e.ticket)return '请在协同交接中核对记录。'
  if(e.state===1)return '登记实际措施，或转交其他席位。'
  if(e.state>1)return '有新情况时可更正。'
  return focus[e.n]||'请核对画面。'
 }
 const refList=e=>Array.from(new Set([e.fid,...e.refs])).map(byId).filter(f=>f&&!f.metaOnly&&Casebook.of(f)===Casebook.lane(e)).sort((a,b)=>a.t-b.t)
 const prior=(a,id)=>a.findIndex(f=>f.id===id)
 function material(e){
  if(e.metaOnly)return ''
  const all=refList(e),idx=prior(all,e.fid)
  const timeline=all.length>1&&[2,3,4,5,8].includes(e.n)
  const time=timeline?((all.at(-1).t-all[0].t)/1000).toFixed(1).replace(/\.0$/,'')+' 秒':''
  const clue=e.n===4&&idx>=0?'前 '+idx+' 张 · 后 '+(all.length-idx-1)+' 张':all.length+' 张'+(time?' · '+time:'')
  const source=e.work15?'点选建单':e.manual?'人工补充':Casebook.lane(e)==='demo'?'演练样例':e.n===7||e.n===9?'人工选图':e.live?'实时取景':'图片分析'
  const hint=e.n===4&&idx>=0&&(idx<5||all.length-idx-1<5)?' · 抓拍不足':''
  return `<div class="between proofBar15"><small>${source} · ${clue}${hint}</small>${all.length>1?btn('对照画面','proof15:'+e.id+':'+idx,'tiny'):''}</div>`
 }
 function compare(id,idx){
  const e=Casebook.lookup(id)
  if(!e||e.id!==selected||Casebook.lane(e)!==Casebook.scope||e.metaOnly)throw Error('请回到原记录')
  const all=refList(e),k=prior(all,e.fid),i=+idx,f=all[i]
  if(!f||k<0)throw Error('关联图不可用')
  const shift=Math.round((f.t-e.t)/100)/10
  const chart=(x,word)=>`<figure><img src="${esc(getPic(x))}" alt="${word}"><figcaption><b>${word}</b><span>${esc(cams[x.cam])}　${clock(x.t)}</span></figcaption></figure>`
  const other=i===k?all[k>0?k-1:k+1]:all[k]
  const label=(x)=>x.id===e.fid?'提示图':x.t===e.t?'关联图':x.t<e.t?'此前':'此后'
  const shots=[other,f].sort((a,b)=>a.t-b.t).map(x=>chart(x,label(x))).join('')
  const step=(j,title)=>btn(title,'proof15:'+id+':'+j,'tiny '+(i===j?'primary':''),j<0||j>=all.length?'disabled':'')
  dialog('对照画面',`<div class="between"><b>${esc(Casebook.number(e))}</b><span>${i+1} / ${all.length}${shift?' · '+(shift>0?'+':'')+shift+' 秒':''}</span></div>
    <div class="compare15">${shots}</div><div class="actions">${step(i-1,'上一张')+step(k,'提示图')+step(i+1,'下一张')+btn('回到复核','close','tiny')}</div>`,'proofDialog15')
 }
 function reason(e,to){
  if(+to!==2)return ''
  return '<div class="actions cause15">'+[...alternatives[e.n]||[],'重复提示','画面不清'].map((x,i)=>btn(x,'cause15:'+i,'tiny')).join('')+'</div>'
 }
 function choose(i){
  const e=Casebook.check()
  const labels=[...alternatives[e.n]||[],'重复提示','画面不清']
  const node=$('#reason')
  if(!node||!labels[i]||e.state!==0||!pop.querySelector('[data-act="decide:2"]'))return
  const prev=node.dataset.cause
  if(!node.value.trim()||prev===node.value)node.value=labels[i]
  else if(prev&&node.value.startsWith(prev+'，'))node.value=labels[i]+node.value.slice(prev.length)
  else node.value=(labels[i]+'，'+node.value).slice(0,160)
  node.dataset.cause=labels[i]
  for(const b of $$('.cause15 button'))b.classList.toggle('primary',b.dataset.act==='cause15:'+i)
  node.focus()
 }
 function placeholder(e,to){
  return +to===1?confirm[e.n]||'填写确认依据':+to===3?'填写采取的措施和结果':+to===2?'可点选或填写原因':'填写更正原因'
 }
 // One status per event at the end of the selected day. Do not mix in
 // manually submitted clues or interpret operator feedback as model accuracy.
 function breakdown(rows,stamp){
  const set=rows.filter(isAuto)
  const checked=set.filter(e=>e.state>0)
  const dismissed=checked.filter(e=>e.state===2)
  const cutoff=Date.parse(stamp+'T00:00:00+08:00')+86400000
  const groups=new Map()
  for(const e of dismissed){
   const log=e.logs.filter(l=>l.at<cutoff&&l.to===2&&l.from!==2).at(-1)
   const cat=log?.cause||'其他原因'
   if(!groups.has(cat))groups.set(cat,[])
   groups.get(cat).push(e)
  }
  return {set,checked,dismissed,groups:[...groups].sort((a,b)=>b[1].length-a[1].length)}
 }
 function recap(rows,stamp){
  const {set,checked,dismissed,groups}=breakdown(rows,stamp)
  if(!set.length)return ''
  const total=dismissed.length
  return `<article class="card recap15"><div class="between"><h2>识别回看</h2><small>只统计自动提示</small></div>
    <div class="switch15">${btn('待核 '+(set.length-checked.length),'recap15:new')+btn('已核 '+checked.length,'recap15:seen')+btn('误报 '+total,'recap15:drop',total?'waiting':'')}</div>
    ${groups.map(([label,rows],i)=>btn('<span>'+esc(label)+'</span><b>'+rows.length+' 条　›</b>','recap15:'+i,'rowLink')).join('')}</article>`
 }
 function view(which){
  const {set,checked,dismissed,groups}=breakdown(report(date).entries.filter(e=>dayHit(e)),date)
  const [label,rows]=which==='new'?['待核提示',set.filter(e=>!e.state)]:which==='seen'?['已核提示',checked]:which==='drop'?['误报记录',dismissed]:groups[+which]||['误报记录',[]]
  dialog(esc(label)+'　'+rows.length+' 条',rows.map(eventRow).join('')||'<p class="blank">暂无记录</p>')
 }
 function text(rows,stamp){
  const {set,checked,dismissed,groups}=breakdown(rows,stamp)
  if(!set.length)return []
  return ['','自动提示 '+set.length+' 条　已核 '+checked.length+' 条　误报 '+dismissed.length+' 条',...groups.map(([k,a])=>k+'　'+a.map(Casebook.number).join('、'))]
 }
 Object.assign(handlers,{proof15:compare,cause15:choose,recap15:view})
 return {material,advice,reason,placeholder,recap,text}
})()
