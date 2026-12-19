'use strict';
let D=fresh(),locker=null,activeName='',readiness,runTask=false,saving=Promise.resolve();
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uid=()=>crypto.randomUUID(),byId=id=>D.frames.find(f=>f.id===id)||(typeof Shift!=='undefined'?Shift.placeholder(id):undefined),getPic=f=>f.sample?SAMPLES[f.sample]:f.src;
function store(op,key,data){
 return new Promise((resolve,reject)=>{
 const req=indexedDB.open('street-web-1-'+EDITION,1);
 req.onupgradeneeded=()=>req.result.createObjectStore('accounts');
 req.onerror=()=>reject(Error('设备不支持本地存储'));
 req.onsuccess=()=>{
 const db=req.result,tx=db.transaction('accounts',op==='get'?'readonly':'readwrite'),s=tx.objectStore('accounts');
 const res=op==='get'?s.get(key):op==='add'?s.add(data,key):s.put(data,key);
 tx.oncomplete=()=>{db.close();resolve(res.result)};tx.onabort=()=>{db.close();reject(Error('保存失败，请检查空间或席位是否重复'))}
 }
 })
}
async function unlock(key,secret,create,initial=null){
 const row=await store('get',key);
 if(!!row===create)throw Error(create?'席位已存在':'席位或口令不对');
 const salt=row?.salt||crypto.getRandomValues(new Uint8Array(16)),u=new TextEncoder(),sub=crypto.subtle;
 const raw=await sub.importKey('raw',u.encode(secret),'PBKDF2',false,['deriveKey']);
 const aes=await sub.deriveKey({name:'PBKDF2',salt,hash:'SHA-256',iterations:600000},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 let state=initial||fresh();
 if(row)try{state=JSON.parse(new TextDecoder().decode(await sub.decrypt({name:'AES-GCM',iv:row.iv},aes,row.data)))}catch{throw Error('席位或口令不对')}
 locker={key,aes,salt,version:row?.version||0};activeName=key;D=state;
 if(create)await persist(true)
}
async function persist(create=false){
 if(!locker)return;
 const l=locker,raw=JSON.stringify(D);
 const task=async()=>{
 const iv=crypto.getRandomValues(new Uint8Array(12)),data=await crypto.subtle.encrypt({name:'AES-GCM',iv},l.aes,new TextEncoder().encode(raw));
 const write=async()=>{
 if(!create&&(await store('get',l.key))?.version!==l.version)throw Error('其他窗口已更新，请重新登录');
 await store(create?'add':'put',l.key,{salt:l.salt,iv,data,version:l.version+1});l.version++
 };
 return navigator.locks?navigator.locks.request('save-'+l.key,write):write()
 };
 saving=saving.catch(()=>{}).then(task);return saving
}
const decode=async src=>{let im=new Image();im.src=src;await im.decode();return im};
async function fileData(file){
 if(!file?.size)throw Error('图片为空，请重新选择');
 if(file.size>16*1024*1024)throw Error('图片太大，请选 16 兆以内的照片');
 let bytes;
 try{bytes=new Uint8Array(await file.arrayBuffer())}catch{throw Error('图片读取失败，请重新选择')}
 const text=(at,n)=>String.fromCharCode(...bytes.subarray(at,at+n)),view=new DataView(bytes.buffer);
 const damaged=()=>Error('图片已损坏，请重新保存或截图');
 const animated=()=>Error('这是动图，请改选照片或截图');
 let type='';
 // Mobile albums may omit or mislabel MIME types. Inspect the bytes, then
 // decode a Blob with the detected type. Never infer format from a filename.
 if(text(0,3)==='\xff\xd8\xff')type='image/jpeg';
 else if(text(0,8)==='\x89PNG\r\n\x1a\n'){
  type='image/png';let end=false;
  for(let at=8;at+12<=bytes.length;){
   const size=view.getUint32(at),kind=text(at+4,4);
   if(size>bytes.length-at-12)throw damaged();
   if(kind==='acTL')throw animated();
   if(kind==='IEND'){end=true;break}
   at+=size+12;
  }
  if(!end)throw damaged();
 }else if(text(0,4)==='RIFF'&&text(8,4)==='WEBP'){
  type='image/webp';
  const end=view.getUint32(4,true)+8;
  if(end>bytes.length)throw damaged();
  for(let at=12;at+8<=end;){
   const size=view.getUint32(at+4,true),kind=text(at,4);
   if(size>end-at-8)throw damaged();
   if(kind==='ANIM'||kind==='ANMF'||kind==='VP8X'&&size>0&&(bytes[at+8]&2))throw animated();
   at+=8+size+(size%2);
  }
 }else if(text(0,2)==='BM')type='image/bmp';
 else if(text(4,4)==='ftyp'&&bytes.length>=16){
  const end=view.getUint32(0),brands=[text(8,4)];
  if(end<16||end>bytes.length)throw damaged();
  for(let at=16;at+4<=end;at+=4)brands.push(text(at,4));
  if(brands.some(x=>['avis','msf1','hevc','hevx'].includes(x)))throw animated();
  if(brands.includes('avif'))type='image/avif';
  else if(brands.some(x=>['heic','heix','mif1'].includes(x)))type='image/heic';
  else throw Error('这是视频或不支持的格式，请改选照片或截图');
 }
 if(!type)throw Error('此格式暂不支持，请改选照片或截图');
 const src=await new Promise((resolve,reject)=>{
  const r=new FileReader();r.onload=()=>resolve(r.result);
  r.onerror=()=>reject(Error('图片读取失败，请重新选择'));
  r.readAsDataURL(new Blob([bytes],{type}));
 });
 try{await decode(src)}catch{throw Error('这张图片无法读取，请重新保存或截图')}
 return src;
}
function modelReady(){return readiness??=(async()=>{
 if(EDITION===10)return;
 try{await startBrowser()}catch(err){readiness=null;throw err}
})()}
function startAt(h){return Date.parse(day(Date.now())+'T'+h+':00+08:00')}
const ids=(letter,n,offset=1)=>Array.from({length:n},(_,i)=>letter+(i+offset));
const runs=[
 [1,'街区客流',['p1','p2','p3'],0,'09:00',0],
 [5,'步道连续图',ids('g',6),1,'10:00',60],
 [2,'人车混行',['a9','a10'],3,'11:10',0],
 [2,'骑行过线',ids('b',8),3,'11:15',.5],
 [3,'倒地计时',ids('s',4),2,'11:20',4],
 [3,'日常动作',['a2','a12'],1,'11:30',0],
 [4,'冲突前后',ids('f',16),1,'12:00',1],
 [4,'正常互动',['a4'],2,'12:05',0],
 [6,'长条物品',['a5','a6'],0,'12:30',0],
 [8,'持续遮面',ids('s',4,13),3,'13:40',5],
 [8,'大件与口罩',['a8','a11'],3,'14:00',0],
 [7,'四点追溯',ids('a',4,13),0,'15:05',0],
 [9,'倒地图库',['a1'],0,'16:00',0],
 [9,'街景图库',['a2','a4','a5','a6','a8','a9','a10','a11','a12'],0,'16:00',0]
];
const applicable=r=>!EDITION?r[0]!==9||r[2].length===1:EDITION===r[0]||[1,5].includes(EDITION)&&[1,5].includes(r[0])||[7,9].includes(EDITION)&&[7,9].includes(r[0]);
function demoPlan(rows){
 let plan=[];
 for(const [n,title,keys,cam,hh,dt] of rows){
 const batch=uid();
 keys.forEach((sample,i)=>plan.push({sample,source:n,title,libraryOnly:n===9,cam:n===7?i:n===9?i%4:cam,t:startAt(hh)+i*(n===7?180:dt||25)*1000,dt,batch:dt?batch:uid()}))
 }
 return plan
}
function addColours(im,boxes,m){
    const best={};
    for(const b of boxes.filter(b=>[0,1,2,24,28].includes(b.cls)).slice(0,40)){
     const r=rect(b),dh=b.b-b.t,dw=b.r-b.l;
     const obj=({0:'上衣',1:'自行车',2:'汽车',24:'背包',28:'行李箱'})[b.cls];
     const region=b.cls===0?[b.l+dw*.16,b.t+.28*dh,b.r-.16*dw,b.t+.57*dh]:r;
     Detector.hist(im,region).forEach((v,j)=>{
       if(!v)return;
       const R=j>>4,G=j>>2&3,B=j&3;
       const label=R===G&&G===B?['黑','灰','灰','白'][R]:R>G&&R>B?(G===2&&B<2?'橙':B===2?'粉':'红'):G===R&&R>B?'黄':G>R&&G>B?'绿':B>R&&B>G?'蓝':'';
       if(!label)return;
       const key=label+obj;best[key]=Math.max(best[key]||0,v/1536)
     })
    }
    for(const [k,v] of Object.entries(best))if(m[k])m[k]+=Math.min(3.5,7*v)
}
async function readBatch(plan){
 if(!plan.length)return;
 let prepared=false;
 const temp=[];
 let originalSize=null
 for(const [i,a] of plan.entries()){
  if(a.sample){
   const f=previous(a);f.m={...f.m,...searchExtras[a.sample]};temp.push(f);continue
  }
  progress(a.online?'本站识别':'本机识别',i+1,plan.length);
  await new Promise(r=>requestAnimationFrame(r));
  const before=performance.now(),src=a.sample?SAMPLES[a.sample]:await fileData(a.file),im=await decode(src);
  if(im.width*im.height>16e6||Math.min(im.width,im.height)<32||Math.max(im.width,im.height)>8192)throw Error('图片尺寸超限');
  // Compare decoded originals before reducing the canvas for inference.
  if(originalSize?.batch===a.batch&&(originalSize.w!==im.width||originalSize.h!==im.height))throw Error('连续图尺寸不一致');
  originalSize={batch:a.batch,w:im.width,h:im.height}
  if(!prepared){deskCancel=false;await IntegratedVision.ready(plan.every(a=>a.online));prepared=true}
  const image=document.createElement('canvas'),scale=Math.min(1,1820/Math.max(im.width,im.height))
  image.width=Math.round(im.width*scale);image.height=Math.round(im.height*scale)
  image.getContext('2d').drawImage(im,0,0,image.width,image.height)
  let f
  try{
   const rules=D.prefs[a.cam]
   const {scene,j}=await IntegratedVision.inspect(image,a.online,()=>true,!!rules?.mask&&liveUnit(8)&&within(a.t,rules.start,rules.end))
   f={...a,...scene,id:uid(),src:image.toDataURL('image/jpeg',.91),countBoxes:j.boxes,joint:IntegratedVision.summary(j),precise:j.dense,dt:a.dt}
   delete f.file
   f.ms=Math.round(performance.now()-before)
  }finally{image.width=image.height=1}
  temp.push(f)
 }
 const rollback=[D.frames.length,D.events.length,D.next];
 try{
 D.frames.push(...temp);
 for(const batch of new Set(temp.map(f=>f.batch)))ingest(batch);
 await persist()
 }catch(err){D.frames.length=rollback[0];D.events.splice(0,D.events.length-rollback[1]);D.next=rollback[2];throw err}
 Casebook.show(temp[0]);
 if(plan.some(x=>!x.sample))flashNotice(D.events.slice(0,D.events.length-rollback[1]));
 return temp
}
function mock(){
 const keys=['p3','a9','a1','f8','g5','a5','a13','a8','a14'];
 keys.forEach((sample,i)=>{
 const f={sample,id:uid(),source:i+1,cam:i%4,batch:uid(),title:'模拟提示',dt:0,t:startAt('09:00')+i*1050000,boxes:[],vec:[],m:{}};
 D.frames.push(f);record(i+1,f,['客流密度偏高','车辆在步行区','疑似持续倒地','疑似肢体冲突','人数短时上升','疑似长刀类物品','外观检索候选','疑似超大包裹','文字检索候选'][i],[f.id])
 })
}
function download(name,data,type='text/plain;charset=utf-8'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
async function savePic(f){
 const im=await decode(getPic(f)),c=document.createElement('canvas');c.width=im.width;c.height=im.height;
 const g=c.getContext('2d');g.drawImage(im,0,0);
 if(f.sample||f.exTrial){
 const px=Math.max(12,Math.round(c.width/50));g.font=px+'px Microsoft YaHei';g.fillStyle='#0b2339de';g.fillRect(0,0,px*9,px*1.7);g.fillStyle='white';g.fillText('AI 生成 · 演练',px*.5,px*1.2)}
 c.toBlob(b=>download('点位'+(f.cam+1)+'-'+f.t+'.png',b,'image/png'))
}
