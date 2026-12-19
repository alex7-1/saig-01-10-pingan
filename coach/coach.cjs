'use strict'
// 仅接收演练题号及预设选择。刻意不接入摄像头、相册、值班登录或档案。
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {stream,stopAll}=require('./account.cjs')
const topics=['人数统计','人车分类','倒地核查','动作误判','客流变化','道具辨别','跨镜素材排序','装扮误判','图文检索','交接日报']
const examples=['遮挡导致漏记人数','相邻的人与车重复计数','蹲下系鞋带被当作倒地','舞台表演被当作冲突','散场被当作异常聚集','雨伞被当作道具刀','合成样本的时间先后混乱','节日装扮引发误报','文字与合成图的标签不一致','交接记录缺少复核状态']
const asks=['写两句演练讲解词，说明容易出错之处','拟一份三步人工复核清单','写一个不带真实信息的交接样例，标注待核项']
const options=a=>a.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('')
const css=fs.readFileSync(path.join(__dirname,'style.css'))
// 明暗模式：mode.js 与网页版相同，style-dark.css 由 work/ops/make-coach-dark.cjs 生成
const modeJs=fs.readFileSync(path.join(__dirname,'mode.js')),darkCss=fs.readFileSync(path.join(__dirname,'style-dark.css'))
const page='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>平安街区 · 演练复盘</title><script src="/mode.js"></script><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/style-dark.css"><main style="max-width:680px;margin:6vh auto"><div class="card"><div class="between"><div class="eyebrow">平安街区　/　01–10</div><button type="button" class="modeBtn" data-mode-toggle aria-label="切换明暗模式">明暗</button></div><h1>演练复盘</h1><p id="status">正在连接</p><form><p><label>选择题目<select id="topic">'+options(topics.map((v,i)=>String(i+1).padStart(2,"0")+'　'+v))+'</select></label></p><p><label>生成内容<select id="mode">'+options(['现场讲解','复核清单','交接样例'])+'</select></label></p><h3 id="case"></h3><p>仅把选中的虚构案例发给 Claude。照片、账号和记录留在原处。</p><div class="actions"><button type="submit" class="primary" disabled>生成复盘</button><button type="button" id="stop">断开连接</button></div></form><p role="status" id="answer" style="white-space:pre-wrap;margin-top:1em"></p></div></main><script src="/desk.js"></script></html>'
const js='const examples='+JSON.stringify(examples)+';\n'+String.raw`
const el=id=>document.getElementById(id)
const btn=document.querySelector('[type=submit]')
function show(){el('case').textContent=examples[+el('topic').value];el('answer').textContent=''}
el('topic').onchange=el('mode').onchange=show;show()
const post=async(path,data={})=>{const r=await fetch(path,{method:'POST',headers:{'X-Practice':'1','Content-Type':'application/json'},body:JSON.stringify(data)});return r.json()}
function state(v,note){el('status').textContent=v?'Claude 已连接':note||'没连上 Claude，请检查密钥和网络后重新打开';btn.disabled=!v}
post('/state').then(x=>state(x.ready,x.message)).catch(()=>state(false))
document.querySelector('form').onsubmit=async e=>{
 e.preventDefault();btn.disabled=true;el('topic').disabled=el('mode').disabled=true;el('answer').textContent='正在整理…'
 try{const x=await post('/write',{t:+el('topic').value,m:+el('mode').value});el('answer').textContent=x.text||x.message||'本次未完成，请检查密钥和网络。'}catch{el('answer').textContent='连接已结束'}
 finally{btn.disabled=el('topic').disabled=el('mode').disabled=false}
}
el('stop').onclick=async()=>{try{await post('/stop')}finally{el('status').textContent='已断开';document.querySelector('form').remove()}}
`
let busy=false,linked=false
const server=http.createServer(async(req,res)=>{
 const addr='127.0.0.1:'+server.address().port
 function send(data,type='application/json',code=200){res.writeHead(code,{'Content-Type':type+';charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; connect-src 'self'; form-action 'none'; base-uri 'none'",'X-Content-Type-Options':'nosniff'});res.end(type==='application/json'?JSON.stringify(data):data)}
 if(req.headers.host!==addr)return send({},undefined,403)
 if(req.method==='GET'){
  if(req.url==='/')return send(page,'text/html')
  if(req.url==='/style.css')return send(css,'text/css')
  if(req.url==='/style-dark.css')return send(darkCss,'text/css')
  if(req.url==='/mode.js')return send(modeJs,'text/javascript')
  if(req.url==='/desk.js')return send(js,'text/javascript')
  return send({},undefined,404)
 }
 if(req.method!=='POST'||req.headers.origin!=='http://'+addr||req.headers['x-practice']!=='1')return send({},undefined,403)
 if(req.url==='/stop'){send({});return end()}
 if(busy)return send({},undefined,429)
 busy=true
 try{
  if(req.url==='/state'){linked=!!(await stream({probe:true})).connected;return send({ready:linked})}
  if(req.url!=='/write'||!linked)return send({},undefined,403)
  let body='';for await(const s of req){body+=s;if(body.length>60)return send({},undefined,413)}
  const {t,m}=JSON.parse(body)
  if(!Number.isInteger(t)||!Number.isInteger(m)||!examples[t]||!asks[m])return send({},undefined,400)
  const text='武汉现场赛演练，全部虚构。'+topics[t]+'。示例为“'+examples[t]+'”。'+asks[m]+'。用简单中文，150字以内。只解释自测误差和人工核对，不识别或追踪个人，不判定动机，不做现实处置，不捏造实测结果，不调用工具。'
  const out=await stream({text,signal:AbortSignal.timeout(85000)})
  return send({text:out.text})
 }catch(e){return send({ready:false,message:typeof e?.reason==='string'?e.message:undefined})}finally{busy=false}
})
function end(){stopAll();server.close();setTimeout(()=>process.exit(0),1000).unref()}
server.listen(0,'127.0.0.1',()=>{
 const url='http://127.0.0.1:'+server.address().port+'/'
 console.log(url)
 if(process.argv.includes('--open'))require('node:child_process').spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore'}).on('error',()=>{})
})
setTimeout(end,21600000).unref()
process.on('SIGINT',end)
