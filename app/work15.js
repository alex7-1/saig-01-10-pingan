'use strict'
// A tap uses the snapshot attached to the visible label. The camera may
// already be computing a newer still when the operator lifts their finger.
const Work15=(()=>{
 const clip=(v,max)=>Math.min(Math.max(0,v),Math.max(0,max))
 const tint=m=>m.triggered?'#ffbd50':'#a2e8ff'
 function outline(ctx,r,width,height,scale,colour,dashed=false){
  if(!Labels15.good(r))return
  const x=r[0]*width,y=r[1]*height,w=(r[2]-r[0])*width,h=(r[3]-r[1])*height
  ctx.save()
  if(dashed)ctx.setLineDash([6*scale,4*scale])
  ctx.lineWidth=4*scale;ctx.strokeStyle='#041633bd';ctx.strokeRect(x,y,w,h)
  ctx.strokeStyle=colour;ctx.lineWidth=2.3*scale;ctx.strokeRect(x,y,w,h)
  ctx.restore()
 }
 function source(e){
  const m=e.work15||e.pin15,f=m&&byId(m.fid||e.fid)
  return f&&!f.metaOnly&&f.batch===e.pin15?.batch&&Casebook.of(f)===Casebook.lane(e)&&Labels15.good(m.r)?{f,m}:null
 }
 function live(s,stop){
  const {get,hub:h}=s
  const layer=document.createElement('div')
  layer.className='pinLayer15';layer.hidden=true
  get('.frame13').append(layer)
  const ack=document.createElement('button')
  ack.type='button';ack.className='workAck15';ack.hidden=true;ack.setAttribute('aria-live','polite')
  get('.stage13').append(ack)
  s.pinLayer=layer
  Manual16.attach(s)
  s.order=async id=>{
   const e=Casebook.lookup(id)
   if(!e||!e.work15||s.cancelled||h.db!==D)return
   h.transition=true
   stop(s);await h.saving?.catch(()=>{})
   if(!signedIn||h.db!==D)return
   Casebook.showRecord(e);navigate(10);handlers.choose(e.id)
   getCase()
  }
  const getCase=()=>document.getElementById('case')?.scrollIntoView({block:'nearest'})
  ack.onclick=()=>s.order(h.lastWork)
 }
 // Hold the exact analysed picture from pointer-down through click. A
 // camera transition during a slow tap must not move or replace a target.
 function release(s,cancel=false){
  const hold=s.pressing15
  if(!hold)return
  s.pressing15=null
  clearTimeout(hold.timer)
  if(cancel){hold.button.skip15=true;hold.button.held=null}
  hold.img.removeAttribute('src');hold.img.remove()
  hold.resume()
 }
 function press(s,b,e){
  b.skip15=false
  if(!b.payload||s.pic||s.cancelled||s.paused15||!e.isPrimary||e.button!==0||s.pressing15)return
  const {cur}=b.payload
  if(!cur?.f?.src||cur.f.batch!==s.hub.batch)return
  const img=document.createElement('img')
  img.className='heldFrame15';img.alt='已定格';img.draggable=false
  img.src=cur.f.src
  s.get('.marks14').before(img)
  b.held=b.payload
  const hold=s.pressing15={img,button:b,id:e.pointerId,x:e.clientX,y:e.clientY}
  hold.wait=new Promise(resolve=>{hold.resume=resolve})
  hold.timer=setTimeout(()=>release(s,true),3600)
  try{b.setPointerCapture(e.pointerId)}catch{}
 }
 function clear(s){
  if(!s.pinLayer)return
  release(s,true)
  s.pinLayer.hidden=true
  for(const node of s.pinLayer.children){node.held=null;node.payload=null}
  s.pinLayer.replaceChildren()
 }
 function ack(s,row,m){
   const h=s.hub
   const ref=source(row)
   h.lastWork=row.id
   const ack=s.get('.workAck15')
   const kept=locker?'本机已存':'本次暂存'
   ack.innerHTML=`<img src="${esc(getPic(ref.f))}" alt=""><span><b>工单 ${Casebook.number(row)}</b><small>${kept} · 去处理</small></span>${ic('arrow',15)}`
   ack.hidden=false
   h.note='已建单 · '+m.label+' · '+clock(ref.f.t)
   h.noteUntil=performance.now()+2800
   Hub.update(s)
   for(const node of s.pinLayer.children)if(node.payload?.m.key===m.key)caption(node,m,true)
 }
 async function tap(s,event,b){
  event.preventDefault();event.stopPropagation()
  const h=s.hub,data=b.held||b.payload
  b.held=null
  if(!data||s.cancelled||s.paused15||!s.showMarks||s.pinLayer.hidden||D!==h.db)return
  if(b.getAttribute('aria-busy')==='true')return
  const {cur,m}=data
  if(!liveUnit(m.n)||cur.f.batch!==h.batch)return
  const existing=SignalLog.match(h,cur.f,m)
  if(existing?.work15)return s.order(existing.id)
  h.picking15=(h.picking15||0)+1
  b.setAttribute('aria-busy','true')
  try{
   const row=await SignalLog.claim(s,cur,m)
   if(!row||s.cancelled||h.db!==D)return
   ack(s,row,m)
  }catch(err){
   if(s.cancelled)return
   h.note=err.message||'建单失败，请重试';h.noteUntil=performance.now()+4800
   Hub.update(s)
  }finally{h.picking15--;b.removeAttribute('aria-busy')}
 }
 function caption(b,m,done){
  const key=m.label+Number(done)+Number(m.triggered)
  if(b.dataset.kind===key)return
  b.dataset.kind=key
  b.classList.toggle('saved15',!!done)
  b.classList.toggle('signal15',!!m.triggered)
  b.textContent=(done?'✓ ':'＋')+m.label
  b.setAttribute('aria-label',m.label+(done?'，查看工单':'，留图建单'))
 }
 // A still is immutable. It can be a retained live sample or an image
 // just analysed on the device. Never apply this to a recorded example.
 function sameOrder(f,m){
  const pool=Casebook.events().filter(e=>e.n===m.n&&e.cam===f.cam)
  const exact=pool.find(e=>(e.fid===f.id||e.work15?.fid===f.id)&&
   (e.pin15?.key===m.key||e.work15?.key===m.key))
  if(exact)return exact
  const located=pool.filter(e=>e.fid===f.id&&!e.pin15&&!e.work15)
  if(located.length===1&&m.triggered&&m.n!==2)return located[0]
  if(f.live)return SignalLog.match(null,f,m)
 }
 function openOrder(e){
  Casebook.showRecord(e);navigate(10);handlers.choose(e.id)
  document.getElementById('case')?.scrollIntoView({block:'nearest'})
 }
 let writing=false
 async function fromPicture(s,m,button){
  const {f,a,marks}=s.hub.current
  const valid=()=>s.hub.db===D&&signedIn&&s.pic===document.querySelector('#pic')&&focusId===f.id&&
   liveUnit(m.n)&&byId(f.id)===f&&marks.includes(m)&&Casebook.scope==='field'&&!drawMode&&
   s.rules===JSON.stringify(SignalLog.recorded(f))&&s.pinLayer.isConnected&&s.hub.focus===tab
  if(writing||!valid())return
  const row=sameOrder(f,m)
  if(row&&(row.work15||row.ticket||row.shared||row.state!==0))return openOrder(row)
  writing=true
  button.setAttribute('aria-busy','true')
  const before=row&&{...row},next=D.next,db=D
  let e=row
  try{
   const frames=sequence(f),i=frames.indexOf(f)
   const refs=m.n===4?frames.slice(Math.max(0,i-5),i+6):[2,3,5,8].includes(m.n)?frames.slice(Math.max(0,i-17),i+1):[f]
   const pin={...Labels15.summary(m),batch:f.batch}
   if(!e)e=record(m.n,f,'人工点选 · '+m.text,refs.map(x=>x.id),'tap-'+f.id+'-'+m.key,{manual:true,live:!!f.live,pin15:pin})
   if(!e)throw Error('工单已更新')
   e.pin15??=pin
   e.work15={...Labels15.summary(m),fid:f.id,at:Date.now(),seat:activeName}
   if(m.n!==4&&!e.refs.includes(f.id))e.refs=[...e.refs,f.id]
   try{await persist()}
   catch(err){
    if(before){
     for(const k of Object.keys(e))if(!Object.hasOwn(before,k))delete e[k]
     Object.assign(e,before)
    }else{
     const index=db.events.indexOf(e)
     if(index>=0)db.events.splice(index,1)
     if(db.next===next+1)db.next=next
    }
    throw err
   }
   if(valid())openOrder(e)
  }catch(err){if(valid())error(err)}
  finally{writing=false;button.removeAttribute('aria-busy')}
 }
 function still(pic,f,a,p){
  if(!f.via||!f.src||f.metaOnly||f.measure||f.libraryOnly||Casebook.of(f)!=='field'||[7,9].includes(tab))return
  const marks=Labels15.replay(f,a,p)
  for(const e of Casebook.events()){
   const m=e.work15
   if(m?.fid!==f.id||!Manual16.drawn(m)||!liveUnit(e.n)||!source(e)||e.n===8&&(!p.mask||!a.active))continue
   const i=marks.findIndex(x=>x.key===m.key)
   if(i>=0)marks.splice(i,1)
   marks.push(m)
  }
  if(!marks.length)return
  const holder=pic.parentElement,layer=document.createElement('div'),sheet=document.createElement('canvas')
  layer.className='pinLayer15 still15'
  sheet.className='lineSheet15'
  sheet.setAttribute('aria-hidden','true')
  holder.append(sheet,layer)
  const s={pic,pinLayer:layer,hub:{db:D,current:{f,a,marks},focus:tab},rules:JSON.stringify(p),
   showMarks:true,latest:{photoId:f.id},get:x=>x==='.preview13'?holder.querySelector('.labelAI'):null}
  const draw=()=>{
   if(!pic.isConnected||!layer.isConnected){watch.disconnect();return}
   const bounds=pic.getBoundingClientRect(),base=holder.getBoundingClientRect()
   if(!bounds.width||!bounds.height)return
   for(const node of [sheet,layer])Object.assign(node.style,{left:(bounds.left-base.left)+'px',top:(bounds.top-base.top)+'px',width:bounds.width+'px',height:bounds.height+'px'})
   const d=Math.min(3,window.devicePixelRatio||1)
   sheet.width=Math.round(bounds.width*d);sheet.height=Math.round(bounds.height*d)
   annotate(s,sheet.getContext('2d'),sheet.width,sheet.height,d)
  }
  const watch=new ResizeObserver(draw)
  watch.observe(pic);watch.observe(holder);draw()
 }
 function annotate(s,ctx,w,h,d,move){
  const root=s.pinLayer,cur=s.hub.current
  if(!root)return
  if(!cur?.marks?.length||cur.f.id!==s.latest?.photoId||!s.showMarks){clear(s);return}
  root.hidden=false
  const seen=new Set(),areas=[],width=w/d,height=h/d
  const frame=root.getBoundingClientRect()
  for(const overlay of ['.workAck15','.badge13','.preview13']){
   const x=s.get(overlay)
   if(!x||x.hidden)continue
   const rect=x.getBoundingClientRect()
   areas.push([rect.left-frame.left,rect.top-frame.top,rect.right-frame.left,rect.bottom-frame.top])
  }
  // Keep the clue readable. Avoid covering the mask, a held object or
  // a prone figure even when a label needs a leader line.
  for(const m of cur.marks){
   const [l,t,r,b]=m.r
   if(m.kind==='cover'||m.kind==='blade'||m.kind==='parcel')
    areas.push([l*width,t*height,r*width,(t+(b-t)*.27)*height])
   if(m.kind==='down'&&!m.approx)areas.push([l*width,t*height,r*width,b*height])
   if(m.detail&&!m.approx)areas.push(m.detail.map((v,i)=>v*(i%2?height:width)))
  }
  const nodes=Array.from(root.children)
  const ordered=[...cur.marks].sort((a,b)=>Number(b.triggered)-Number(a.triggered)||Number(b.n===s.hub.focus)-Number(a.n===s.hub.focus))
  for(const item of ordered){
   const r=move&&!item.approx&&[2,3,6,8].includes(item.n)?move(item.r):item.r
   const done=!!(s.pic?sameOrder(cur.f,item):SignalLog.match(s.hub,cur.f,item))?.work15
   const color=done?'#67f7ca':tint(item)
   outline(ctx,r,w,h,d,color,item.approx)
   if(item.detail)outline(ctx,item.detail,w,h,d,'#fff278',item.approx)
   let b=nodes.find(x=>x.key15===item.key)
   if(!b){
    b=document.createElement('button')
    b.type='button';b.className='tapPin15';b.key15=item.key
    b.dataset.signal=item.n;b.dataset.clue=item.kind
    b.onpointerdown=e=>{e.stopPropagation();press(s,b,e)}
    b.onpointermove=e=>{
     const h=s.pressing15
     if(h&&h.button===b&&h.id===e.pointerId&&Math.hypot(e.clientX-h.x,e.clientY-h.y)>27)release(s,true)
    }
    b.onpointerup=e=>{
     const h=s.pressing15
     if(!h||h.button!==b||h.id!==e.pointerId)return
     clearTimeout(h.timer);h.timer=setTimeout(()=>release(s,true),480)
    }
    b.onpointercancel=e=>{if(s.pressing15?.id===e.pointerId)release(s,true)}
    b.oncontextmenu=e=>e.preventDefault()
    b.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){b.skip15=false;b.held=b.payload}}
    b.onclick=e=>{
     e.preventDefault();e.stopPropagation()
     if(s.pic)return fromPicture(s,item,b)
     if(b.skip15||s.pressing15&&s.pressing15.button!==b)return
     release(s)
     return tap(s,e,b)
    }
    root.append(b)
   }
   b.payload={m:item,cur}
   caption(b,item,done);seen.add(b)
   const bw=b.offsetWidth,bh=b.offsetHeight
   const left=width*r[0],right=width*r[2],top=height*r[1],bottom=height*r[3]
   const x0=clip(left,width-bw),y0=clip(top-bh,height-bh)
   const options=[[x0,y0],[x0,top],[right-bw,top-bh],[right-bw,top],[x0,bottom],[right-bw,bottom],[x0,bottom-bh],[x0,top+(bottom-top)*.29],[left-bw,top],[right,top],[x0,bottom+1]]
   for(let j=0;j<height-bh;j+=bh+2)for(let k=0;k<width-bw;k+=bw+3)options.push([k,j])
   let pos,cost=Infinity
   for(const [a,b] of options){
    const x=clip(a,width-bw),y=clip(b,height-bh)
    const overlap=areas.reduce((v,[l,t,r,d])=>v+Math.max(0,Math.min(x+bw+1,r)-Math.max(x-1,l))*Math.max(0,Math.min(y+bh+1,d)-Math.max(y-1,t)),0)
    const score=overlap*50+Math.hypot(x-x0,y-y0)
    if(score<cost){pos=[x,y];cost=score}
   }
   const [x,y]=pos
   areas.push([x,y,x+bw,y+bh])
   b.style.left=Math.round(x)+'px';b.style.top=Math.round(y)+'px'
   if(Math.hypot(x-x0,y-y0)>30){
    ctx.save();ctx.strokeStyle=color;ctx.lineWidth=1.6*d
    ctx.beginPath();ctx.moveTo((x+bw*.5)*d,(y+bh*.5)*d)
    ctx.lineTo(Math.max(left,Math.min(right,x+bw*.5))*d,Math.max(top,Math.min(bottom,y+bh*.5))*d);ctx.stroke();ctx.restore()
   }
  }
  for(const b of nodes)if(!seen.has(b))b.remove()
 }
 const timeline=e=>e.work15?`<div><b>点选建单</b>　${esc(e.work15.label)}<small>${esc(e.work15.seat)}　${day(e.work15.at)}　${clock(e.work15.at)}</small></div>`:''
 function preview(e,f){
  const src=source(e)
  if(!src)return shot(f,'preview','zoom:'+f.id)
  const {m,f:pick}=src
  const [l,t,r,b]=m.r
  const pos='left:'+l*100+'%;top:'+t*100+'%;width:'+(r-l)*100+'%;height:'+(b-t)*100+'%'
  const img=getPic(pick),txt=m.label
  const tagTop=t<.115&&['cover','blade','parcel'].includes(m.kind)?(t+.28*(b-t))*100+'%':'calc('+t*100+'% - 24px)'
  const kind=e.work15?'点选工单':'自动提示'
  const max=Math.min(560,Math.round(345*pick.w/pick.h))
  return `<button type="button" class="picWork15" style="max-width:${max}px" data-act="seeWork15:${e.id}" aria-label="查看标注截图">
    <img alt="${esc(txt)}" src="${esc(img)}"><span class="lineWork15 ${m.approx?'suggested15':''}" style="${pos}"></span>
    <b style="left:clamp(0px,${l*100}%,100% - 102px);top:clamp(0px,${tagTop},100% - 24px)">${esc(txt)}</b>
    <span class="metaWork15">${kind}　${clock(pick.t)}　查看标注 ›</span></button>`
 }
 function excerpt(e){
  if(e.n!==6)return ''
  const {f,m}=source(e)
  const detail=evaluateFrame(f),score=m.confidence??detail.confidence,manual=Manual16.drawn(m)
  if(!m.detail)return '<small>参考分 '+score+'% · 局部待核</small>'
  const [l,t,r,b]=m.detail,w=r-l,h=b-t,aspect=w*f.w/(h*f.h)
  const style='width:'+100/w+'%;height:'+100/h+'%;left:'+(-l/w*100)+'%;top:'+(-t/h*100)+'%'
  return `<div class="detail15"><button type="button" aria-label="查看局部" data-act="detailWork15:${e.id}" style="width:${Math.min(160,115*aspect)}px;aspect-ratio:${aspect}"><img src="${esc(getPic(f))}" style="${style}" alt=""></button>
   <div><b>${manual?'手动补标':'参考分 '+score+'%'}</b><small>${manual?'补标区域':detail.knifeRect&&!m.approx?'物品框':'持物区域'} · 点击放大</small></div></div>`
 }
 function curve(e){
  if(e.n!==5)return ''
  const f=byId(e.follow15?.fid)||byId(e.fid)
  if(!f||f.metaOnly)return ''
  const group=f.readout?.group||analyze(f,sequence(f),false,e.rules).group
  const values=group.counts.filter(Number.isFinite)
  if(values.length<2)return '<small>只有一张图，暂无趋势</small>'
  const min=Math.min(...values),max=Math.max(...values),last=values.at(-1),cut=Math.max(1,Math.ceil(values.length/160))
  const points=[],step=266/(values.length-1)
  for(const [i,n] of values.entries())if(i===0||i===values.length-1||i%cut===0||i===group.low||i===group.first)
   points.push([(7+i*step).toFixed(2),(57-(n-min)*50/Math.max(1,max-min)).toFixed(2)])
  const description='起点 '+values[0]+' 人，峰值 '+max+' 人，当前 '+last+' 人'
  return `<div class="curveWork15"><div class="between"><b>人数变化</b><small>${values.length} 张 · 峰值 ${max} 人</small></div>
   <svg viewBox="0 0 280 64" role="img" aria-label="${description}"><polygon fill="#cfe9ff" points="7,64 ${points.join(' ')} 273,64"/>
    <polyline stroke="#096aba" stroke-width="2.4" points="${points.join(' ')}" fill="none" stroke-linejoin="round"/>
    ${[points[0],points.at(-1)].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.2" fill="#075a9c"/>`).join('')}</svg>
   <div class="between"><small>起点 ${values[0]} 人</small><small>当前 ${last} 人</small></div></div>`
 }
 function details(e){
  if(!source(e))return curve(e)
  const aid=e.work15?(locker?'本机已存':'本次暂存'):'自动留图'
  const saveTip=!locker&&e.work15&&canOpenLocal15()?`<div class="between archive15"><small>体验工单刷新即清空</small>${btn('本机保存','localCreate','tiny')}</div>`:''
  const follow=e.follow15?`<small>后续提示　${clock(e.follow15.at)}　${esc(e.follow15.text)}</small>`:''
  return `<div class="proofWork15"><div class="between"><b>${aid}</b><div class="actions">${btn('查看原图','zoom:'+(e.work15?.fid||e.fid),'tiny')+btn('保存标注','saveWork15:'+e.id,'tiny')}</div></div>${excerpt(e)}${curve(e)}${follow}${saveTip}</div>`
 }
 function known(id){
  const e=Casebook.lookup(id),data=e&&source(e)
  if(!data||e.id!==selected||Casebook.lane(e)!==Casebook.scope)throw Error('请回到原工单')
  return {...data,e}
 }
 async function draw(id){
  const {e,f,m}=known(id),im=await decode(getPic(f))
  const cv=document.createElement('canvas'),s=Math.min(1,1800/Math.max(im.width,im.height))
  const w=cv.width=Math.round(im.width*s),h=Math.round(im.height*s)
  const px=Math.max(11,Math.round(Math.min(w,h)*.039)),height=Math.round(px*3.35)
  cv.height=h+height
  const ctx=cv.getContext('2d')
  ctx.drawImage(im,0,0,w,h)
  outline(ctx,m.r,w,h,Math.max(1,px/13),'#ffbc42',m.approx)
  if(m.detail)outline(ctx,m.detail,w,h,Math.max(1,px/16),'#68ffff',m.approx)
  ctx.font='bold '+px+'px "Microsoft YaHei",sans-serif'
  const tw=Math.min(w,ctx.measureText(m.label).width+px*.84),th=px*1.52
  const x=clip(m.r[0]*w,w-tw)
  const y=clip(m.r[1]*h<th&&['cover','blade','parcel'].includes(m.kind)?(m.r[1]+.28*(m.r[3]-m.r[1]))*h:m.r[1]*h-th,h-th)
  ctx.fillStyle='#ffbc42';ctx.fillRect(x,y,tw,th)
  ctx.fillStyle='#13243c';ctx.fillText(m.label,x+px*.4,y+px*1.11,tw-px*.65)
  ctx.fillStyle='#06294f';ctx.fillRect(0,h,w,height)
  ctx.fillStyle='white'
  ctx.fillText((e.work15?'工单 ':'提示 ')+Casebook.number(e)+'　'+named(e.n)+' · 人工复核',px*.5,h+px*1.25,w-px)
  ctx.font=px*.88+'px "Microsoft YaHei",sans-serif';ctx.fillStyle='#d3eaff'
  ctx.fillText((e.pointName||cams[e.cam])+'　'+day(f.t)+' '+clock(f.t)+(m.approx?' · 范围待核':''),px*.5,h+px*2.7,w-px)
  known(id)
  return cv
 }
 async function see(id){
  const cv=await draw(id),{e}=known(id)
  dialog('标注截图',`<img class="fullWork15" src="${cv.toDataURL('image/jpeg',.95)}" alt="标注截图">
   <div class="actions">${btn('保存标注','saveWork15:'+e.id,'primary')+btn('查看原图','zoom:'+(e.work15?.fid||e.fid))+btn('回到复核','close')}</div>`,'zoom')
  cv.width=cv.height=1
 }
 async function save(id){
  const cv=await draw(id)
  try{
   const blob=await new Promise(r=>cv.toBlob(r,'image/png'))
   if(!blob)throw Error('图片保存失败')
   const {e,f}=known(id)
   download('现场标注-'+Casebook.number(e)+'-'+f.t+'.png',blob,'image/png')
  }finally{cv.width=cv.height=1}
 }
 async function detailWork15(id){
  const {e,f,m}=known(id)
  if(e.n!==6||!m.detail)throw Error('未定位物品')
  const im=await decode(getPic(f)),[l,t,r,b]=m.detail
  const cv=document.createElement('canvas'),x=l*im.width,y=t*im.height
  const w=(r-l)*im.width,h=(b-t)*im.height
  cv.width=Math.max(1,Math.round(w));cv.height=Math.max(1,Math.round(h))
  cv.getContext('2d').drawImage(im,x,y,w,h,0,0,cv.width,cv.height)
  known(id)
  dialog('放大局部',`<img class="fullWork15 wide15" src="${cv.toDataURL('image/jpeg',.97)}" alt="局部放大">
   <div class="actions">${btn('查看标注','seeWork15:'+e.id,'primary')+btn('回到复核','close')}</div>`,'zoom')
  cv.width=cv.height=1
 }
 function unsaved(){
  return signedIn&&!locker&&D.events.some(e=>e.work15&&Casebook.lane(e)==='field'&&source(e))
 }
 // Warn only for a user-selected, still-volatile work order. Never store
 // an image implicitly. Some mobile browsers cannot display unload alerts.
 window.addEventListener('beforeunload',event=>{
  if(unsaved()){event.preventDefault();event.returnValue=true}
 })
 const previousLeave=handlers.leave
 handlers.leave=()=>{
  if(!unsaved()||!canOpenLocal15())return previousLeave()
  dialog('工单未保存',`<p>退出会清空本次截图和工单。</p><div class="actions">
   ${btn('本机保存','localCreate','primary')+btn('留在本页','close')+btn('清空退出','exit','warn')}</div>`)
 }
 Object.assign(handlers,{seeWork15:see,saveWork15:save,detailWork15})
 return {live,clear,annotate,still,source,preview,timeline,details,release,ack,unsaved}
})()
