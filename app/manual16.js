'use strict'
// A missed object can be drawn on the most recent analysed shot. The
// operator expressly selects the topic. No rescan, upload or numeric score.
const Manual16=(()=>{
 const topics=[
  [3,'down','倒地'],[6,'blade','长刃'],[4,'contact','冲突'],[5,'group','聚集'],
  [2,'vehicle','车辆'],[8,'cover','遮面'],[8,'parcel','大件']
 ]
 const clamp=n=>Math.min(1,Math.max(0,n))
 const drawn=m=>m?.label?.startsWith('手标·')
 function choices(s,cur){
  const p=SignalLog.rules(s.hub)
  const usable=([n])=>liveUnit(n)&&(n!==8||p.mask&&cur.a.active)&&(![2,5].includes(n)||s.zoom===1)
  return topics.filter(usable).sort(([a],[b])=>Number(b===s.hub.focus)-Number(a===s.hub.focus))
 }
 function open(s){
  const h=s.hub,cur=h.current
  if(!cur||h.preview||s.cancelled||h.db!==D||s.pressing15||s.paused15||s.manual16||h.picking15)return
  const {f}=cur
  if(f.id!==s.latest?.photoId||f.batch!==h.batch||!f.src)return
  const options=choices(s,cur)
  if(!options.length)return
  const root=document.createElement('dialog'),editor=s.manual16={root}
  editor.wait=new Promise(resolve=>{editor.resume=resolve})
  // Any inference already under way is for another point in time. A
  // result delivered during the edit cannot replace the frozen picture.
  s.generation++
  const valid=()=>!s.cancelled&&s.manual16===editor&&h.db===D&&h.batch===f.batch&&cur===h.current
  function leave(){
   if(s.manual16!==editor)return
   s.manual16=null
   if(root.open)root.close()
   const pic=root.querySelector('img')
   if(pic)pic.removeAttribute('src')
   root.remove()
   editor.resume()
  }
  editor.cancel=leave
  root.className='manual16'
  root.setAttribute('aria-label','手动补标')
  root.innerHTML=`<div class="manualBar16"><b>手动补标</b><time>${clock(f.t)}</time><button type="button" class="back16">取消</button></div>
   <div class="manualScene16"><div class="paper16"><img draggable="false" alt="已定格" src="${esc(f.src)}"><span hidden></span></div></div>
   <div class="types16">${options.map((q,i)=>'<button type="button" aria-pressed="false" data-type16="'+i+'">'+q[2]+'</button>').join('')}</div>
   <div class="manualBar16"><span role="status">拖框或点选目标</span><button type="button" class="primary commit16" disabled>留图建单</button></div>`
  const get=sel=>root.querySelector(sel),holder=get('.paper16'),box=get('.paper16 span'),submit=get('.commit16'),info=get('[role=status]')
  let start=null,r=null,idx=-1,saving=false
  const message=()=>{
   info.textContent=!r?'拖框或点选目标':idx<0?'请选择类别':'人工补标 · '+options[idx][2]
   submit.disabled=!(r&&idx>=0)||saving
  }
  const position=e=>{
   const b=holder.getBoundingClientRect()
   return [clamp((e.clientX-b.left)/b.width),clamp((e.clientY-b.top)/b.height)]
  }
  function show(q){
   r=Labels15.good(q)?q:null
   box.hidden=!r
   if(r){
    const [l,t,w,h]=r
    Object.assign(box.style,{left:100*l+'%',top:100*t+'%',width:100*(w-l)+'%',height:100*(h-t)+'%'})
   }
   message()
  }
  function move(e,up){
   if(saving||!start||e.pointerId!==start.id)return
   const [x,y]=position(e),[a,b]=start.at
   const tiny=Math.abs(x-a)<.026||Math.abs(y-b)<.026
   if(!tiny)show([Math.min(x,a),Math.min(y,b),Math.max(x,a),Math.max(y,b)])
   if(up){
    if(tiny){
     const hit=f.boxes.filter(o=>x>=o.l&&x<=o.r&&y>=o.t&&y<=o.b)
       .sort((a,b)=>(a.r-a.l)*(a.b-a.t)-(b.r-b.l)*(b.b-b.t))[0]
     const dx=Math.min(.22,.13*f.h/f.w)
     show(hit?rect(hit):[clamp(x-dx),clamp(y-.13),clamp(x+dx),clamp(y+.13)])
    }
    start=null
   }
  }
  holder.onpointerdown=e=>{
   if(saving||start||!e.isPrimary||e.button!==0)return
   e.preventDefault();start={at:position(e),id:e.pointerId}
   try{holder.setPointerCapture(e.pointerId)}catch{}
   show(null)
  }
  holder.onpointermove=e=>move(e,false)
  holder.onpointerup=e=>move(e,true)
  holder.onpointercancel=()=>{start=null;show(null)}
  holder.oncontextmenu=e=>e.preventDefault()
  for(const a of root.querySelectorAll('[data-type16]'))a.onclick=()=>{
   if(saving)return
   idx=+a.dataset.type16
   for(const b of root.querySelectorAll('[data-type16]'))b.setAttribute('aria-pressed',String(b===a))
   message()
  }
  get('.back16').onclick=()=>{if(!saving)leave()}
  root.oncancel=e=>{e.preventDefault();if(!saving)leave()}
  root.onclose=()=>leave()
  submit.onclick=async()=>{
   if(saving||start||idx<0||!r||!valid())return
   const [n,kind,name]=options[idx]
   if(!choices(s,cur).some(o=>o[1]===kind)){leave();return}
   const nearby=cur.marks.filter(x=>x.kind===kind&&Labels15.near(x.r,r)<.075)
    .sort((a,b)=>Labels15.near(a.r,r)-Labels15.near(b.r,r))[0]
   const key=nearby?.key||kind+'-'+(++h.pinSerial)
   const old=SignalLog.match(h,f,{n,key})
   if(old?.work15){leave();return s.order(old.id)}
   const pin={n,kind,key,r:[...r],detail:n===6?[...r]:null,label:'手标·'+name,
     text:'手动补标 · '+name,approx:false,triggered:false,seconds:0,seen:f.t}
   const input={...cur,marks:[...cur.marks,pin]}
   saving=true;submit.disabled=true
   try{
    const row=await SignalLog.claim(s,input,pin)
    if(!row||!valid())return
    if(nearby)cur.marks.splice(cur.marks.indexOf(nearby),1)
    cur.marks.push(pin)
    h.pinMemory=(h.pinMemory||[]).filter(x=>x.key!==key).concat(pin)
    leave();Work15.ack(s,row,pin)
   }catch(e){
    saving=false;message()
    info.textContent=e.message||'补标失败，请重试'
   }finally{if(!valid())leave()}
  }
  s.root.append(root)
  try{root.showModal()}catch{leave()}
 }
 function attach(s){
  const b=document.createElement('button')
  b.type='button';b.className='mark16';b.textContent='补标';b.disabled=true
  s.get('.barTools14').prepend(b)
  b.onclick=()=>open(s)
  s.editButton16=b
 }
 function update(s){
  const b=s.editButton16,h=s.hub,cur=h.current
  if(b)b.disabled=!cur||cur.f.id!==s.latest?.photoId||cur.f.batch!==h.batch||!choices(s,cur).length
 }
 return {attach,drawn,update}
})()
