'use strict'
const Assessment=(()=>{
 const tag=['','数清人数','认准人车','区分蹲坐','排除玩闹','比对变化','排除长物','跨点找回','按需开启','前五命中','复核留痕']
 const guide=['',
 '先在同一范围独立点数，再比对原始结果。按密集、远距离、遮挡分组。拍全边缘，换高位补拍，逐点去重。保留修正前的误差。',
 '先标出人、自行车和机动车，逐框对照。再画禁行区，用带时间的连续图检查驶入、过线与速度。单图不算车速。',
 '先看系鞋带、蹲拍与躺地的对照。再用同一机位连续图确认位置和时长。单图看不出是否晕厥。',
 '先让模型看图。再核对推打与拥抱、玩闹、舞台动作。发生争议时查看前后各五张，不判断动机。',
 '在六张连续图里核对人数变化。分别设置围聚时长、排队范围和免提示时段，检查人数曲线。',
 '把道具刀和雨伞、自拍杆、面包、折扇放一起比。放大看边缘与手柄，人工判断。',
 '选黄色行李箱，核对四个点位与出现顺序。只比较物品或衣着候选，不推断身份。',
 '先查默认关闭，再设有效时段。持续遮面需连续图，大件单独核对。口罩和日常装扮不作风险依据。',
 '先为每条描述指定目标，再查前五张。只要其中有一张目标就记该题命中一次。现场题目另测。',
 '点击地图和列表查看同一截图，填写复核依据，选择确认或误报。确认后登记处置，再核对交接日报。']
 const pct=(k,n)=>n?(100*k/n).toFixed(1)+'%':'待测'
 const counter=(a,b)=>a+' / '+b
 const stat=(a,b)=>`<div><strong>${a}</strong><small>${b}</small></div>`
 const group=(...x)=>'<div class="exStats">'+x.join('')+'</div>'
 const note=s=>'<p class="exNote">'+s+'</p>'
 const line=(a,b)=>'<div class="exLine"><span>'+a+'</span><b>'+b+'</b></div>'
 const view=(name,body)=>{dialog(name,'<div class="exBody">'+body+'</div>','exam12');pop.scrollTop=0;pop.querySelector('.stack').scrollTop=0}
 const go=n=>{pop.close();if(n===1)return handlers.countDesk();navigate(n)}
 const list=(n,g)=>trialEvidence.cases.filter(c=>c.n===n&&(!g||c.group===g))
 const label=(n,y)=>y?({3:'躺地候选',4:'冲突候选',6:'刀具候选',8:'特征候选'})[n]:'未触发'
 const frame=(n,f)=>{
   const a=evaluateFrame(f),c=conflictEvidence(f)
   const hit=+({3:a.down,4:a.fight,6:a.knife,8:a.mask||a.parcel})[n]
   const detail=n===4?(a.fight?'请核对前后动作':c.pause?c.label:'动作证据不足'):n===3?FallRules.classify(f).label:n===8?(a.parcel?'大件候选':a.mask?'遮面候选，待核时长':'无明确特征'):a.knife?'请放大核对':'未见明确刀具'
   return {hit,detail}
 }
 function index(){
   view('十题实测',`<div class="exHead"><b>01 号导师席</b><span>10 道题　·　780 分</span></div>${note('选题看评分标准、实测结果和错例。每题按原表列权重，页面不代评委打分。')}
    <div class="exIndex">${units.map(n=>btn(`<em>${pad(n)}</em><div><b>${esc(named(n))}</b><small>${tag[n]} · ${papers[n][1]} 分</small></div>${ic('arrow',15)}`,'exam:'+n)).join('')}</div>
    <div class="actions">${btn('值班中心','exGo:10')+btn('交接日报','openTopic:11')}</div>`)
 }
 function counts(){
  const data=trialEvidence.old
  const report=r=>{const pass=r.filter(x=>Math.abs(x[3]-x[2])*10<=x[2]).length;return counter(pass,r.length)+' 张'}
  return '<h3>公开图 · 离线复测</h3>'+group(stat(report(data),'误差 ≤10%'),stat(report(data.filter(x=>x[1]===2)),'末轮独立图'))+
   Object.entries({dense:'密集人群',far:'远距离',occluded:'严重遮挡'}).map(([k,v])=>line(v,report(data.filter(x=>x[0]===k)))).join('')+
   note('每张误差＝人数差的绝对值 ÷ 参考人数。前 26 张参与调试，后 14 张独立测试。')+
   '<details><summary>逐张查错</summary>'+data.map(([k,g,a,b],i)=>line(pad(i+1)+' · '+({dense:'密集',far:'远距',occluded:'遮挡'})[k]+' · '+(g===2?'独立':'调试'),a+' → '+b+' 人　'+pct(Math.abs(b-a),a))).join('')+'</details>'
 }
 const names2=['人员','非机动车','机动车']
 const column=rows=>[0,1,2].map(i=>[0,1,2].map(j=>rows.reduce((s,r)=>s+r[i][j],0)))
 function traffic(totals){
  const [ref,out,hit]=[0,1,2].map(i=>totals.reduce((s,x)=>s+x[i],0))
  return group(stat(counter(hit,ref),'正确 / 标注'),stat(pct(hit,ref),'标注找回率'),stat(pct(hit,out),'框命中率'))+
    totals.map(([a,b,c],i)=>line(names2[i]+'　'+counter(c,a),'漏 '+(a-c)+' · 额外 '+(b-c))).join('')+
    note('模型共报 '+out+' 个，匹配 '+hit+'，未匹配标注 '+(ref-hit)+'，额外框 '+(out-hit)+'。')
 }
 function road(){
  const r=trialEvidence.publicRows
  return '<h3>85% 怎么算</h3>'+note('原题只给门槛，未指定公式。自测同时列出找回率（正确 ÷ 标注）与框命中率（正确 ÷ 检出）。同类框交并比至少一半，一对一匹配。')+
   '<h3>公开图 · '+r.length+' 张</h3>'+traffic(column(r.map(x=>x[2])))+
   note('Open Images 验证集。人员标注含骑行者，不等同纯行人。公开标注可能不全，额外框需人核查。')+
   '<details><summary>逐张核对</summary>'+r.map(([id,ms,score],i)=>'<details><summary>'+pad(i+1)+'　'+id+' · '+ms+' 毫秒</summary>'+traffic(score)+'</details>').join('')+'</details>'+
   '<details><summary>合成骑行 · 8 张</summary>'+traffic(column(trialEvidence.bike))+note('同一场景连续八帧，调试用参考框。四位行人和一位骑手分列复核，不作独立测试。')+'</details>'+
   note('禁行区按完整事件核对。同一次驶入只记一次。没有按小时标注的连续素材，每小时误报待测。')
 }
 function rates(rows){
  const p=rows.filter(x=>x.expected),q=rows.filter(x=>!x.expected),h=p.filter(x=>x.observed).length,w=q.filter(x=>x.observed).length
  return group(stat(counter(h,p.length),'正例检出'),stat(counter(w,q.length),'正常误报'),stat(pct(w,q.length),'误报率'))
 }
 function actions(n){
  const g=n===3||n===4?'复测':'旧图',rows=list(n,g)
  const grid=a=>'<div class="exGrid">'+a.slice().sort((x,y)=>Number(y.expected!==y.observed)-Number(x.expected!==x.observed)).map(c=>{
    const bad=c.expected!==c.observed
    return btn(`<img loading="lazy" src="${c.file}" alt="${c.mark}"><b>${c.mark}</b><small>${bad?c.observed?'误报':'漏检':label(n,c.observed)}</small>`,'exPic:'+c.id,bad?'exBad':'')
  }).join('')+'</div>'
  return '<h3>合成单图 · '+g+'</h3>'+rates(rows)+note('点图可重跑。数字取本机识别记录，单图候选不能代替连续事件验收。')+grid(rows)+
    (n===4&&typeof StreetVision!=='undefined'?note('早期本站快测检出 5/5，误报 2/7。本次同组复测检出 5/5，误报 0/7，仅为单图回归。笑着比拳和玩闹拉扯仍需看前后图。'):'')+
    (n===4?note('上批调试中，武术表演和搂脖玩闹误报。加入动作对照后，原图误报从 2/8 降为 0/8。复测保留了笑着比拳的错例。'):'')+
    (n===8?note('这里只核对画面特征。业务提示默认关闭，开启后仍按时段和停留时长判断。'):'')+
    ['调试','旧图'].filter(k=>k!==g&&list(n,k).length).map(k=>'<details><summary>'+k+' · '+list(n,k).length+' 张</summary>'+rates(list(n,k))+grid(list(n,k))+'</details>').join('')
 }
 const prompts=[['红外套黑背包',[13,14,15,16]],['有人正在系鞋带',[2]],['两个人抱在一起',[4]],['有一把雨伞',[6]],['快递员搬着大箱子',[8]],['红色自行车',[10]],['坐在长椅上看书',[12]],['下午3点后有黄色行李箱',[13,14,15,16]],['有人倒地',[1]],['蓝色汽车',[9]]]
 function trials(){
  const demoFrames=D.frames.filter(f=>Casebook.of(f)==='demo')
  if(!demoFrames.some(f=>f.sample))return note('请先载入合成样例。')+btn('载入样例','exSamples','primary')
  const start=performance.now(),rows=prompts.map(([q,ref],i)=>{
    const found=search(q,-1,'00:00','23:59','',false,demoFrames).rows.slice(0,5),pos=found.findIndex(x=>ref.some(n=>'a'+n===x.f.sample))
    return {ok:pos>=0,html:btn(q+'　·　'+(pos>=0?'第 '+(pos+1)+' 名':'未命中'),'exFind:'+i,'exFind')}
  })
  return '<h3>演练图库 · 十条自拟描述</h3>'+group(stat(counter(rows.filter(x=>x.ok).length,10),'前五命中'),stat(Math.ceil(performance.now()-start)+' 毫秒','十次排序'))+
    note('目标为指定合成图。图库未载入目标时不计命中。点描述看实际结果。')+rows.map(x=>x.html).join('')
 }
 function workflow(n){
  if(n===9)return trials()
  if(n===5){
   const series=D.frames.filter(f=>/^g[1-6]$/.test(f.sample||'')).slice(-6)
   return series.length?'<h3>步道连续图</h3>'+series.map((f,i)=>{const a=analyze(f);return line(clock(f.t)+'　'+a.n+' 人',a.hints[5]||'无新增提示')}).join('')+note('只演示六张图的变化，小时误报待测。'):'请先载入步道连续图。'
  }
  if(n===7)return note('用图中行李箱查询，四个点位分别核对。起始图单独列出，找回率按全部参考图计算。')+btn('查黄色箱','exTrack','primary')
  const events=Casebook.events()
  return group(stat(events.length,Casebook.label()+'提示'),stat(events.filter(e=>e.logs.length).length,'已有记录'),stat(events.filter(e=>e.state===3).length,'已处置'))+
    '<div class="actions">'+btn('交接日报','openTopic:11')+btn('查看列表','exGo:10')+'</div>'
 }
 function page(n){
  n=+n
  const [title,pts]=papers[n],body=n===1?counts():n===2?road():[3,4,6,8].includes(n)?actions(n):workflow(n)
  const k={1:'拍照数人',3:'倒地核查',9:'查找图片',10:'值班中心'}[n]||'进入业务'
  view(pad(n)+'　'+named(n),`<div class="exHead"><b>${tag[n]}</b><span>题值 ${pts} 分</span></div>
    <div class="actions">${btn(k,'exGo:'+n,'primary')}${btn('全部题目','examIndex')}${[1,2,3,4,6,8].includes(n)?btn(n===1?'登记误差':'换图实测','exTry:'+n):''}</div>
    <div class="exRubric"><b>${title}</b>${markingGuide[n].map(([k,w])=>line(k,w+' 分')).join('')}</div>
    <small>原评分表权重合计 100 分，题值另列。</small>
    ${note(guide[n])}${ledger(n)}${evidence15(n)}${body}
    <div class="actions">${btn('全部题目','examIndex')+btn(n===10?'回到首题':'下一题','exam:'+(n%10+1),'primary')}</div>`)
 }
 const canQuick=c=>!!c&&[3,4,6,8].includes(c.n)&&useServer()&&countOnline()&&/^app\/ex12\/[a-zA-Z0-9]+\.(jpg|png)$/.test(c.file)
 function picture(id){
  const c=trialEvidence.cases.find(x=>x.id===id)
  view(c.mark+' · 合成图',`<img class="exPhoto" src="${c.file}" alt="${c.mark}">
   ${line('参考类别',c.expected?'应检出':'正常对照')}
   ${line('历史自测',label(c.n,c.observed))}
   ${c.original==null?'':line('优化前',label(c.n,c.original))}
   ${c.read?line('人工读图参考',c.read):''}
   ${note('仅作姿态或物品提示。'+(c.read?'读图参考单列。':'')+(canQuick(c)?'本站快测仅发送这张合成图到本站，无需下载模型。':'')+(location.protocol!=='file:'?'本机重跑首次需下载模型。':''))}
   <div class="actions">${(canQuick(c)?btn('本站快测','exQuick:'+id,'primary'):'')+btn('本机重跑','exRun:'+id,canQuick(c)?'':'primary')+btn('返回实测','exam:'+c.n)}</div>`)
 }

