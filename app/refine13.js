'use strict'
const Refine13=(()=>{
 const mark=ViewMatch01.mark
 async function open(mode){
  const f=deskCurrent(),ticket=deskTicket
  if(!f||deskBusy||!f.src)return
  const im=await decode(f.src)
  if(deskCurrent()!==f||ticket!==deskTicket)return
  let center=Lens13.focus(f),zoom=3,result,selected=new Set(),full=true,running=false,request=0
  dialog('放大识别','<div id="refine13" class="fix01"></div>','revise01')
  const root=$('#refine13')
  const current=()=>pop.open&&root.isConnected&&deskCurrent()===f&&ticket===deskTicket
  function render(note){
   if(!current())return
   const icon=Review01.tool
   root.innerHTML=`<div class="editCount"><b>${full?'原图选点':zoom+' 倍局部'}</b><span>${f.kind==='局部取景'?'已定格':'全图'} ${f.boxes.length} 人</span></div>
    <div class="line01">${[2,3,4].map(k=>icon(k+' 倍','z'+k,k===zoom?'primary':'')).join('')}${icon('自动选点','auto')}${icon(full?'看局部':'看全图','view')}</div>
    <canvas id="area13" aria-label="点图选择放大位置"></canvas>
    <div class="sub01" role="status">${note||(!result?'点图选位置，再点识别局部。':full?'蓝点是已有标记，紫点是所选新增。':'蓝点已重合，点橙点选择待补位置。')}</div>
    ${result?`<div class="sub01">局部检出 ${result.detected} · 去重 ${result.duplicates} · 边界或区外 ${result.outside} · ${result.ms} 毫秒</div>
    <div class="candidates01">${result.fresh.map((x,i)=>icon((selected.has(x)?'✓ ':'')+(i+1)+' 待核','pick'+i,selected.has(x)?'picked01':'')).join('')}</div>`:''}
    <div class="duo01">${icon(result?'重新识别':'识别局部','scan','primary')}${result?.fresh.length?icon((full?'确认补入':'核对新增')+' '+selected.size,'apply'):icon('完成','end')}</div>`
   const cv=$('#area13'),v=Review01.draw(cv,im,full?1:zoom,center),r=Lens13.region(center,zoom)
   if(full){
    v.rect({l:r.x,t:r.y,r:r.x+r.side,b:r.y+r.side},'#ffd441')
    f.boxes.forEach(x=>v.pin(mark(x),'#0564ad'))
    v.pin(center,'#ffb229','+',true)
   }else if(result)result.matched.forEach(x=>v.pin(mark(x),'#0564ad'))
   if(result)result.fresh.forEach((b,i)=>v.pin(mark(b),selected.has(b)?'#7733bc':'#b9540a',i+1))
   function choose(x){if(selected.has(x))selected.delete(x);else selected.add(x);full=false;render()}
   const apply=root.querySelector('[data-check=apply]')
   if(apply&&!selected.size)apply.disabled=true
   if(running)root.querySelectorAll('button').forEach(b=>b.disabled=true)
   cv.onclick=e=>{
    if(running)return
    const p=v.tap(e)
    if(result&&!full){const row=v.near(p,result.fresh,mark);if(row)return choose(row)}
    center=p;result=null;selected.clear();full=false;render('已移到所选位置，点击识别局部。')
   }
   Review01.listen(k=>{
    if(running)return
    if(k==='end')return pop.close()
    if(k==='view'){full=!full;return render()}
    if(k==='auto'){center=Lens13.focus(f);return scan()}
    if(k==='scan')return scan()
    if(k.startsWith('pick'))return choose(result.fresh[+k.slice(4)])
    if(k.startsWith('z')){zoom=+k.slice(1);full=false;selected.clear();result=null;return render()}
    if(k==='apply'&&selected.size){
     if(!full){full=true;return render('核对原图上的紫点后确认，蓝点已去重。')}
     const additions=[]
     for(const b of selected){
      if(f.boxes.concat(additions).some(x=>Lens13.duplicate(x,b,true)))continue
      additions.push({...b,source:'view',magnified:true})
     }
     if(f.boxes.length+additions.length>600)throw Error('标记过多，请缩小范围')
     return Review01.save(f,[...f.boxes,...additions],'放大核对补入 '+additions.length+' 人，原始计数已保留。',{n:result.detected,duplicates:result.duplicates,accepted:additions.length,ms:result.ms,zoom})
    }
   })
  }
  async function scan(){
   if(running||!current())return
   const epoch=++request
   running=true;full=false;result=null;selected.clear();render('正在重新识别这一块…')
   deskCancel=false
   try{
    if(!countOnline())await prepareCount()
    if(!current()||epoch!==request)return
    result=await Lens13.inspect(im,f.boxes,center,zoom,deskRegion)
    if(current()&&epoch===request){running=false;render(result.fresh.length?'新增候选 '+result.fresh.length+' 个，点橙点核对。':'未发现新位置。可移到别处，或换角度补拍。')}
   }catch(e){running=false;if(current())render(e.message||'识别失败，请重试')}
  }
  pop.addEventListener('close',()=>{request++;if(running&&countOnline())CounterHost.cancel();im.src=''},{once:true})
  render()
  if(mode==='auto')await scan()
 }
 return {open}
})()
handlers.lens13=Refine13.open
