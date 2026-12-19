'use strict';
let D=fresh(),current=3,playing=false
const liveUnit=()=>true
const el=x=>document.querySelector(x)
const namesLab={3:'倒地救助',8:'遮面核查',99:'协查来函'}
const tabIds=[3,8,99]
if(location.protocol==='https:'||location.protocol==='http:')el('#fallJump').innerHTML='<a href="./#fall" style="display:inline-block;color:#134f9b;font-weight:700;padding:12px 0">第 03 题 · 拍照换图识别　›</a>'
function loadScene(n){
 if(D.events.some(e=>e.n===n))return
 const now=Date.now()
 if(n===99){
 D.events.push({id:D.next++,demoBulletin:true,n,cam:-1,state:0,t:now,created:now,logs:[],msg:'虚构案件档案有历史记录，待授权核查'})
 return
 }
 const down=n===3,dt=down?4:5,cam=down?2:3,keys=down?['s1','s2','s3','s4']:['s13','s14','s15','s16']
 if(!down)D.prefs[cam].mask=true
 const t=Date.parse(day(now)+'T'+(down?'11:20:00':'13:40:00')+'+08:00')
 keys.forEach((id,i)=>{
 const {boxes,m,w,h}=DEMO_DATA[id]
 D.frames.push({id,cam,t:t+i*dt*1000,dt,batch:'sim'+n,source:n,sample:id,boxes,m,w,h})
 })
 ingest('sim'+n,n)
 if(!D.events.some(e=>e.n===n))throw Error('未达到提示条件')
}
const shown=()=>D.events.find(e=>e.n===current)
const evidence=e=>e.demoBulletin?[]:e.refs.map(id=>{
 const f=D.frames.find(f=>f.id===id)
 return {src:DEMO_DATA[id].src,sample:true,t:f.t}
})
function header(){
 el('#labNav').innerHTML=tabIds.map(n=>{const event=D.events.find(x=>x.n===n);return `<button type="button" data-scene="${n}" aria-pressed="${current===n}" ${playing?'disabled':''}><small>${n===99?'独立模拟':'第 '+pad(n)+' 题'}</small><b>${namesLab[n]}</b><em>${event?NoticeDesk.status(event):n===8?'点击开启':'查看来函'}</em></button>`}).join('')
 el('#labSummary').textContent='演练记录 · '+D.events.reduce((sum,e)=>sum+NoticeDesk.sends(e).length,0)+' 次模拟通知'
 el('#labHelp').textContent=current===99?'独立虚构来函，不对应任何照片或真实人员。':current===8?'第 08 题手动开启。本例只检查持续遮挡，不推断身份。':'第 03 题按连续图片计时，达到 10 秒后自动提醒。'
 el('#playAgain').hidden=current===99
 el('#playAgain').disabled=playing
}
function display(){
 header()
 const e=shown()
 NoticeDesk.mount(el('#labEvent'),{e,loc:cams[e.cam],actor:'演练席',frames:evidence(e),updated:header})
}
async function replay(){
 if(playing||current===99)return
 const e=shown(),refs=evidence(e),first=refs[0].t
 playing=true;header()
 for(const [i,f] of refs.entries()){
  const r=D.frames.find(x=>x.id===e.refs[i]),a=analyze(r)
  const elapsed=(f.t-first)/1000
  el('#labEvent').innerHTML=`<div class="ndReplay"><div><img src="${f.src}" alt="合成演练图"><small>合成图 · 加速回放　${clock(f.t)}</small></div><div><h2>${a.hints[current]?'达到阈值，自动提醒':'连续画面核查中'}</h2><p>已持续 <b>${elapsed}</b> 秒　/　阈值 10 秒</p><progress value="${Math.min(elapsed,10)}" max="10"></progress><p>回放不会重复生成通知。</p></div></div>`
  await new Promise(r=>setTimeout(r,850))
 }
 playing=false;display()
}
el('#labNav').onclick=e=>{
 const b=e.target.closest('[data-scene]');if(!b||playing)return
 current=+b.dataset.scene;loadScene(current);display()
}
el('#playAgain').onclick=replay
el('#labReset').onclick=()=>{if(!playing)el('#resetCheck').showModal()}
el('#clearLab').onclick=()=>{D=fresh();current=3;loadScene(3);el('#resetCheck').close();display()}
el('#keepLab').onclick=()=>el('#resetCheck').close()
el('#labSummary').onclick=()=>{
 const text=['平安街区　模拟通知记录　'+day(Date.now()),'仅限本机演练，无实际报警或接警。','']
 for(const e of D.events){
  text.push(namesLab[e.n]+'　'+(cams[e.cam]||'虚构协查单')+'　'+NoticeDesk.status(e))
  text.push(clock(e.created)+'　'+e.msg)
  for(const entry of e.logs)text.push(clock(entry.at)+'　'+entry.reason+'　'+entry.ref)
  text.push('')
 }
 el('#summaryText').textContent=text.join('\n')
 el('#labReport').showModal()
}
el('#saveLab').onclick=()=>{
 const a=document.createElement('a'),href=URL.createObjectURL(new Blob(['\ufeff'+el('#summaryText').textContent],{type:'text/plain;charset=utf-8'}))
 a.href=href;a.download='平安街区-模拟通知记录.txt';a.click();setTimeout(()=>URL.revokeObjectURL(href),2000)
}
el('#closeLab').onclick=()=>el('#labReport').close()
loadScene(3);display()

