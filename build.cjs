const fs=require('node:fs'),z=require('node:zlib'),crypto=require('node:crypto'),vm=require('node:vm')
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r\n','\n')
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('anchor '+a);return s.replace(a,()=>b)}
const cut=(s,a,b)=>{if(s.split(a).length!==2||s.split(b).length!==2||s.indexOf(a)>s.indexOf(b))throw Error(a+b);return s.slice(0,s.indexOf(a))+s.slice(s.indexOf(b))}
const write=(p,c)=>{
 if(c.includes('\uFFFD'))throw Error('encoding '+p)
 for(const d of ['site','delta']){
 fs.mkdirSync(d+'/app',{recursive:true});fs.writeFileSync(d+'/'+p,c)
 fs.writeFileSync(d+'/'+p+'.gz',z.gzipSync(c,{level:9}))
 }
}
require('./augment.cjs')({read,once,cut,write})
// 明暗模式：mode.js 在 <head> 里先设好 html[data-theme]；暗色样式由 make-dark.cjs 从全部亮色样式生成
const {makeDark}=require('./make-dark.cjs')
const lightCss=['original/style.css','app/theme.css','app/notify.css','app/fall.css','app/dual.css','app/review01.css','app/exam12.css','app/live13.css','app/desk15.css','app/streetUI.css','app/hub15.css','app/work15.css','app/manual16.css']
const darkCss=()=>'\n'+makeDark(lightCss.map(read))+read('app/mode-fix.css')
write('app/mode.js',read('app/mode.js'))
// The desk sources are versioned directly. Only the shared rules are concatenated.
// Preserve the two maintained input handlers byte for byte, including
// their final line ending. No-op rebuilds must keep their published hashes.
for(const name of ['shell','data'])write('app/'+name+'.js',read('app/'+name+'.js'))
for(const name of ['flow','board','view','find','search'])write('app/'+name+'.js',read('app/'+name+'.js')+'\n')
write('app/engine.js',['context16','conflict12','engine','fall-rules'].map(k=>read('app/'+k+'.js')).join('\n')+'\n')
const added=['gallery15.js','time15.js','motion15.js','signals15.js','casebook.js','handover.js','portal.js','daily.js','account.js','topics.js','heads.js','crowd.js','joint.js','history.js','count-server.js','counter.js','count-actions.js','align01.js','review01.js','retake01.js','lens13.js','refine13.js','live13.js','poses.js','notify.js','dispatch.js','fast.js','fall.js','actions12.js','cues15.js','rubric12.js','proof12.js','exam12.js','streetUI.js','integrated15.js','hub15.js','feedback.js','theme.css']
for(const name of added)write('app/'+name,read('app/'+name)+(name==='theme.css'?'\n'+read('app/notify.css')+'\n'+read('app/fall.css')+'\n'+read('app/dual.css')+'\n'+read('app/review01.css')+'\n'+read('app/exam12.css')+'\n'+read('app/live13.css')+'\n'+read('app/desk15.css')+'\n'+read('app/streetUI.css')+'\n'+read('app/hub15.css')+'\n'+read('app/work15.css')+'\n'+read('app/manual16.css')+darkCss():name==='cues15.js'?'\n'+read('app/items16.js')+'\n'+read('app/contexts16.js')+'\n'+read('app/contexts17.js'):name==='signals15.js'?'\n'+read('app/edge16.js')+'\n'+read('app/labels15.js'):name==='joint.js'?'\n'+read('app/accurate15.js')+'\n'+read('app/zoom16.js')+'\n'+read('app/geometry16.js')+'\n'+read('app/calibrate16.js'):name==='hub15.js'?'\n'+read('app/mixed15.js')+'\n'+read('app/work15.js')+'\n'+read('app/manual16.js'):name==='casebook.js'?'\n'+read('app/review15.js'):name==='exam12.js'?'\n'+['evidence-data16','evidence15','field12'].map(k=>read('app/'+k+'.js')).join('\n'):''))
require('./make-lab.cjs')({read,write})
const mixedFile='qa/fifteen/synthetic/mixed15.png',mixed=fs.readFileSync(mixedFile)
if(crypto.createHash('sha256').update(mixed).digest('hex')!=='c191f8980119dc2088985a45288d418118812ab0c3542b53582c5ce194d1bf89')throw Error('wrong synthetic asset')
for(const d of ['site','delta']){
 fs.mkdirSync(d+'/app/pics',{recursive:true})
 fs.copyFileSync(mixedFile,d+'/app/pics/mixed15.png')
}
let html=read('original/index.html')
html=once(html,'#112d40','#063879')
html=once(html,'</head>','<link rel="stylesheet" href="app/theme.css"></head>')
html=once(html,'<link rel="stylesheet" href="app/style.css">','<script src="app/mode.js"></script><link rel="stylesheet" href="app/style.css">')
html=once(html,'</body>',added.slice(0,-1).map(n=>'<script src="app/'+n+'"></script>').join('\n')+'\n</body>')
for(const f of ['mode.js','shell.js','board.js','find.js','view.js','engine.js','network.js','detector.js','draw.js','search.js','flow.js','data.js',...added]){
 const v=crypto.createHash('sha256').update(read('site/app/'+f)).digest('hex').slice(0,10)
 html=once(html,'app/'+f+'"','app/'+f+'?v='+v+'"')
}
write('index.html',html)
const scripts=Array.from(html.matchAll(/src="(app\/[a-zA-Z0-9.]+\.js)/g),m=>m[1]).filter(s=>!s.includes('ort.'))
new vm.Script(scripts.map(f=>read('site/'+f)).join('\n;\n'))
console.log('Compiled',scripts.length,'scripts. Invalid UTF8: 0')
