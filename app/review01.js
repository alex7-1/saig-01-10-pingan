'use strict'
const Review01=(()=>{
 const limit=x=>Math.min(1,Math.max(0,x))
 const inside=b=>Logic.inside(b,deskRegion)
 const base=f=>f.automatic||f.boxes
 const original=f=>base(f).filter(inside).length
 const reviewed=b=>b.source==='manual'||b.source==='view'
 const mark=ViewMatch01.mark
 function report(f,zone=deskRegion){
  const inside=p=>Logic.inside(p,zone)
  const a=base(f).filter(inside),spots=[]
  function flag(p,reason,priority){
   if(!inside(p))return
   spots.push({x:p.x,y:p.y,reason,priority})
  }
  for(const [i,b] of a.entries()){
   const p=mark(b),h=b.b-b.t
   if(b.window16)flag(p,'车窗待核',5.3)
   if(b.distant16)flag(p,'远处已计',4.2)
   if(b.source==='head')flag(p,'只露头部',3)
   else if(b.l<=.003||b.r>=.997||b.t<=.003)flag(p,'边缘截断',2)
   else if(h<.08||b.score<.24)flag(p,'目标较小',1)
   for(let j=0;j<i;j++){
    const c=a[j],w=Math.min(c.r,b.r)-Math.max(c.l,b.l),v=Math.min(c.b,b.b)-Math.max(c.t,b.t)
    if(w<=0||v<=0)continue
    const overlap=w*v/Math.max(1e-7,Math.min((c.b-c.t)*(c.r-c.l),h*(b.r-b.l)))
    if(overlap<.28)continue
    const q=mark(c)
    flag({x:(p.x+q.x)*.5,y:(p.y+q.y)*.5},'人物重叠',4+overlap)
   }
  }
  for(const p of f.joint?.prompts16||[]){
   if(!a.some(b=>{const c=mark(b);return Math.hypot(c.x-p.x,c.y-p.y)<.019}))flag(p,p.review16?'计数待核':'远处待核',3.6)
  }
  const map=f.joint?.density?.map
  if(map){
   const [l,t,r,b]=zone,w=(r-l)/4,h=(b-t)/3
   const anchors=a.map(mark)
   for(let j=0;j<3;j++)for(let i=0;i<4;i++){
    const x=l+i*w,y=t+j*h
    const expected=CrowdMap.mass(map,[x,y,w,h])
    const found=anchors.filter(p=>p.x>=x-w*.1&&p.y>=y-h*.1&&p.x<x+w*1.1&&p.y<y+h*1.1).length
    if(expected>found*1.6+1.45)flag({x:x+w/2,y:y+h/2},'密度有差异',2.6)
   }
  }
  const out=[]
  for(const p of spots.sort((a,b)=>b.priority-a.priority)){
   if(out.every(q=>Math.hypot(q.x-p.x,q.y-p.y)>.155))out.push(p)
   if(out.length===4)break
  }
  return out
 }
 function location(p){return (p.y<.33?'上':p.y>.67?'下':'中')+(p.x<.33?'左':p.x>.67?'右':'中')}
 function place(p){
  return ({上左:'左上方',上中:'上方',上右:'右上方',中左:'左侧',中中:'中间',中右:'右侧',下左:'左下方',下中:'下方',下右:'右下方'})[location(p)]
 }
 function hint(p){
  if(!p)return '保持同一范围，稍微侧移，尽快再拍一张。'
  if(p.reason==='远处已计')return place(p)+'的远处目标已计入，请放大核对有无重叠。'
  if(p.reason==='计数待核')return place(p)+'有疑似重合的目标未计入，请放大核对。'
  if(p.reason==='车窗待核')return place(p)+'与车窗重叠。请放大核对行人、车内乘客或车身图案。'
  if(p.reason==='远处待核')return place(p)+'有小目标未计入，请放大核对。'
  return place(p)+'可能有遮挡。'+(p.reason==='目标较小'?'请对准远处人群，保持清晰。':p.reason==='边缘截断'?'请把画面边缘的人拍全。':'请稍微侧移或抬高手机，让前后排错开。')
 }
 function panel(f){
  const spots=report(f),q=spots[0],points=activePeople(f),auto=original(f)
  const names=q?place(q)+' · '+q.reason:f.joint?.uncertain?'画面需复核':'查看标记'
  const extra=points.filter(b=>b.source==='view').length,manual=points.filter(b=>b.source==='manual').length,del=auto+extra+manual-points.length
  const danger=!auto&&f.joint?.density&&CrowdMap.inZone(f.joint.density.map,deskRegion)>=2
  const obscured=spots.some(p=>p.reason==='人物重叠'||p.reason==='只露头部')
  return `<div class="check01">
    ${f.advice13?`<div class="edits01">${f.advice13}</div>`:''}
    ${danger?'<strong class="unclear01">未定位到人，密度有信号，请补拍核对</strong>':''}
    <div class="inspectLine ${q?'':'clear01'}"><span>${obscured?'疑似遮挡':'拍摄核查'}</span><button type="button" data-act="fix01:spot">${names}　›</button></div>
    ${f.automatic?`<div class="edits01">原始 ${auto}　补入 +${extra}　手动 +${manual}　移除 −${del}</div>`:''}
    <div class="duo01 lens13">${btn('自动放大','lens13:auto')+btn('手动放大','lens13:manual')}</div>
    <div class="duo01">${btn(ic('camera',17)+' 智能补拍','more01','primary')}${btn('点图修正','fix01:full')}</div></div>`
 }
 function save(f,boxes,note,view){
  if(f!==deskCurrent())throw Error('已换图，请重新核对')
  if(!f.automatic)f.automatic=f.boxes.slice()
  f.boxes=boxes.slice()
  if(view)f.views=[...(f.views||[]),view]
  if(!f.views?.length&&f.automatic.length===boxes.length&&boxes.every((b,i)=>b===f.automatic[i]))delete f.automatic
  deskStatus=note;deskError='';deskCrop=false;deskMode='boxes'
  pop.close();showCounter();$('#resultState')?.scrollIntoView({block:'nearest'})
 }
 function dot(p,source){
  const x=limit(p.x),y=limit(p.y)
  return {x,y,l:limit(x-.015),r:limit(x+.015),t:limit(y-.03),b:y,score:1,cls:0,source}
 }
 function draw(canvas,im,zoom=1,focus={x:.5,y:.5}){
  const size=1300/Math.max(im.width,im.height)
  const w=canvas.width=Math.max(1,Math.round(im.width*size)),h=canvas.height=Math.max(1,Math.round(im.height*size))
  const l=Math.max(0,Math.min(1-1/zoom,focus.x-.5/zoom)),t=Math.max(0,Math.min(1-1/zoom,focus.y-.5/zoom))
  const ctx=canvas.getContext('2d'),scale=Math.max(1.5,Math.min(w,h)/310)
  ctx.drawImage(im,l*im.width,t*im.height,im.width/zoom,im.height/zoom,0,0,w,h)
  const pos=p=>[(p.x-l)*zoom*w,(p.y-t)*zoom*h]
  function pin(p,color,text='',outline=false){
   const [x,y]=pos(p)
   ctx.beginPath();ctx.arc(x,y,scale*(text?8:5),0,Math.PI*2)
   ctx.lineWidth=scale*2;ctx.strokeStyle=outline?color:'white';ctx.stroke()
   if(!outline){ctx.fillStyle=color;ctx.fill()}
   if(text){ctx.font='bold '+(scale*9)+'px Arial';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle='white';ctx.fillText(text,x,y)}
  }
  function tap(e){
   const r=canvas.getBoundingClientRect()
   return {x:l+(e.clientX-r.left)/r.width/zoom,y:t+(e.clientY-r.top)/r.height/zoom}
  }
  function near(p,list,fn){
   const r=canvas.getBoundingClientRect()
   let found=null,d=23
   for(const q of list){
    const a=fn(q),v=Math.hypot((p.x-a.x)*zoom*r.width,(p.y-a.y)*zoom*r.height)
    if(v<d){d=v;found=q}
   }
   return found
  }
  function rect(b,col){
   const [x,y]=pos({x:b.l,y:b.t})
   ctx.strokeStyle=col;ctx.lineWidth=scale*.75;ctx.strokeRect(x,y,(b.r-b.l)*w*zoom,(b.b-b.t)*h*zoom)
  }
  return {pin,tap,near,rect}
 }
 function tool(title,key,cls=''){return `<button type="button" data-check="${key}" class="${cls}">${title}</button>`}
 function listen(cb){
  for(const b of pop.querySelectorAll('[data-check]'))b.onclick=()=>{try{cb(b.dataset.check)}catch(e){error(e)}}
 }
 async function fix(start){
  const f=deskCurrent(),spots=report(f),im=await decode(f.src)
  if(f!==deskCurrent())return
  let boxes=f.boxes.slice(),history=[],mode='add',zoom=1,focus={x:.5,y:.5},idx=-1
  if(start==='spot'&&spots.length){idx=0;focus=spots[0];zoom=2;mode='remove'}
  dialog('点图修正',`<div class="fix01">
   <div class="editCount"><span>模型 ${original(f)} 人</span><b id="fixTotal"></b></div>
   <div class="duo01">${tool('补漏','add')}${tool('去重','remove')}</div>
   <p id="editTip" role="status"></p><canvas id="editPhoto" aria-label="点图补漏或删除"></canvas>
   <div class="line01">${tool('放大','zoom')}${tool('全图','all')}${spots.length?tool('查遮挡','spot'):''}${tool('撤销','undo')}${tool('还原','restore')}</div>
   <div id="spotInfo"></div><div class="duo01">${btn('取消','close')}${tool('保存修正','done','primary')}</div></div>`,'revise01')
  const cv=$('#editPhoto'),tip=$('#editTip')
  function show(msg=''){
   const a=boxes.filter(inside)
   $('#fixTotal').textContent='当前 '+a.length+' 人'
   $('#spotInfo').textContent=idx>=0?'复核 '+(idx+1)+' / '+spots.length+'　'+place(focus)+' · '+focus.reason:'蓝色为识别点，紫色为修正点'
   for(const k of ['add','remove','zoom'])pop.querySelector('[data-check="'+k+'"]').classList.toggle('primary',mode===k)
   pop.querySelector('[data-check="undo"]').disabled=!history.length
   tip.textContent=msg||(mode==='zoom'?'点想放大的位置':mode==='remove'?'点要删除的标记，可撤销':'点漏掉的人脚下，只露头时点头部')
   const v=draw(cv,im,zoom,focus)
   if(chosenArea())v.rect({l:deskRegion[0],t:deskRegion[1],r:deskRegion[2],b:deskRegion[3]},'#ffdf5c')
   for(const b of a){
    const col=reviewed(b)?'#7138ba':'#0067aa'
    if(!reviewed(b))v.rect(b,'#77e3ff')
    v.pin(reviewed(b)?b:mark(b),col)
   }
   if(idx>=0)v.pin(focus,'#ffae2b','',true)
   cv.onclick=e=>{
    const p=v.tap(e)
    if(mode==='zoom'){focus=p;zoom=zoom===1?2:3;idx=-1;mode='add';return show()}
    if(mode==='remove'){
     const b=v.near(p,a,q=>reviewed(q)?q:mark(q))
     if(!b)return show('请点蓝色或紫色标记')
     history.push(boxes);boxes=boxes.filter(k=>k!==b)
    }else{
     if(!inside(p))return show('请点选区内的位置')
     if(boxes.length>=600)return show('标记过多，请分区复核')
     if(a.some(b=>Math.min(Math.hypot(b.x-p.x,b.y-p.y),Math.hypot(mark(b).x-p.x,mark(b).y-p.y))<.01/zoom))return show('这里已有标记，请放大核对')
     history.push(boxes);boxes=boxes.concat(dot(p,'manual'))
    }
    show()
   }
  }
  listen(k=>{
   if(k==='done')return save(f,boxes,'已保存修正，原始计数保留。')
   if(k==='restore'){history.push(boxes);boxes=base(f).slice()}
   else if(k==='undo'){if(history.length)boxes=history.pop()}
   else if(k==='all'){zoom=1;idx=-1;mode='add'}
   else if(k==='spot'){idx=(idx+1)%spots.length;focus=spots[idx];zoom=2;mode='remove'}
   else mode=k
   show()
  })
  show()
 }
 function more(){
  const f=deskCurrent(),q=report(f)[0]
  dialog('智能补拍',`<div class="scopeBar">${f.advice13||''}${hint(q)}</div>
  <canvas class="guide01" id="guide01"></canvas>
  <small>拍同一批人，保留大半相同背景。只补原图范围内的人，不计入下一时刻。${countOnline()?'缩小图发至本站识别。':'仅在本机识别。'}</small>
  <div class="duo01">${btn('换角度拍','capture01:camera','primary')}${btn('选补拍图','capture01:album')}</div>`,'revise01')
  const cv=$('#guide01')
  decode(f.src).then(im=>{
   if(!cv.isConnected)return
   const v=draw(cv,im)
   report(f).forEach((p,i)=>{v.rect({l:limit(p.x-.085),r:limit(p.x+.085),t:limit(p.y-.08),b:limit(p.y+.08)},'#ffcb38');v.pin(p,'#ba5300',i+1)})
  }).catch(error)
 }
 return {panel,fix,more,hint,original,base,reviewed,report,draw,save,dot,tool,listen}
})()
