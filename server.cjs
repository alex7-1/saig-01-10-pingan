'use strict'
const {DatabaseSync}=require('node:sqlite'),http=require('node:http'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),{promisify}=require('node:util')
process.umask(0o077)
const root=process.env.STREET_DATA||path.resolve('data'),origin=process.env.STREET_ORIGIN||'https://js-sfhy.com',port=Number(process.env.STREET_PORT||8841)
const db=new DatabaseSync(path.join(root,'office.sqlite'))
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,account TEXT UNIQUE NOT NULL,display TEXT NOT NULL,pw TEXT NOT NULL,vault TEXT NOT NULL,off INTEGER DEFAULT 0,created INTEGER,last INTEGER);
CREATE TABLE IF NOT EXISTS private_owner(uid INTEGER PRIMARY KEY REFERENCES users(id),proof TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS control(id INTEGER PRIMARY KEY CHECK(id=1),owner INTEGER NOT NULL REFERENCES users(id),editor INTEGER NOT NULL REFERENCES users(id),version INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS session(id TEXT PRIMARY KEY,uid INTEGER REFERENCES users(id),expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS invitations(digest TEXT PRIMARY KEY,account TEXT NOT NULL,display TEXT NOT NULL,expires INTEGER NOT NULL,uid INTEGER DEFAULT NULL);
CREATE TABLE IF NOT EXISTS issues(id INTEGER PRIMARY KEY,author TEXT NOT NULL,authorName TEXT NOT NULL,location TEXT NOT NULL,body TEXT NOT NULL,state INTEGER DEFAULT 0,created INTEGER,updated INTEGER);
CREATE TABLE IF NOT EXISTS replies(id INTEGER PRIMARY KEY,issue INTEGER REFERENCES issues(id),author TEXT NOT NULL,body TEXT NOT NULL,created INTEGER,state INTEGER,choices TEXT);
CREATE TABLE IF NOT EXISTS preferences(k TEXT PRIMARY KEY,content TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY,actor TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,created INTEGER,prev TEXT,next TEXT);
CREATE INDEX IF NOT EXISTS byauthor ON issues(author,updated); CREATE INDEX IF NOT EXISTS reply ON replies(issue);
`)
const get=(sql,...args)=>db.prepare(sql).get(...args),all=(sql,...args)=>db.prepare(sql).all(...args),run=(sql,...args)=>db.prepare(sql).run(...args)
const rnd=()=>crypto.randomBytes(32).toString('hex'),hash=s=>crypto.createHash('sha256').update(s).digest('hex'),now=Date.now
const fail=(code,msg)=>{throw Object.assign(new Error(msg),{http:code})}
const ensure=(ok,msg='内容不合要求',code=400)=>{if(!ok)fail(code,msg)}
const word=(s,max=60,min=1)=>{ensure(typeof s==='string'&&s.trim().length>=min&&s.trim().length<=max&&!/[\u0000-\u0008\u000b-\u001f]/.test(s),'请核对填写内容');return s.trim()}
function compact(s,max=20,min=1){s=word(s,max,min);ensure(/^[\p{L}\p{N} _·（）()／、－\-]+$/u.test(s),'名称请用汉字、字母或数字');return s}
function acct(x){const a=compact(x,24,2).toLowerCase();ensure(/^[\p{L}\p{N}_-]+$/u.test(a),'账号不可包含空格');return a}
const scrypt=promisify(crypto.scrypt)
async function password(s,salt=rnd()){
 ensure(typeof s==='string'&&s.length>=10&&s.length<=128&&s.trim().length>=10,'口令至少 10 位')
 const raw=await scrypt(s,salt,64,{N:32768,r:8,p:2,maxmem:96*1024*1024})
 return salt+':'+raw.toString('hex')
}
// Only for the original owner's private sign-in. Never publish or audit the typed login.
async function personalIdentity(login){
 const x=get('SELECT p.uid,p.proof FROM private_owner p JOIN control c ON c.owner=p.uid')
 if(!x)return null
 const proof=await password('owner-login:'+login,x.proof.split(':')[0])
 return crypto.timingSafeEqual(Buffer.from(proof),Buffer.from(x.proof))?x.uid:null
}
function tx(fn){db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}
const rates=new Map()
function limit(k,max,time){let t=rates.get(k);if(!t||t.end<now()){t={n:0,end:now()+time};rates.set(k,t)}ensure(++t.n<=max,'操作较多，请稍后再试',429)}
function auth(req){
 const s=(req.headers.cookie||'').match(/(?:^|; *)streetacct=([0-9a-f]{64})(?:;|$)/)?.[1]||''
 const id=hash(s),u=s&&get('SELECT u.* FROM session s JOIN users u ON s.uid=u.id WHERE s.id=? AND s.expires>? AND u.off=0',id,now())
 const anon=(req.headers.cookie||'').match(/(?:^|; *)streetvisitor=([0-9a-f]{64})(?:;|$)/)?.[1]
 const c=get('SELECT * FROM control')
 const a={u,id,visitor:anon,who:u?'u'+u.id:anon?'g'+hash(anon):null,name:u?.display||'体验用户',isOwner:!!u&&c?.owner===u.id,edit:!!u&&c?.editor===u.id,version:c?.version||0}
 return a
}
function cookie(res,key,val,age){res.setHeader('Set-Cookie',key+'='+val+'; HttpOnly; Path=/saig/street/; SameSite=Strict; Max-Age='+age+(origin.startsWith('https:')?'; Secure':''))}
function session(a,res,id){
 const v=rnd()
 run('DELETE FROM session WHERE id=? OR expires<=?',a.id,now())
 run('INSERT INTO session VALUES(?,?,?)',hash(v),id,now()+43200000)
 run('UPDATE users SET last=? WHERE id=?',now(),id)
 cookie(res,'streetacct',v,43200)
 return {ok:true}
}
function log(a,action,target,prev=null,next=null){run('INSERT INTO activity(actor,action,target,created,prev,next) VALUES(?,?,?,?,?,?)',a.name,action,String(target),now(),prev,next)}
function profile(a){
 const u=a.u
 return {person:u?{id:u.id,login:u.account,name:u.display,admin:a.isOwner,edit:a.edit,key:u.vault}:null,version:a.version,prefs:Object.fromEntries(all('SELECT * FROM preferences').map(r=>[r.k,JSON.parse(r.content)]))}
}
function location(input){
 ensure(input&&typeof input==='object')
 const v={tab:Number(input.tab),label:word(input.label,70),anchor:word(input.anchor,96),area:word(input.area,48),sample:'',cam:-1,n:0,no:0,date:''}
 ensure(Number.isInteger(v.tab)&&v.tab>=1&&v.tab<=16&&/^[A-Za-z0-9_./:-]{1,96}$/.test(v.anchor))
 if(typeof input.sample==='string'&&/^[a-z]\d{1,3}$/.test(input.sample))v.sample=input.sample
 if(Number.isInteger(input.cam)&&input.cam>=0&&input.cam<4)v.cam=input.cam
 if(Number.isInteger(input.n)&&input.n>=1&&input.n<=9)v.n=input.n
 if(Number.isInteger(input.no)&&input.no>0&&input.no<=1e7)v.no=input.no
 if(/^\d{4}-\d{2}-\d{2}$/.test(input.date))v.date=input.date
 return v
}
function validate(k,x){
 ensure(/^(name\.(?:[1-9]|1[0-2])|point\.[0-3]|word\.[a-zA-Z0-9_.:-]{1,75}|theme|params\.[0-3]|status\.[1-9])$/.test(k),'该区域请用反馈说明改法')
 if(x===null)return
 if(k==='theme'){ensure(['blue','navy','azure'].includes(x));return}
 if(k.startsWith('status.')){ensure(['开放','维护'].includes(x));return}
 if(k.startsWith('params.')){
  ensure(x&&typeof x==='object'&&!Array.isArray(x))
  const keys=['area','gate','span','speed','rise','period','dwell','min','down','linger']
  ensure(Object.keys(x).length===keys.length+1&&keys.every(t=>Number.isFinite(x[t])&&x[t]>0&&x[t]<=100000)&&x.gate<100&&Number.isInteger(x.min)&&Number.isInteger(x.rise),'请核对预警参数')
  ensure(Array.isArray(x.limits)&&x.limits.length===3&&x.limits.every((v,i)=>Number.isFinite(v)&&v>0&&v<=999&&(!i||x.limits[i-1]<v)),'分级阈值必须递增')
  return
 }
 compact(x,k.startsWith('word.')?18:8)
}
function ownIssue(a,id){
 const r=get('SELECT * FROM issues WHERE id=?',Number(id))
 ensure(r&&(a.isOwner||a.edit||r.author===a.who),'无法查看该问题',403)
 return r
}
const duty=require('./handover.cjs')({db,get,all,run,now,tx,ensure,limit})
async function route(req,res,url,b){
 const a=auth(req),ip=req.headers['x-real-ip']||'local',getOnly=req.method==='GET'
 const requireOwner=()=>ensure(a.isOwner,'仅管理员可管理账号',403)
 const requireEdit=()=>ensure(a.edit,'只有当前获授权的人能修改',403)
 const requireLogin=()=>ensure(a.u,'请先登录',401)
  if(!getOnly&&url==='/ttlooks'){
    if(!a.who)return {denied:true}
    const seats={}
    if(a.isOwner)for(const m of all('SELECT id FROM users'))seats['u'+m.id]='u'+m.id
    for(const t of all('SELECT id,author FROM issues WHERE author=? OR ?=1',a.who,Number(a.isOwner||a.edit)))seats['q'+t.id]=t.author
    if(Number.isSafeInteger(b.issue)&&b.issue>0){
      const row=ownIssue(a,b.issue)
      const names=new Map()
      for(const m of all('SELECT id,display FROM users'))names.set(m.display,names.has(m.display)?null:'u'+m.id)
      all('SELECT author FROM replies WHERE issue=? ORDER BY id',row.id).forEach((m,i)=>{
        const id=names.get(m.author)
        if(id)seats['q'+row.id+'r'+(i+1)]=id
      })
    }
    const ttLooks=require('/opt/saig-tuntun/v3/people.cjs');
    return ttLooks('peace',a.who,seats,b.look)
  }
 if(url==='/handover')return duty(a,b,getOnly)
 if(getOnly){
 if(url==='/session'){
  if(!a.visitor)cookie(res,'streetvisitor',rnd(),2592000)
  return profile(a)
 }
 if(url==='/health'){
  const ready=!!get("SELECT 1 AS ok")?.ok
  return {time:now(),db:ready,groups:['账号管理','权限分配','问题反馈','界面设置','操作记录'],count:a.who?get('SELECT COUNT(*) AS n FROM issues WHERE state<3 AND (author=? OR ?=1)',a.who,Number(a.edit||a.isOwner)).n:0}
 }
 if(url==='/accounts'){
  requireOwner()
  const c=get('SELECT * FROM control')
  return {owner:c.owner,editor:c.editor,accounts:all('SELECT id,account,display,off,created,last FROM users ORDER BY id'),pending:all('SELECT account,display,expires,uid FROM invitations WHERE expires>? ORDER BY expires DESC',now())}
 }
 if(url==='/issues'){
  if(!a.who)return []
  return all('SELECT id,authorName,location,body,state,created,updated FROM issues WHERE author=? OR ?=1 ORDER BY updated DESC,id DESC',a.who,Number(a.isOwner||a.edit)).map(x=>({...x,location:JSON.parse(x.location)}))
 }
 if(/^\/issues\/\d+$/.test(url)){
  const row=ownIssue(a,url.slice(8))
  return {id:row.id,authorName:row.authorName,location:JSON.parse(row.location),state:row.state,body:row.body,created:row.created,updated:row.updated,conversation:all('SELECT author,body,created,state,choices FROM replies WHERE issue=? ORDER BY id',row.id).map(v=>({...v,choices:JSON.parse(v.choices||'[]')}))}
 }
 if(url==='/audit'){
  ensure(a.edit||a.isOwner,'无管理权限',403)
  return all('SELECT id,actor,action,target,created,prev,next FROM activity ORDER BY id DESC LIMIT 150')
 }
 fail(404,'未找到该页面')
 }
 if(['/login','/claim','/password'].includes(url))limit('account:'+ip,24,300000)
 if(url==='/claim'){
  const key=word(b.code,100,40),digest=hash(key),bootstrap=process.env.STREET_BOOT
  const admin=!!bootstrap&&digest===bootstrap&&!get('SELECT * FROM control')
  const invite=get('SELECT * FROM invitations WHERE digest=? AND expires>?',digest,now())
  ensure(admin||invite,'邀请无效或已用过',403)
  const login=admin?acct(b.account):invite.account,display=admin?compact(b.display,16):invite.display
  const proof=admin&&b.privateOwner===true?await password('owner-login:'+login):null
  const account=proof?'主管_'+rnd().slice(0,12):login
  if(!admin)ensure(!(await personalIdentity(account)),'账号不可用',409)
  const pw=await password(b.password)
  return tx(()=>{
   if(admin)ensure(!get('SELECT * FROM control'),'管理员已开通',409)
   else ensure(run('DELETE FROM invitations WHERE digest=? AND expires>?',digest,now()).changes===1,'邀请已失效',409)
   let id=invite?.uid
   if(id){run('UPDATE users SET pw=? WHERE id=? AND off=0',pw,id);ensure(get('SELECT id FROM users WHERE id=? AND off=0',id),'该账号已停用',403);run('DELETE FROM session WHERE uid=?',id)}
   else{
    ensure(!get('SELECT id FROM users WHERE account=?',account),'该账号已存在',409)
    id=run('INSERT INTO users(account,display,pw,vault,created) VALUES(?,?,?,?,?)',account,display,pw,rnd(),now()).lastInsertRowid
    if(proof)run('INSERT INTO private_owner(uid,proof) VALUES(?,?)',id,proof)
    if(admin)run('INSERT INTO control(id,owner,editor) VALUES(1,?,?)',id,id)
   }
   log({name:display},admin?'开通管理':invite?.uid?'重置口令':'开通账号',account)
   return session(a,res,id)
  })
 }
 if(url==='/login'){
  const account=acct(b.account),owner=await personalIdentity(account)
  const u=owner?get('SELECT * FROM users WHERE id=? AND off=0',owner):get('SELECT * FROM users WHERE account=? AND off=0 AND id NOT IN(SELECT uid FROM private_owner)',account)
  const pwd=await password(b.password,u?.pw.split(':')[0]||rnd())
  ensure(u&&crypto.timingSafeEqual(Buffer.from(pwd),Buffer.from(u.pw))&&get('SELECT id FROM users WHERE id=? AND off=0 AND pw=?',u.id,u.pw),'账号或口令不对，或账号已停用',401)
  return session(a,res,u.id)
 }
 if(url==='/logout'){run('DELETE FROM session WHERE id=?',a.id);cookie(res,'streetacct','',0);return {ok:true}}
 if(url==='/password'){
  requireLogin()
  const check=await password(b.current,a.u.pw.split(':')[0])
  ensure(crypto.timingSafeEqual(Buffer.from(check),Buffer.from(a.u.pw)),'原口令不对')
  const pw=await password(b.password)
  return tx(()=>{ensure(run('UPDATE users SET pw=? WHERE id=? AND off=0 AND pw=?',pw,a.u.id,a.u.pw).changes===1,'请重新登录');run('DELETE FROM session WHERE uid=?',a.u.id);log(a,'修改口令',a.u.account);return session(a,res,a.u.id)})
 }
 if(url==='/accounts'){
  requireOwner()
  if(['invite','cancel'].includes(b.action))ensure(!(await personalIdentity(acct(b.account))),'账号不可用',409)
  return tx(()=>{
   const op=b.action,id=Number(b.id),target=Number.isSafeInteger(id)?get('SELECT * FROM users WHERE id=?',id):null
   if(op==='cancel'){
    const account=acct(b.account);run('DELETE FROM invitations WHERE account=?',account);log(a,'撤销邀请',account);return {ok:true}
   }
   if(op==='invite'||op==='reset'){
    const reset=op==='reset'
    if(reset)ensure(target&&!target.off&&target.id!==a.u.id,'无法重置此账号')
    const account=reset?target.account:acct(b.account),display=reset?target.display:compact(b.display,16)
    if(!reset)ensure(!get('SELECT id FROM users WHERE account=?',account),'账号已存在')
    const code=rnd()
    run('DELETE FROM invitations WHERE account=? OR expires<=?',account,now())
    run('INSERT INTO invitations VALUES(?,?,?,?,?)',hash(code),account,display,now()+24*3600000,reset?id:null)
    log(a,reset?'发起重置':'邀请成员',account)
    return {code,account,gate:process.env.STREET_GATE||''}
   }
   ensure(target,'账号不存在',404)
   if(op==='grant'){
    ensure(!target.off,'请先启用该账号')
    const c=get('SELECT * FROM control')
    ensure(c.editor===b.previous,'授权已变化，请刷新后再试',409)
    run('UPDATE control SET editor=?,version=version+1 WHERE id=1',id)
    log(a,'转交修改权',target.account,String(c.editor),String(id))
   }else if(op==='disable'||op==='enable'){
    ensure(id!==a.u.id,'不能停用管理员')
    if(op==='disable')run('UPDATE control SET editor=owner,version=version+1 WHERE editor=?',id)
    run('UPDATE users SET off=? WHERE id=?',Number(op==='disable'),id)
    run('DELETE FROM session WHERE uid=?',id);run('DELETE FROM invitations WHERE uid=?',id)
    log(a,op==='disable'?'停用账号':'启用账号',target.account)
   }else if(op==='rename'){
    const label=compact(b.display,16);run('UPDATE users SET display=? WHERE id=?',label,id)
    log(a,'修改姓名',target.account,target.display,label)
   }else fail(400,'不支持此操作')
   return {ok:true}
  })
 }
 if(url==='/issues'){
  ensure(a.who,'请刷新后再提交',401);limit('submit:'+ip,60,3600000)
  const loc=location(b.location),text=word(b.text,1200)
  const id=run('INSERT INTO issues(author,authorName,location,body,created,updated) VALUES(?,?,?,?,?,?)',a.who,a.name,JSON.stringify(loc),text,now(),now()).lastInsertRowid
  return {id}
 }
 if(url==='/reply'){
  ensure(a.who,'请先登录',401);limit('reply:'+ip,130,3600000)
  const q=ownIssue(a,b.id),state=b.state??q.state
  ensure(Number.isInteger(state)&&state>=0&&state<=4)
  if(b.state!=null||b.choices?.length)requireEdit()
  const opts=Array.isArray(b.choices)?b.choices.slice(0,4).map(v=>word(v,55)):[]
  const text=word(b.text,1200)
  return tx(()=>{run('INSERT INTO replies(issue,author,body,created,state,choices) VALUES(?,?,?,?,?,?)',q.id,a.name,text,now(),state,JSON.stringify(opts));run('UPDATE issues SET state=?,updated=? WHERE id=?',state,now(),q.id);if(state!==q.state)log(a,'更新反馈','#'+q.id,String(q.state),String(state));return {id:q.id}})
 }
 if(url==='/settings'){
  requireEdit()
  const k=word(b.key,80),v=b.value;validate(k,v)
  ensure(b.version===a.version,'内容已变化，请刷新后再保存',409)
  return tx(()=>{
   const old=get('SELECT content FROM preferences WHERE k=?',k)?.content||'null',next=JSON.stringify(v)
   if(v===null)run('DELETE FROM preferences WHERE k=?',k)
   else run('INSERT OR REPLACE INTO preferences VALUES(?,?)',k,next)
   run('UPDATE control SET version=version+1')
   log(a,'修改设置',k,old,next)
   if(b.issue){
    const r=ownIssue(a,b.issue)
    const comment=word(b.note||'已更新该处设置，请复查。',300)
    run('INSERT INTO replies(issue,author,body,created,state) VALUES(?,?,?,?,?)',r.id,a.name,comment,now(),3)
    run('UPDATE issues SET state=3,updated=? WHERE id=?',now(),r.id)
   }
   return {ok:true}
  })
 }
 fail(404,'找不到操作')
}
const server=http.createServer(async(req,res)=>{
 res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff')
 try{
  ensure(req.method==='POST'||req.method==='GET','不支持此方法',405)
  ensure(req.headers['x-street']==='desk-v2','请求不完整',403)
  let b={}
  if(req.method==='POST'){
   ensure(req.headers.origin===origin&&req.headers['content-type']?.startsWith('application/json'),'访问来源不符',403)
   let size=0,chunks=[]
   for await(const chunk of req){size+=chunk.length;ensure(size<=12288,'内容过长',413);chunks.push(chunk)}
   try{b=JSON.parse(Buffer.concat(chunks).toString())}catch{fail(400,'格式不正确')}
   ensure(b&&typeof b==='object'&&!Array.isArray(b))
  }
  const data=await route(req,res,req.url,b);res.end(JSON.stringify(data))
 }catch(e){res.statusCode=e.http||500;res.end(JSON.stringify({error:e.http?e.message:'暂时无法完成，请稍后重试'}))}
})
server.requestTimeout=12000
server.listen(port,'127.0.0.1')
setInterval(()=>{for(const [k,t] of rates)if(t.end<now())rates.delete(k);run('DELETE FROM session WHERE expires<?',now());run('DELETE FROM invitations WHERE expires<?',now())},3600000).unref()

