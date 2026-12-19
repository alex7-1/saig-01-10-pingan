'use strict'
// 电脑复盘 Claude 版离线测试（D-029）：用替身代替真实模型，不联网、不花额度。
// 运行：node coach-claude-offline.cjs
const assert=require('node:assert/strict'),path=require('node:path'),cp=require('node:child_process'),http=require('node:http')
const dir=path.resolve(__dirname,'../../coach')
const fakeKey='offline-test-placeholder'
const results=[]
async function step(name,fn){try{await fn();results.push([name,true]);console.log('ok  ',name)}catch(e){results.push([name,false]);console.log('FAIL',name,e.message)}}

// 预载：把替身 SDK 和替身注册表放进去，再加载被测程序。子进程也用同一份。
const preload=path.join(__dirname,'coach-claude-fake.cjs')

async function inProcess(){
 process.env.ANTHROPIC_API_KEY=fakeKey
 delete process.env.HTTPS_PROXY;delete process.env.HTTP_PROXY;delete process.env.https_proxy;delete process.env.http_proxy
 const fake=require(preload)
 const acc=require(path.join(dir,'account.cjs'))
 const ok=t=>({model:'claude-opus-5-5',stop_reason:'end_turn',content:[{type:'thinking',thinking:''},{type:'text',text:t}],usage:{input_tokens:120,output_tokens:900}})
 await step('exports unchanged',()=>{
  for(const k of ['stream','locate','model','effort','stopAll','fault'])assert.ok(k in acc,k)
  assert.equal(acc.model,'claude-opus-5-5');assert.equal(acc.effort,'high')
 })
 await step('probe checks key and model without generating',async()=>{
  fake.set({retrieve:async id=>({id})})
  const r=await acc.stream({probe:true})
  assert.deepEqual(r,{connected:true,model:'claude-opus-5-5',effort:'high',account:'claude'})
  assert.equal(fake.calls.stream,0)
  assert.equal(fake.lastOptions.apiKey,fakeKey);assert.equal(fake.lastOptions.baseURL,'https://api.anthropic.com');assert.equal(fake.lastOptions.authToken,null)
 })
 await step('generate uses Opus 5.5, high effort, streaming, no fallbacks',async()=>{
  fake.set({stream:()=>ok('先看遮挡，再补拍核对。')})
  const r=await acc.stream({text:'武汉现场赛演练，全部虚构。人数统计。'})
  assert.deepEqual(r,{model:'claude-opus-5-5',effort:'high',picture:null,text:'先看遮挡，再补拍核对。'})
  const p=fake.lastParams
  assert.equal(p.model,'claude-opus-5-5');assert.deepEqual(p.output_config,{effort:'high'});assert.deepEqual(p.thinking,{type:'adaptive'})
  assert.ok(!('fallbacks' in p)&&!('betas' in p)&&!('temperature' in p));assert.ok(p.max_tokens>=8000)
  assert.equal(p.messages[0].content,'武汉现场赛演练，全部虚构。人数统计。');assert.match(p.system,/平安街区/)
  assert.ok(acc.usageLog().at(-1).output===900)
 })
 const expectFault=async(name,setup,reason,args={text:'例子'})=>step(name,async()=>{
  fake.set(setup)
  await assert.rejects(acc.stream(args),e=>{assert.equal(e.reason,reason);assert.ok(/[一-鿿]/.test(e.message));assert.ok(!e.message.includes(fakeKey));return true})
 })
 const sdk=fake.real
 const H=new Headers()
 await expectFault('wrong model is refused',{stream:()=>({...ok('x'),model:'claude-opus-5'})},'access')
 await expectFault('refusal gives a clear message',{stream:()=>({...ok(''),stop_reason:'refusal',content:[]})},'blocked')
 await expectFault('cut-off answer fails the check',{stream:()=>({...ok('半句'),stop_reason:'max_tokens'})},'format')
 await expectFault('empty answer fails the check',{stream:()=>ok('  ')},'format')
 await expectFault('bad key',{stream:()=>{throw new sdk.AuthenticationError(401,{type:'error',error:{type:'authentication_error',message:'invalid x-api-key'}},'invalid x-api-key',H)}},'login')
 await expectFault('credit used up (400)',{stream:()=>{throw new sdk.BadRequestError(400,{type:'error',error:{type:'invalid_request_error',message:'Your credit balance is too low to access the Anthropic API.'}},'credit balance too low',H)}},'balance')
 await expectFault('busy (429)',{stream:()=>{throw new sdk.RateLimitError(429,{type:'error',error:{type:'rate_limit_error',message:'Number of requests has exceeded your rate limit'}},'rate limit',H)}},'limit')
 await expectFault('overloaded (529)',{stream:()=>{throw sdk.APIError.generate(529,{type:'error',error:{type:'overloaded_error',message:'Overloaded'}},'Overloaded',H)}},'limit')
 await expectFault('model not available (404)',{stream:()=>{throw new sdk.NotFoundError(404,{type:'error',error:{type:'not_found_error',message:'model: claude-opus-5-5'}},'not found',H)}},'access')
 await expectFault('network down',{stream:()=>{throw new sdk.APIConnectionError({message:'Connection error.'})}},'network')
 await expectFault('sdk timeout',{stream:()=>{throw new sdk.APIConnectionTimeoutError()}},'timeout')
 await expectFault('drawing is not offered',{},'noimage',{draw:true,text:'画一张'})
 await step('caller deadline becomes timeout',async()=>{
  fake.set({stream:(p,o)=>new Promise((_,no)=>o.signal.addEventListener('abort',()=>no(new sdk.APIUserAbortError())))})
  await assert.rejects(acc.stream({text:'例子',signal:AbortSignal.timeout(50)}),e=>e.reason==='timeout')
 })
 await step('disconnect stops generation',async()=>{
  fake.set({stream:(p,o)=>new Promise((_,no)=>o.signal.addEventListener('abort',()=>no(new sdk.APIUserAbortError())))})
  const job=acc.stream({text:'例子'});setTimeout(acc.stopAll,30)
  await assert.rejects(job,e=>e.reason==='cancelled')
 })
 await step('missing key gives the setup hint',async()=>{
  process.env.ANTHROPIC_API_KEY='';fake.registry.key=''
  await assert.rejects(acc.stream({probe:true}),e=>e.reason==='missing'&&/ANTHROPIC_API_KEY/.test(e.message))
  assert.equal(acc.locate(),null)
  fake.registry.key=fakeKey
  fake.set({retrieve:async id=>({id})})
  assert.equal((await acc.stream({probe:true})).connected,true,'reads the user setting when the process has none')
  assert.match(acc.locate(),/ANTHROPIC_API_KEY/)
  process.env.ANTHROPIC_API_KEY=fakeKey
 })
}

// 本机页面：起一个子进程，按网页的方式调用 /state 和 /write。
function startCoach(mode){
 const child=cp.spawn(process.execPath,['-r',preload,'coach.cjs'],{cwd:dir,windowsHide:true,env:{...process.env,ANTHROPIC_API_KEY:fakeKey,HTTPS_PROXY:'',HTTP_PROXY:'',FAKE_MODE:mode,FN_DIAG:'1'},stdio:['ignore','pipe','pipe']})
 let log=''
 child.stderr.on('data',d=>{log+=d})
 return new Promise((ok,no)=>{
  child.stdout.once('data',d=>ok({child,url:String(d).trim(),log:()=>log}))
  child.once('exit',c=>no(Error('exit '+c+' '+log)))
 })
}
function call(url,route,body,extra={}){
 const u=new URL(url)
 return new Promise((ok,no)=>{
  const req=http.request({host:u.hostname,port:u.port,path:route,method:body===undefined?'GET':'POST',headers:{Host:u.host,Origin:'http://'+u.host,'X-Practice':'1','Content-Type':'application/json',...extra}},res=>{let s='';res.setEncoding('utf8');res.on('data',d=>s+=d);res.on('end',()=>ok({status:res.statusCode,text:s,json:()=>JSON.parse(s)}))})
  req.on('error',no);if(body!==undefined)req.write(JSON.stringify(body));req.end()
 })
}
async function page(){
 await step('page says Claude, not ChatGPT',async()=>{
  const {child,url}=await startCoach('ok')
  try{
   const html=(await call(url,'/')).text
   assert.match(html,/发给 Claude/);assert.ok(!/ChatGPT|Codex|6\.3/.test(html))
   const js=(await call(url,'/desk.js')).text
   assert.match(js,/Claude 已连接/)
  }finally{child.kill()}
 })
 await step('state then write returns the text',async()=>{
  const {child,url,log}=await startCoach('ok')
  try{
   assert.deepEqual((await call(url,'/state',{})).json(),{ready:true})
   const r=(await call(url,'/write',{t:2,m:1})).json()
   assert.equal(r.text,'替身回答：先核对姿态，再看持续时间。')
   assert.match(log(),/account ready claude-opus-5-5 high true/)
   assert.ok(!log().includes(fakeKey))
  }finally{child.kill()}
 })
 await step('errors reach the page in plain Chinese',async()=>{
  const {child,url}=await startCoach('nobalance')
  try{
   const s=(await call(url,'/state',{})).json()
   assert.equal(s.ready,false);assert.match(s.message,/额度已用完/)
  }finally{child.kill()}
 })
 await step('write before state is refused',async()=>{
  const {child,url}=await startCoach('ok')
  try{assert.equal((await call(url,'/write',{t:0,m:0})).status,403)}finally{child.kill()}
 })
 await step('foreign origin is refused',async()=>{
  const {child,url}=await startCoach('ok')
  try{assert.equal((await call(url,'/state',{},{Origin:'http://evil.example'})).status,403)}finally{child.kill()}
 })
}

;(async()=>{
 const alive=setInterval(()=>{},1000) // 超时计时器不占住进程，测试期间手动保活
 await inProcess()
 await page()
 const bad=results.filter(r=>!r[1])
 console.log(results.length-bad.length+'/'+results.length,'passed')
 clearInterval(alive)
 process.exitCode=bad.length?1:0
})()
