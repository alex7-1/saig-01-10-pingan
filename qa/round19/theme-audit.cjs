'use strict'
// 明暗模式检查（只在本机跑，不联网）：
// 两种模式 × 390/1280 两种宽度，逐个页面截图，记录横向溢出、页面报错、
// 对比度不足 4.5:1 的正文（大字 3:1）和暗色下的大块亮底。
// 离线版直接开 offline12/启动.html；联网版的登录页和后台用本机 site/ 文件，
// 接口全部在浏览器里用假数据应答（假账号只存在于本次浏览器内存），不连正式站。
// 用法：node qa/round19/theme-audit.cjs [输出目录]
const fs=require('node:fs'),path=require('node:path'),url=require('node:url')
const {chromium}=require('playwright')
const ops=path.resolve(__dirname,'../..')
const out=path.resolve(process.argv[2]||path.join(__dirname,'theme'))
fs.mkdirSync(out,{recursive:true})
const kit=url.pathToFileURL(path.join(ops,'offline12/启动.html')).href
const ORIGIN='http://street.localhost/'
const type=f=>({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.bin':'application/octet-stream','.json':'application/json','.zip':'application/zip'})[path.extname(f)]||'application/octet-stream'

// 在页面里跑的检查
function audit(){
 const parse=c=>{const m=c&&c.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[\s,/]+/).filter(Boolean).map(Number);return [p[0],p[1],p[2],p[3]??1]}
 const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)}
 const over=(top,bot)=>{const a=top[3];return [top[0]*a+bot[0]*(1-a),top[1]*a+bot[1]*(1-a),top[2]*a+bot[2]*(1-a),1]}
 const gradColors=s=>(s.match(/rgba?\([^)]+\)/g)||[]).map(parse).filter(c=>c&&c[3]>.05)   // 透明的渐变色标不算
 const visible=e=>{const r=e.getBoundingClientRect();if(r.width<2||r.height<2)return false;for(let x=e;x;x=x.parentElement){const cs=getComputedStyle(x);if(cs.display==='none'||cs.visibility==='hidden'||Number(cs.opacity)<.15)return false}return r.bottom>0&&r.top<innerHeight*3}
 function background(e){
  const layers=[]
  for(let x=e;x;x=x.parentElement){
   const cs=getComputedStyle(x)
   if(/^(IMG|CANVAS|VIDEO)$/.test(x.tagName))return null
   if(cs.backgroundImage&&cs.backgroundImage.includes('url('))return null   // 写在图片上的字不算
   const g=gradColors(cs.backgroundImage)
   if(g.length){const avg=g.reduce((s,c)=>[s[0]+c[0]/g.length,s[1]+c[1]/g.length,s[2]+c[2]/g.length,Math.max(s[3],c[3])],[0,0,0,0]);if(avg[3]>=.6)avg[3]=1;layers.push(avg);if(avg[3]>=1)break}
   const c=parse(cs.backgroundColor)
   if(c&&c[3]>0){layers.push(c);if(c[3]>=1)break}
  }
  let base=document.documentElement.dataset.theme==='dark'?[14,21,32,1]:[255,255,255,1]
  for(let i=layers.length-1;i>=0;i--)base=over(layers[i],base)
  return base
 }
 const name=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className?'.'+e.className.trim().split(/\s+/).join('.'):'')
 const path=e=>{const a=[];for(let x=e;x&&a.length<4;x=x.parentElement)a.unshift(name(x));return a.join('>')}
 const low=[],seen=new Set()
 for(const e of document.querySelectorAll('body *')){
  if(!e.childNodes.length||![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue
  if(e.closest('svg')||e.closest('button:disabled,[aria-disabled=true]'))continue   // 禁用的按钮按规范不计
  if(!visible(e))continue
  const cs=getComputedStyle(e)
  const fg=parse(cs.color);if(!fg||fg[3]<.05)continue
  const bg=background(e);if(!bg)continue
  const f=over(fg,bg),L1=lum(f),L2=lum(bg),ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05)
  const size=parseFloat(cs.fontSize),bold=Number(cs.fontWeight)>=600
  const need=size>=24||(size>=18.66&&bold)?3:4.5
  if(ratio<need){const k=path(e)+'|'+ratio.toFixed(1);if(seen.has(k))continue;seen.add(k);low.push({el:path(e),text:e.textContent.trim().slice(0,24),ratio:+ratio.toFixed(2),need,fg:cs.color,bg:'rgb('+bg.slice(0,3).map(Math.round).join(',')+')'})}
 }
 // 暗色下的大块亮底（不含图片、画布、视频）
 const bright=[]
 if(document.documentElement.dataset.theme==='dark'){
  const area=innerWidth*innerHeight
  for(const e of document.querySelectorAll('body *')){
   if(/^(IMG|CANVAS|VIDEO|svg|path)$/i.test(e.tagName)||e.closest('svg'))continue
   const r=e.getBoundingClientRect();if(r.width*r.height<area*.03||!visible(e))continue
   const c=parse(getComputedStyle(e).backgroundColor);if(!c||c[3]<.5)continue
   if(lum(c)>.35)bright.push({el:path(e),bg:getComputedStyle(e).backgroundColor,w:Math.round(r.width),h:Math.round(r.height)})
  }
 }
 return {theme:document.documentElement.dataset.theme,scheme:getComputedStyle(document.documentElement).colorScheme,overflow:document.documentElement.scrollWidth-innerWidth,low,bright,pageTitle:document.title}
}

// 假接口：联网版登录页、账号页、后台只看界面，不写入任何真实数据
function mockApi(kind){
 return async route=>{
  const req=route.request(),u=new URL(req.url())
  if(!u.pathname.startsWith('/api/')){
   let f=decodeURIComponent(u.pathname.slice(1))||'index.html'
   const file=path.join(ops,'site',f)
   if(!file.startsWith(path.join(ops,'site'))||!fs.existsSync(file))return route.fulfill({status:404,body:''})
   return route.fulfill({status:200,headers:{'content-type':type(file)},body:fs.readFileSync(file)})
  }
  const ep=u.pathname.slice(5)
  const person=kind==='guest'?null:{id:1,login:'demo',name:'演示主管',admin:true,edit:true,key:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='}
  const now=Date.now()
  const body={
   session:{person,version:1,prefs:{}},
   health:{time:now,db:true,groups:['账号管理','权限分配','问题反馈','界面设置','操作记录'],count:1},
   accounts:{owner:1,editor:1,accounts:[{id:1,account:'demo',display:'演示主管',off:0,created:now-864e5,last:now},{id:2,account:'seat2',display:'演示值班员',off:0,created:now-864e5,last:now-36e5}],pending:[]},
   issues:[{id:1,authorName:'演示主管',location:{tab:10,label:'值班中心',anchor:'',area:'',sample:'',cam:-1,n:0,no:0,date:''},body:'演示问题：按钮颜色',state:0,created:now-6e5,updated:now-6e5}],
   audit:[{id:1,actor:'演示主管',action:'登录',target:'demo',created:now-6e5,prev:null,next:null}],
   handover:{items:[],version:1}
  }[ep.split('/')[0]]
  return route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify(body??{})})
 }
}

const views=[
 // [名称, 地址, 打开后要点的按钮 data-act 列表, 联网假数据类型]
 ['业务应用',kit,[]],
 ['值班中心',kit,['tab:10']],
 ['值班地图',kit+'#verify01',['close']],
 ['点位复核',kit+'#verify01',['close','pin:0']],
 ['图片库',kit+'#verify01',['close','tab:15','tab:12']],
 ['演练日报',kit+'#verify01',['close','tab:11']],
 ['交接日报',kit,['tab:11']],
 ['01客流',kit+'#exam01',[]],
 ['02车辆',kit+'#exam02',[]],
 ['03倒地',kit+'#exam03',[]],
 ['05聚集',kit+'#exam05',[]],
 ['07外观',kit+'#exam07',[]],
 ['09搜图',kit+'#exam09',[]],
 ['10值班',kit+'#exam10',[]],
 ['查验总览',kit+'#verify',[]],
 ['查验01',kit+'#verify01',[]],
 ['计数独立页',kit+'#count',[]],
 ['倒地独立页',kit+'#fall',[]],
 // 联动演练按网站地址打开：「第 03 题」跳转链接只在 http(s) 下出现，用文件打开测不到
 ['联动演练',ORIGIN+'dispatch.html',[],'guest'],
 ['登录页',ORIGIN,[],'guest'],
 ['主管值班中心',ORIGIN,['tab:10'],'owner'],
 ['我的账号',ORIGIN,['tab:14'],'owner'],
 ['问题反馈',ORIGIN,['tab:13'],'owner'],
]

;(async()=>{
 const only=process.env.VIEWS?process.env.VIEWS.split(','):null
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 const report=[]
 for(const [title,address,acts,kind] of views){
  if(only&&!only.includes(title))continue
  for(const scheme of ['light','dark'])for(const width of [390,1280]){
   const ctx=await b.newContext({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390,colorScheme:scheme,locale:'zh-CN',serviceWorkers:'block'})
   const p=await ctx.newPage(),errors=[]
   p.on('pageerror',e=>errors.push(String(e.message).slice(0,160)))
   if(kind)await p.route(ORIGIN+'**',mockApi(kind))
   await ctx.route(/^https?:\/\/(?!street\.localhost)/,r=>r.abort())          // 其他网址一律不连
   await p.goto(address)
   await p.waitForTimeout(1800)
   for(const a of acts){const el=p.locator('[data-act="'+a+'"]:visible').first();if(await el.count()){await el.click().catch(e=>errors.push('click '+a));await p.waitForTimeout(700)}else errors.push('missing '+a)}
   await p.waitForTimeout(500)
   const file=title+'-'+scheme+'-'+width+'.png'
   await p.screenshot({path:path.join(out,file)})
   const r=await p.evaluate(audit)
   report.push({title,scheme,width,file,errors,...r})
   console.log(title.padEnd(8),scheme.padEnd(5),width,'theme='+r.theme,'overflow='+r.overflow,'low='+r.low.length,'bright='+r.bright.length,'errors='+errors.length)
   await ctx.close()
  }
 }
 // 切换按钮：点一下应变暗色、记住选择、刷新后不变
 {
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'light',locale:'zh-CN'})
  const p=await ctx.newPage()
  await p.goto(kit);await p.waitForTimeout(1500)
  const before=await p.evaluate(()=>document.documentElement.dataset.theme)
  await p.locator('[data-mode-toggle]:visible').first().click()
  const after=await p.evaluate(()=>[document.documentElement.dataset.theme,localStorage.getItem('saig-theme'),document.querySelector('[data-mode-toggle]').textContent])
  await p.reload();await p.waitForTimeout(1200)
  const reload=await p.evaluate(()=>document.documentElement.dataset.theme)
  const toggle={before,after,reload,ok:before==='light'&&after[0]==='dark'&&after[1]==='dark'&&reload==='dark'}
  console.log('toggle',JSON.stringify(toggle))
  report.push({title:'切换按钮',toggle})
  await ctx.close()
 }
 await b.close()
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1))
})().catch(e=>{console.error(e);process.exit(1)})
