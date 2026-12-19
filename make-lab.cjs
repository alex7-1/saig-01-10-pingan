const fs=require('fs'),crypto=require('crypto'),vm=require('vm')
module.exports=({write,read})=>{
 const w={};vm.runInNewContext(read('original/samples.js'),{window:w})
 const keys=['s1','s2','s3','s4','s13','s14','s15','s16']
 const data=Object.fromEntries(keys.map(k=>{
 const {boxes,m,w:width,h}=w.WEB.samples[k]
 return [k,{boxes,m,w:width,h,src:'data:image/jpeg;base64,'+fs.readFileSync('site/'+w.SAMPLES[k]).toString('base64')}]
 }))
 const js=`'use strict';const EDITION=0,DEMO_DATA=${JSON.stringify(data)};\n`+['site/app/flow.js','site/app/motion15.js','site/app/engine.js','app/notify.js','app/lab.js'].map(read).join('\n;\n')
 if(js.includes('</script')||/fetch\(|mailto:|tel:|XMLHttpRequest|WebSocket|sendBeacon|window\.open/.test(js))throw Error('exercise must be self-contained')
 new vm.Script(js)
 const hash=crypto.createHash('sha256').update(js).digest('base64')
 // 明暗模式：mode.js 内联在 <head>，按它自己的指纹放行；暗色样式同样由 make-dark.cjs 生成
 const mode=read('app/mode.js'),modeHash=crypto.createHash('sha256').update(mode).digest('base64')
 if(mode.includes('</script'))throw Error('mode.js must be inline-safe')
 const {makeDark}=require('./make-dark.cjs')
 // 「第 03 题」跳转链接只在网站上出现（lab.js），颜色放样式里，暗色由 make-dark.cjs 一并生成
 const jumpCss='.ndLab .ndJump{display:inline-block;color:#134f9b;font-weight:700;padding:12px 0}\n'
 const labCss=read('app/notify.css')+'\n'+jumpCss+makeDark([read('app/notify.css'),jumpCss])+read('app/mode-fix.css')+
  '.ndLabTools{display:flex;align-items:center;gap:8px}.ndLab .modeBtn{display:inline-flex;align-items:center;gap:5px;color:white;border:1px solid #ffffff80;background:#00488573;padding:6px 10px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;white-space:nowrap}.ndLab .modeBtn:hover{background:#084083}.ndLab .ndLabTop .modeBtn span{padding:0;border:0;background:none;color:inherit;font-size:inherit;border-radius:0;letter-spacing:0}\n'
 const lab=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'sha256-${modeHash}' 'sha256-${hash}'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
 <meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="#082e64"><link rel="icon" href="data:,">
 <title>平安街区 · 联动演练</title><script>${mode}</script><style>${labCss}</style></head>
 <body class="ndLab"><header><div class="ndLabTop"><div><small>平安街区　/　第 10 题</small><h1>值班联动演练</h1></div><div class="ndLabTools"><span>本机模拟 · 不报警</span><button type="button" class="modeBtn" data-mode-toggle aria-label="切换明暗模式">明暗</button></div></div></header>
 <main><nav id="labNav" aria-label="演练场景"></nav>
 <div id="fallJump"></div><div class="ndLabHead"><div id="labHelp"></div><button type="button" id="playAgain">回放触发</button></div>
 <div id="labEvent"></div><div class="ndFooter"><button type="button" id="labSummary">演练记录</button><button type="button" id="labReset">重新演练</button></div>
 <p class="ndFootnote">合成图片与预先识别结果　·　未接入真实单位　·　刷新清空本页记录</p></main>
 <dialog id="labReport"><h2>本轮演练记录</h2><pre id="summaryText"></pre><div class="ndLabActions"><button id="closeLab">关闭</button><button class="ndBlue" id="saveLab">导出记录</button></div></dialog>
 <dialog id="resetCheck"><h2>重新演练</h2><p>清空本页三组演练记录，保留值班中心原有数据。</p><div class="ndLabActions"><button id="keepLab">取消</button><button class="ndBlue" id="clearLab">确认重置</button></div></dialog>
 <script>${js}</script></body></html>`
 write('dispatch.html',lab)
}
