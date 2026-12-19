'use strict'
// Structured tickets only. Raw photos, text, account details and private annotations stay on the originating device.
module.exports=function handover({db,get,all,run,now,tx,ensure,limit}){
 db.exec(`
 CREATE TABLE IF NOT EXISTS duty_cases(
  id INTEGER PRIMARY KEY, ref TEXT UNIQUE NOT NULL, creator INTEGER NOT NULL REFERENCES users(id),
  owner INTEGER NOT NULL REFERENCES users(id), topic INTEGER NOT NULL, cam INTEGER NOT NULL,
  lane TEXT NOT NULL, observed INTEGER NOT NULL, created INTEGER NOT NULL, state INTEGER NOT NULL,
  accepted INTEGER NOT NULL DEFAULT 0, rev INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS duty_steps(
  id INTEGER PRIMARY KEY, ticket INTEGER NOT NULL REFERENCES duty_cases(id), seq INTEGER NOT NULL,
  actor INTEGER NOT NULL REFERENCES users(id), recipient INTEGER NOT NULL REFERENCES users(id),
  op TEXT NOT NULL, reason INTEGER NOT NULL, was INTEGER NOT NULL, next INTEGER NOT NULL, at INTEGER NOT NULL, UNIQUE(ticket,seq));
 CREATE INDEX IF NOT EXISTS duty_owner ON duty_cases(owner,creator);
 CREATE INDEX IF NOT EXISTS duty_step_ticket ON duty_steps(ticket,seq);`)
 const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max
 const fields=(b,allowed)=>ensure(Object.keys(b).every(k=>allowed.includes(k)),'仅支持交接代号，不接收图片或文字')
 const visible=(c,a)=>a.isOwner||a.u.id===c.creator||a.u.id===c.owner
 const error='交接已更新，请刷新后核对'
 function seat(id){
  ensure(integer(id,1,1e9)&&get('SELECT id FROM users WHERE id=? AND off=0',id),'席位不存在或已停用')
  return id
 }
 function list(a){
  const cases=a.isOwner?all('SELECT * FROM duty_cases ORDER BY id DESC'):
   all('SELECT * FROM duty_cases WHERE creator=? OR owner=? ORDER BY id DESC',a.u.id,a.u.id)
  const items=new Map(cases.map(c=>[c.id,{...c,steps:[]}]))
  for(const s of all(`SELECT s.* FROM duty_steps s JOIN duty_cases c ON s.ticket=c.id
   WHERE (?=1 OR c.owner=? OR c.creator=?) ORDER BY s.id`,Number(a.isOwner),a.u.id,a.u.id))items.get(s.ticket)?.steps.push(s)
  return {uid:a.u.id,seats:all('SELECT id,display FROM users WHERE off=0 ORDER BY id'),items:[...items.values()],time:now()}
 }
 function change(a,b){
  const actor=a.u.id
  ensure(b.uid===actor,'当前席位已切换，请重新登录',409)
  ensure(typeof b.ref==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(b.ref))
  const c=get('SELECT * FROM duty_cases WHERE ref=?',b.ref)
  const time=now()
  if(b.op==='share'){
   fields(b,['uid','op','ref','owner','topic','cam','lane','observed'])
   ensure(integer(b.topic,1,9)&&integer(b.cam,0,3)&&['field','demo'].includes(b.lane))
   ensure(integer(b.observed,0,864000000000000))
   if(c){
    ensure(c.creator===actor&&c.topic===b.topic&&c.cam===b.cam&&c.lane===b.lane&&c.observed===b.observed,error,409)
    return
   }
   const recipient=seat(b.owner)
   const {lastInsertRowid}=run('INSERT INTO duty_cases(ref,creator,owner,topic,cam,lane,observed,created,state,rev) VALUES(?,?,?,?,?,?,?,?,1,1)',
    b.ref,actor,recipient,b.topic,b.cam,b.lane,b.observed,time)
   run('INSERT INTO duty_steps(ticket,seq,actor,recipient,op,reason,was,next,at) VALUES(?,1,?,?,?,0,1,1,?)',lastInsertRowid,actor,recipient,'share',time)
   return
  }
  fields(b,['uid','op','ref','rev','owner','reason'])
  ensure(c&&visible(c,a),'未找到交接',404)
  ensure(integer(b.rev,1,1e9)&&c.rev===b.rev,error,409)
  const mine=actor===c.owner,supervisor=actor===c.creator||a.isOwner
  let next=c.state,recipient=c.owner,accepted=c.accepted
  const reason=b.reason??0
  ensure(integer(reason,0,6))
  switch(b.op){
   case 'sign':ensure(mine&&next===1&&!accepted&&reason===0,error,409);accepted=1;break
   case 'pass':
    ensure((mine||supervisor)&&next===1&&reason===0,error,409)
    recipient=seat(b.owner);ensure(recipient!==c.owner,'请选择其他席位');accepted=0;break
   case 'close':
    ensure(mine&&next===1&&accepted,error,409);ensure([1,2,3].includes(reason),'请选择处置记录');next=3;break
   case 'return':
    ensure((mine||supervisor)&&next===1&&reason===4,error,409)
    recipient=seat(c.creator);next=0;accepted=0;break
   case 'reopen':
    ensure(supervisor&&next>=2&&reason===5,error,409)
    recipient=seat(c.creator);next=0;accepted=0;break
   case 'confirm':case 'dismiss':
    ensure(actor===c.creator&&next===0&&reason===6,error,409)
    next=b.op==='dismiss'?2:1;accepted=0;break
   default:ensure(false,'未知交接操作')
  }
  ensure(run('UPDATE duty_cases SET state=?,owner=?,accepted=?,rev=rev+1 WHERE id=? AND rev=?',next,recipient,accepted,c.id,c.rev).changes===1,error,409)
  run('INSERT INTO duty_steps(ticket,seq,actor,recipient,op,reason,was,next,at) VALUES(?,?,?,?,?,?,?,?,?)',c.id,c.rev+1,actor,recipient,b.op,reason,c.state,next,time)
 }
 return function duty(a,b,read){
  ensure(a.u,'请先登录',401)
  limit('shift:'+a.u.id,180,60000)
  if(!read)tx(()=>change(a,b))
  return list(a)
 }
}
