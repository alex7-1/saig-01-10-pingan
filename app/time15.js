'use strict'
// Time, place and scene are parsed separately. Dates and hours are Beijing time.
const TimeQuery=(()=>{
 const cn=s=>{
  if(/^\d+$/.test(s))return Number(s)
  const digits='零一二三四五六七八九',v=x=>digits.indexOf(x)
  s=s.replaceAll('〇','零').replaceAll('两','二')
  if(s.includes('十')){
   const [a,b]=s.split('十')
   if(!/^[零一二三四五六七八九]?十[零一二三四五六七八九]?$/.test(s))return NaN
   return (a?v(a):1)*10+(b?v(b):0)
  }
  return Number([...s].map(v).join(''))
 }
 function parse(q,cam=-1,begin='00:00',end='23:59',on='',base=Date.now()){
  let text=q.normalize('NFKC').replace(/\s+/g,'')
  const auto={}
  const mentions=cams.map((s,i)=>[s,i]).filter(([s])=>text.includes(s))
  for(const [s,i] of mentions){auto.cam=i;text=text.replaceAll(s,'')}
  const camera=text.match(/(?:点位|机位|摄像头)([一二两三四1-4])|(?<![\d月./-])([一二两三四1-4])号(?:点位|机位|摄像头|入口|口)?/)
  if(camera){auto.cam=cn(camera[1]||camera[2])-1;text=text.replace(camera[0],'')}
  const relative=text.match(/前天|昨天|昨日|今天|今日/)
  const explicit=text.match(/(?:(\d{4})[年./-])?(\d{1,2})[月./-](\d{1,2})(?:号|日)?/)
  if(explicit){
   auto.on=(explicit[1]||day(base).slice(0,4))+'-'+pad(+explicit[2])+'-'+pad(+explicit[3])
   const v=Date.parse(auto.on+'T00:00:00+08:00')
   if(!Number.isFinite(v)||day(v)!==auto.on)throw Error('日期无效，请核对')
   text=text.replace(explicit[0],'')
  }else if(relative){
   auto.on=day(base-({'前天':2,'昨天':1,'昨日':1}[relative[0]]||0)*86400000)
   text=text.replace(relative[0],'')
  }
  const re=/(凌晨|清晨|上午|早上|下午|傍晚|晚上|夜间|中午)?([零〇一二两三四五六七八九十\d]+)(?:点(?!位)|时(?!间)|:)(半|一刻|三刻|[零〇一二两三四五六七八九十\d]+)?分?(以前|以后|之前|之后|起|前|后)?/g
  const hits=[...text.matchAll(re)]
  if(hits.length>2)throw Error('请一次查一个时间段')
  let previous=''
  const values=hits.map(([raw,period,h,m,side],i)=>{
   const minute=m?({'半':30,'一刻':15,'三刻':45}[m]??cn(m)):0
   let hour=cn(h)
   const part=period||previous
   if(!Number.isInteger(minute)||!Number.isInteger(hour)||minute<0||hour<0||hour>23||minute>59)throw Error('时间无效，请核对')
   if(/下午|傍晚|晚上|夜间/.test(part)&&hour<12)hour+=12
   if(part==='中午'&&hour>0&&hour<6)hour+=12
   if(hour===12&&/凌晨|晚上|夜间/.test(part))hour=0
   if(i===1&&!period&&previous==='晚上'&&cn(h)<6)hour=cn(h)
   previous=part
   text=text.replace(raw,'')
   return {hour,minute,s:pad(hour)+':'+pad(minute),side,m}
  })
  if(values.length===2){auto.begin=values[0].s;auto.end=values[1].s}
  else if(values.length===1){
   const t=values[0]
   if(t.side?.includes('前'))auto.end=t.s
   else if(t.side)auto.begin=t.s
   else{auto.begin=t.s;auto.end=t.m?t.s:pad(t.hour)+':59'}
  }else{
   const ranges={'上午':['06:00','11:59'],'早上':['06:00','10:59'],'凌晨':['00:00','05:59'],'中午':['11:00','13:59'],'下午':['12:00','17:59'],'晚上':['18:00','23:59'],'夜间':['18:00','05:59']}
   for(const [s,r] of Object.entries(ranges))if(text.includes(s)){[auto.begin,auto.end]=r;text=text.replace(s,'');break}
  }
  return {text,auto,cam,begin,end,on,...auto}
 }
 function includes(t,r){
  if(!within(t,r.begin,r.end))return false
  if(!r.on)return true
  return day(t-(r.begin>r.end&&clock(t).slice(0,5)<=r.end?86400000:0))===r.on
 }
 return {parse,includes}
})()
