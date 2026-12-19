const fs=require('fs'),path=require('path'),vm=require('vm')
const d='offline12/',read=f=>fs.readFileSync('site/'+f,'utf8')
function put(f,s){if(s.includes('\ufffd'))throw Error(f);fs.writeFileSync(d+f,s)}
function once(s,a,b){if(s.split(a).length!==2)throw Error(a);return s.replace(a,()=>b)}
fs.mkdirSync(d+'app/licenses',{recursive:true})
let html=read('index.html')
const binary15='vision/weights15/',crypto=require('node:crypto')
const weights=['MOD15','WASM15','MODEL','VIS','HEAD15','CROWD','RF15']
const extra={
 HEAD15:['HEAD','HEADWEB.bin','7a3bf94a9e8f12be66b082c05b73aa4ed4068f1915647dfcdec5e72db644ee68'],
 MOD15:['MOD','ort-wasm-simd-threaded.asyncify.mjs','59cf781530e1a16df2a291d78798e3ec1152467edaec402d6f9599d85047c302'],
 WASM15:['WASM','ort-wasm-simd-threaded.asyncify.wasm','ca319e9539cd0f1e291cf56074760121eaf39650f5dbf84b6e52c07f4b2944ec'],
 RF15:['RF15','RFWEB.bin','121cc1476a7b69d865ca4bdc2bca59a3239020d227e4c3f35a811bef81aeb7f1']
}
const safe=(file,digest)=>{
 const b=fs.readFileSync(binary15+file)
 if(crypto.createHash('sha256').update(b).digest('hex')!==digest)throw Error('check '+file)
 return b
}
for(const k of weights)if(!fs.existsSync(d+'app/weight-'+k+'.js')){
 const a=extra[k]
 const bytes=a?safe(a[1],a[2]):fs.readFileSync('site/app/'+k+'.bin')
 put('app/weight-'+k+'.js','window.'+(a?a[0]:k)+'="'+bytes.toString('base64')+'"')
}
const samples=read('app/samples.js'),window={}
vm.runInNewContext(samples,{window})
const encoded=name=>'data:image/'+(name.endsWith('.png')?'png':'jpeg')+';base64,'+fs.readFileSync('site/'+name).toString('base64')
const pics=Object.fromEntries(['app/pics/a1.jpg','app/pics/mixed15.png',...Object.values(window.SAMPLES),...fs.readdirSync('site/app/ex12').map(n=>'app/ex12/'+n)].map(f=>[f,encoded(f)]))
put('app/picture-bank.js','const imageBank='+JSON.stringify(pics)+'\n')
html=once(html,'<script src="app/edition.js">','<script src="app/picture-bank.js"></script><script src="app/edition.js">')
html=once(html,'平安街区 · 综合版','平安街区 · 离线版')
html=once(html,"connect-src 'self' blob:","connect-src blob:")
const hidden=['fast.js','count-server.js']
for(const m of html.matchAll(/<script src="app\/([^"?]+)(?:\?v=\w+)?"><\/script>/g)){
 const n=m[1],f='app/'+n
 if(n.startsWith('weight-')||n==='picture-bank.js')continue
 if(hidden.includes(n)){html=once(html,m[0],'');continue}
 let s=read(f)
 if(n==='ort.webgpu.min.js')s=safe(n,'03f4423bd12fdbf5eb4ffcf6c1a3c471c760e10c2a1533f1ca64f5a7619c7731').toString('utf8')
 if(n==='detector.js'){
  const code=safe('ort.webgpu.min.js','03f4423bd12fdbf5eb4ffcf6c1a3c471c760e10c2a1533f1ca64f5a7619c7731').toString('utf8')+'\n;\n'+fs.readFileSync('app/scene-worker16.js','utf8')
  const pool=once(fs.readFileSync('app/scene-pool16.js','utf8'),'__SCENE_WORKER16__',JSON.stringify(code))
  s=once(s,'let preparing,visionReady','let preparing,visionReady,workerBytes16')
  s=once(s,'ort.env.wasm.wasmPaths={mjs:url,wasm}',"ort.env.wasm.wasmPaths={mjs:url,wasm};workerBytes16={m,bin:w}")
  s=once(s,"vision=await ort.InferenceSession.create(await resource('VIS'),{executionProviders:['wasm'],graphOptimizationLevel:'all'})",
   "const a=await resource('VIS');const lanes=ScenePool16.init(a,workerBytes16);workerBytes16=null;vision=await ort.InferenceSession.create(a,{executionProviders:['wasm'],graphOptimizationLevel:'all'});await lanes")
  s=once(s,"const tensor=new ort.Tensor('float32',arr,[1,3,224,224]);",
   "if(ScenePool16.count){const v=await ScenePool16.run(arr);if(v)return v}\n    const tensor=new ort.Tensor('float32',arr,[1,3,224,224]);")
  s+='\n'+pool+'\n'
 }
 if(n==='network.js'){
  s=s.slice(0,s.indexOf('function mini('))+`function mini(f){return getPic(f)}
let downloaded=0,weightSize=0,weightLabel=''
function beginWeights(){}
// A file:// deployment cannot fetch local binaries. Load the base64
// scripts on demand from the fixed package table and release the strings.
const disk15=Object.freeze(${JSON.stringify(Object.fromEntries(weights.map(k=>[extra[k]?.[0]||k,'app/weight-'+k+'.js'])))})
const reading15=new Map()
function resource(k){
 if(!Object.hasOwn(disk15,k))throw Error('组件不存在')
 if(reading15.has(k))return reading15.get(k)
 const task=new Promise((resolve,reject)=>{
  const js=document.createElement('script')
  js.src=disk15[k];js.async=true
  js.onerror=()=>{js.remove();reject(Error('组件缺失，请完整解压'))}
  js.onload=()=>{
   try{
    const data=window[k]
    if(typeof data!=='string'||!data.length)throw Error('组件缺失，请完整解压')
    if(Uint8Array.fromBase64){resolve(Uint8Array.fromBase64(data));return}
    const bytes=new Uint8Array(3*(data.length/4)-(data.endsWith('==')?2:data.endsWith('=')?1:0))
    let i=0
    for(let start=0;start<data.length;start+=131072){
     const str=atob(data.slice(start,start+131072))
     for(let j=0;j<str.length;j++)bytes[i++]=str.charCodeAt(j)
    }
    resolve(bytes)
   }catch(e){reject(e)}
   finally{window[k]=null;js.remove()}
  }
  document.head.append(js)
 }).finally(()=>reading15.delete(k))
 reading15.set(k,task)
 return task
}
`+s.slice(s.indexOf('async function startBrowser()'))
 }
 if(n==='integrated15.js')s+=`
;(()=>{
 const kick=()=>{
  if(/^#verify/.test(location.hash))return
  const warm=()=>{if(!document.hidden)IntegratedVision.ready(false).catch(()=>{})}
  if(window.requestIdleCallback)requestIdleCallback(warm,{timeout:850})
  else setTimeout(warm,180)
 }
 if(document.readyState==='complete')kick()
 else addEventListener('load',kick,{once:true})
})()
`
 if(n==='samples.js')s+='\nfor(const k in window.SAMPLES)window.SAMPLES[k]=imageBank[window.SAMPLES[k]]\n'
 if(n==='gallery15.js')s+='\nwindow.SAMPLES.a1=imageBank[window.SAMPLES.a1]\n'
 if(n==='proof12.js')s+='\nfor(const c of trialEvidence.cases)c.file=imageBank[c.file]\n'
 if(n==='portal.js'){
  s=s.slice(0,s.indexOf('async function api('))+"async function api(){throw Error('账号与反馈请用联网版')}\n"+s.slice(s.indexOf('const applying='))
  s=s.slice(0,s.indexOf('async function startUI()'))+`async function startUI(){
   const h=location.hash.slice(1)
   if(h==='count')return handlers.countDesk()
   if(h==='fall')return handlers.fallDesk()
   if(/^verify(0[1-9]|10)?$/.test(h))return Assessment.start(Number(h.slice(6)))
   return Hub.enter(/^exam(0[1-9]|10)$/.test(h)?Number(h.slice(4)):window.FIRST15||15)
  }
`+s.slice(s.indexOf('const navList='))
  s=once(s,",[13,'talk','问题反馈'],[14,'user','我的账号']","")

  s=once(s,"'tab:14','mastBtn avatar'","'topics','mastBtn avatar'")
  s=once(s,"esc(activeName)+'</span>'","'业务应用</span>'")
 }
 if(n==='dispatch.js')s=s.split('\n').map(l=>l.startsWith('const noticeLink=')?"const noticeLink=()=>btn('业务应用','topics')":l).join('\n')
 if(n==='counter.js')s=once(s,"const sourceHint=offlineCount?","const sourceHint=location.protocol==='file:'?")
 if(n==='fall.js')s=once(s,"${soloFall?'':'<div class=\"fastChoice\">","${true?'':'<div class=\"fastChoice\">".slice(0)) 
 put(f,s)
}
for(const src of ['site/app/licenses','dual-kit/app/licenses']){
 for(const file of fs.readdirSync(src))if(file.endsWith('.txt'))fs.copyFileSync(path.join(src,file),d+'app/licenses/'+file)
}
for(const [target,file,hash] of [
 ['Runtime-MIT.txt','ort-LICENSE','2f07c72751aed99790b8a4869cf2311df85a860b22ded05fa22803587a48922c'],
 ['Runtime-ThirdPartyNotices.txt','ort-ThirdPartyNotices.txt','143764b952fdb1a7c69ce653bfba74a7744d6a8a573bfb73e235fba356c83de3']
])fs.writeFileSync(d+'app/licenses/'+target,safe(file,hash))
put('app/licenses/HEAD-NOTICE.txt',fs.readFileSync('dual-kit/app/licenses/HEAD-NOTICE.txt','utf8').replace('Head detector weights (unmodified)', 'Head detector, original weights')+
 '\nOffline browser change in Street 15. Two position constants and four post-Sin/Cos casts were kept in float32 for browser compatibility. The trained weights are unchanged.\n')
put('app/licenses/RF-DETR-NOTICE.txt',fs.readFileSync('vision/RF-DETR-NOTICE.txt','utf8'))
put('app/style.css',read('app/style.css'))
put('app/theme.css',read('app/theme.css')+'\n.primaryNav{grid-template-columns:repeat(3,1fr)!important}.floatingPick,.dialogPick,.mastBtn[data-act=pick],[data-act=compose],[data-act=composeAt]{display:none!important}')
put('启动.html',html)
console.log('offline files ready',Object.keys(pics).length)
