'use strict'
// Extra desk actions only. The existing portal, board, detail and login remain in charge of layout.
const StreetUI=(()=>{
 const search=()=>$('#searchInput')
 const locationOf=e=>e.pointName||cams[e.cam]||''
 function matches(e){
  const words=search()?.value.trim().toLowerCase()
  if(!words)return true
  const text=[locationOf(e),names[e.n],e.msg,e.work15?'工单 '+e.work15.label:'',e.follow15?.text,Casebook.number(e),statuses[e.state]].join(' ').toLowerCase()
  return words.split(/\s+/).every(word=>text.includes(word))
 }
 function showTime(){
  const place=$('.mastRight .desktop')
  if(!place||[13,14,16].includes(tab))return
  const now=Date.now()
  place.textContent=day(now)+' '+clock(now).slice(0,5)+'　北京'
 }
 setInterval(showTime,15000)
 function frame(){
  showTime()
  if(tab!==10||search())return
  const bar=$('.pagebar'),row=bar?.querySelector('.row'),actions=bar?.querySelector('.actions')
  if(!row||!actions)return
  const input=document.createElement('input')
  input.type='search';input.id='searchInput';input.maxLength=80
  input.placeholder='搜索点位、提示或编号';input.setAttribute('aria-label','搜索预警')
  input.autocomplete='off'
  row.append(input)
  if(!bar.querySelector('[data-act="tab:9"],[data-act="hub:9"],[data-act="streetFind"]'))
   actions.insertAdjacentHTML('afterbegin',btn('一句话查图','streetFind'))
  const update=()=>{point=-1;selected=0;board()}
  input.addEventListener('input',event=>{if(!event.isComposing)update()})
  input.addEventListener('compositionend',update)
  input.addEventListener('keydown',event=>{
   if(event.key==='Enter'&&!event.isComposing){event.preventDefault();$('#queue')?.scrollIntoView({block:'nearest'})}
  })
  if(Casebook.scope==='demo'&&!selected&&state<0&&point<0&&!kind)
   selected=Casebook.events().find(e=>e.n===1&&e.state===0)?.id||0
 }
 function enhance(cards,cur){
  const queue=$('#queue'),panel=$('#case'),map=$('#view .board .geo')
  if(!queue||!panel||!map)return
  const n=cards.filter(e=>e.n===1).length
  const pending=cards.filter(e=>e.n===1&&!e.state).length
  queue.querySelector('.tabs')?.insertAdjacentHTML('afterend',
   `<div class="between deskQuick"><div class="actions">${btn('客流预警 '+n,'streetCrowd',kind===1?'tiny primary':'tiny','aria-pressed="'+(kind===1)+'"')}${btn('重置筛选','streetClear','flat tiny')}</div><small>客流待核 ${pending}</small></div>`)
  const today=day(Date.now()),r=report(today)
  const crowd=r.entries.filter(e=>e.n===1&&e.state===0).length
  map.parentElement.insertAdjacentHTML('beforeend',`<div class="between deskReport"><b>交接日报</b><small>今日待核 ${r.totals[0]}（客流 ${crowd}）　待处置 ${r.totals[1]}</small><div class="actions">${btn('查看日报','tab:11','tiny')+btn('导出日报','streetExport','flat tiny')}</div></div>`)
  if(!cur)return
  const shot=panel.querySelector('.preview')
  if(shot?.hasAttribute('data-act')){
   shot.setAttribute('role','button');shot.tabIndex=0;shot.setAttribute('aria-label','查看原图')
   shot.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();shot.click()}})
  }
  // The actual action buttons carry permission checks and the exact record ID.
  const decision=panel.querySelector('[data-act^="review:"],[data-act^="source:"]')?.closest('.actions')
  if(decision&&shot?.nextElementSibling)shot.nextElementSibling.after(decision)
  const text=panel.querySelector('p')
  if(text){
   const tip=ReviewDesk.advice(cur)
   text.insertAdjacentHTML('afterend','<small class="deskAdvice">'+tip+'</small>')
  }
 }
 function filter(k){
  if(search())search().value=''
  kind=k;state=point=-1;selected=0;board()
 }
 const choose=handlers.choose,stat=handlers.homeStat
 Object.assign(handlers,{
  streetClear:()=>filter(0),streetCrowd:()=>filter(1),
  streetFind:()=>{navigate(9);$('#query')?.focus()},
  streetExport:()=>{const today=day(Date.now());download('值班日报-'+today+'.txt','\uFEFF'+dayText(report(today),today))},
  homeStat:i=>{if(search())search().value='';stat(i)},
  choose:id=>{
   const e=Casebook.lookup(id)
   if(e&&search()&&!matches(e))search().value=''
   choose(id)
   if(innerWidth>=640&&innerWidth<=1120)$('#case')?.scrollIntoView({block:'nearest'})
  }
 })
 return {frame,matches,enhance}
})()

