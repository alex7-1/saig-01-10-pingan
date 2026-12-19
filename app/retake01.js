'use strict'
const Retake01=(()=>{
 const {draw,tool,listen,save,dot}=Review01
 const mark=ViewMatch01.mark
 async function run(file){
  const f=deskCurrent(),ticket=deskTicket
  let other,primary,alignment
  await countingTask(async()=>{
   if(!countOnline())await prepareCount()
   const t0=performance.now(),cv=await photoPixels(file)
   try{
    canCount()
    // Prepare the primary view during the server round trip. Descriptors
    // exist only for this comparison, never in stored frames or exports.
    const prepare=async()=>{
     const im=await decode(f.src),src=cv.toDataURL('image/jpeg',.92)
     return {im,src,descriptors:src===f.src?null:ViewMatch01.corners(im,f.boxes)}
    }
    const [joint,view]=await Promise.all([countOnline()?CounterHost.run(cv):JoinPeople.scan(cv),prepare()])
    canCount()
    primary={im:view.im,src:f.src,boxes:f.boxes,descriptors:view.descriptors}
    other={im:cv,src:view.src,boxes:joint.boxes}
    alignment=ViewMatch01.auto(primary,other)
    other.ms=Math.round(performance.now()-t0)
   }catch(e){cv.width=cv.height=1;throw e}
  })
  if(!other?.ms||deskCancel||f!==deskCurrent()||ticket!==deskTicket)return
  compare(f,primary,other,alignment)
 }
 function compare(f,primary,other,alignment){
  let points,selected=new Set(),a=[],b=[],aligning=false,showBase=false,zoom=1,focus={x:.5,y:.5},zooming=false
  const cvMain=()=>$('#compare01')
  const compatible=()=>!aligning&&!!alignment
  function compute(){
   selected.clear()
   points=ViewMatch01.classify(primary.boxes,other.boxes,alignment,deskRegion)
   if(alignment?.same)points.forEach(p=>{if(p.kind!=='duplicate')p.kind='outside'})
  }
  compute()
  dialog('补拍核查','<div id="compareBody" class="fix01"></div>','revise01')
  const root=$('#compareBody')
  function render(note=''){
   const count=k=>points.filter(p=>p.kind===k).length
   const left=count('new')+count('near'),dups=count('duplicate')
   const extra=aligning?a.length>b.length:!showBase
   const im=extra?other.im:primary.im
   const status=aligning?'请点'+(extra?'补拍图':'原图')+'的第 '+(b.length+1)+' 个固定参照点':!alignment?'背景对不上，暂不合并':alignment.same?'与原图相同，无需补计':alignment.manual?'按三组参照点对齐':alignment.magnified?'已按不同倍率对齐':'已按背景对齐'
   const instructions=aligning?'两图依次点同一位置。选分散、不在一条线上的三处地面标记。':
    !alignment?'请手动对齐，或退回重拍。':zooming?'点想放大的位置':
     showBase?'紫点是已选补拍位置。请核对是否与原图重复。':
     left?'点橙点选入，紫色已选。蓝点为推测重合，灰点在范围外。':'蓝点为推测重合，灰点在范围外。若漏计，可返回点图修正。'
   const match=alignment&&!aligning
   const whole=countNow(f)
   root.innerHTML=`<div class="editCount"><span>${status}</span><b>${extra?'补拍图':'原图'}</b></div>
    <div class="sub01">${match?'检出 '+points.length+'　重合 '+dups+'　待核 '+left+'　范围外 '+count('outside'):'补拍检出 '+points.length+' 人'}　·　${other.ms} 毫秒</div>
    <canvas id="compare01" aria-label="两张照片的位置对照"></canvas>
    <div class="sub01" role="status">${note||instructions}</div>
    <div class="line01">${aligning?tool('重选','align')+tool('取消对齐','stop'):tool(showBase?'看补拍':'看原图','toggle')+tool(zoom>1?'全图':'放大','zoom')+tool('手动对齐','align')}</div>
    ${!aligning&&match&&left?`<div class="candidates01">${points.filter(p=>['near','new'].includes(p.kind)).map(p=>tool((selected.has(p)?'✓ ':'')+(p.i+1)+(p.kind==='near'?' 邻近':' 待核'),'select'+p.i,selected.has(p)?'picked01':'')).join('')}</div>`:''}
    ${!aligning?`<div class="total01"><span>原图 ${whole} 人　新增 ${selected.size} 人</span><b>合计 ${whole+selected.size} 人</b></div>
    <div class="duo01">${btn('不合并','close')}${match&&left?tool(showBase?'确认补入':'核对位置','commit','primary'):btn('点图修正','fix01:full','primary')}</div>`:''}`
   const cv=cvMain(),v=draw(cv,im,zoom,focus)
   if(aligning)(extra?b:a).forEach((p,i)=>v.pin(p,'#084eae',i+1))
   else if(extra){
    for(const p of points)v.pin(mark(p.b),selected.has(p)?'#7138ba':({duplicate:'#0560b0',near:'#b04c00',new:'#b04c00',outside:'#667381',unknown:'#647388'})[p.kind],p.i+1)
   }else{
    primary.boxes.forEach((b,i)=>v.pin(mark(b),'#0867b8',i+1))
    for(const x of selected)v.pin(x.point,'#7138ba',x.i+1)
   }
   const confirmBtn=pop.querySelector('[data-check="commit"]')
   if(confirmBtn)confirmBtn.disabled=!selected.size
   cv.onclick=e=>{
    const p=v.tap(e)
    if(aligning){
     if(extra)b.push(p);else a.push(p)
     if(b.length===3){
      const m=ViewMatch01.manual(a,b)
      if(!m){a=[];b=[];return render('参照点太近、共线或方向不符，请重选。')}
      alignment=m;aligning=false;showBase=false;compute()
     }
     return render()
    }
    if(zooming){zooming=false;focus=p;zoom=2.5;return render()}
    if(!extra||!alignment||alignment.same)return
    const match=v.near(p,points,q=>mark(q.b))
    if(!match)return render('请点有编号的标记')
    if(match.kind==='duplicate')return render('与原图第 '+(match.index+1)+' 个点可能重合，已排除。若判断有误，请回原图修正。')
    if(match.kind==='outside')return render('超出原图统计范围，已排除。')
    choose(match)
   }
   listen(k=>{
    if(k.startsWith('select'))return choose(points[+k.slice(6)])
    if(k==='toggle'){showBase=!showBase;zoom=1;zooming=false}
    if(k==='align'){a=[];b=[];aligning=true;zoom=1;zooming=false}
    if(k==='stop'){aligning=false;showBase=false}
    if(k==='zoom'){if(zoom>1)zoom=1;else zooming=!zooming}
    if(k==='commit'){
     if(!showBase){showBase=true;zoom=1;zooming=false;return render('紫点是准备新增的位置。请确认与蓝点不重复，再点确认补入。')}
     if(!compatible()||!selected.size)return
     if(f.boxes.length+selected.size>600)throw Error('标记过多，请分区复核')
     const extras=Array.from(selected,p=>({...dot(p.feet,'view'),anchor:p.point}))
     const log={n:points.length,duplicates:dups,accepted:extras.length,ms:other.ms,manual:!!alignment.manual}
     return save(f,f.boxes.concat(extras),'补拍确认新增 '+extras.length+' 人，已排除 '+dups+' 个疑似重合点。',log)
    }
    render()
   })
  }
  function choose(p){
   if(!compatible()||!p||!['new','near'].includes(p.kind))return
   if(selected.has(p))selected.delete(p)
   else{
    if([...selected].some(q=>Math.hypot(q.point.x-p.point.x,q.point.y-p.point.y)<.013))return render('附近已有补拍点，请逐人核对')
    selected.add(p)
   }
   showBase=false;zooming=false;render()
  }
  render()
 }
 return {run}
})()
pop.addEventListener('close',()=>{
 if(!pop.open&&pop.classList.contains('revise01')){pop.replaceChildren();pop.className=''}
})
Object.assign(handlers,{
 more01:Review01.more,fix01:Review01.fix,
 capture01:kind=>{pop.close();openPhotoInput(kind==='camera'?'#extraCamera':'#extraLocal',false,'补拍')}
})
