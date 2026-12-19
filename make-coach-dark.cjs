'use strict'
// 电脑复盘页的明暗模式：生成 outputs/平安街区/演练复盘 下的 mode.js 和 style-dark.css。
// mode.js 与网页版 app/mode.js 完全相同；style-dark.css 由 make-dark.cjs 从该页 style.css 换算，
// 再接上 app/mode-fix.css 和本页按钮样式。改了 style.css 或 mode.js 后重跑：node make-coach-dark.cjs
// 生成后要重新打候选包（node pack-coach02.cjs pack && node pack-coach02.cjs check）。
const fs=require('node:fs'),path=require('node:path')
const {makeDark}=require('./make-dark.cjs')
const dir=path.resolve(__dirname,'coach')
const read=f=>fs.readFileSync(f,'utf8').replaceAll('\r\n','\n')
const button='.card .modeBtn{display:inline-flex;align-items:center;gap:5px;padding:6px 10px;font-size:13px}\n'
const css=makeDark([read(path.join(dir,'style.css'))])+read(path.join(__dirname,'app/mode-fix.css'))+button
const mode=read(path.join(__dirname,'app/mode.js'))
for(const [f,s] of [['mode.js',mode],['style-dark.css',css]]){
 if(s.includes('�'))throw Error('encoding '+f)
 fs.writeFileSync(path.join(dir,f),s)
 console.log('wrote',f,s.length)
}
