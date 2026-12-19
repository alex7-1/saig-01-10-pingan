'use strict';
const webData=window.WEB;
function mini(f){return f.sample?('app/pics/'+f.sample+'-s.jpg'):getPic(f)}
let downloaded=0;
async function resource(k){
 const spec=webData.sizes[k];
 const response=await fetch('app/'+k+'.bin',{credentials:'same-origin',cache:'force-cache'});
 if(!response.ok)throw Error('组件未载入，请用原链接重开');
 const size=Object.values(webData.sizes).reduce((n,v)=>n+v.size,0);
 const tick=len=>{
  downloaded+=len;
  const pct=Math.min(100,Math.floor(100*downloaded/size));
  progress('加载识别组件',pct,100);
  $('#phase').textContent=pct+'% · 初次下载约 108 兆，请保持页面打开'
 };
 let bytes;
 if(!response.body||!response.body.getReader){bytes=new Uint8Array(await response.arrayBuffer());tick(bytes.length)}
 else{
   bytes=new Uint8Array(spec.size);
   const track=response.body.getReader();let pos=0;
   while(true){
    const {done,value}=await track.read();if(done)break;
    bytes.set(value,pos);pos+=value.length;tick(value.length)
   }
   if(pos!==spec.size)throw Error('组件不完整，请重新加载')
 }
 const check=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(spec.sha!==check)throw Error('组件校验失败，请重新载入');
 return bytes
}
async function startBrowser(){
 downloaded=0;
 await Detector.init();
}
function previous(a){
 const c=webData.samples[a.sample];
 if(!c)throw Error('示例缺失，请用原链接重开');
 const {boxes,m,w,h}=c;
 return {...a,id:uid(),src:null,boxes,m,w,h,ms:0}
}
