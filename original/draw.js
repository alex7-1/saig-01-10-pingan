'use strict';
const Paint=(()=>{
 function heat(ctx,points,w,h,rect){
   const layer=document.createElement('canvas'),lw=layer.width=360,lh=layer.height=Math.max(10,Math.round(lw*h/w));
   const c=layer.getContext('2d'),im=c.createImageData(lw,lh),s=new Float32Array(lw*lh);
   const radius=Math.max(7,Math.min(30,Math.round(Math.min(lw,lh)*.121)));
   for(const p of points){
     const x=Math.round(p.x*lw),y=Math.round(p.y*lh);
     for(let j=Math.max(y-radius,0);j<Math.min(lh,y+radius);j++)for(let i=Math.max(x-radius,0);i<Math.min(lw,x+radius);i++){
       s[j*lw+i]+=Math.max(0,Math.exp(-3*((i-x)**2+(j-y)**2)/(radius*radius))-.05)
     }
   }
   let peak=1.7;for(const v of s)peak=Math.max(v,peak);
   const stops=[[35,86,255],[0,174,255],[16,225,174],[255,234,65],[255,118,21],[255,40,44]];
   for(let i=0;i<s.length;i++){
     const f=Math.min(.99999,s[i]/peak),k=Math.floor(f*5);
     for(let ch=0;ch<3;ch++)im.data[4*i+ch]=stops[k][ch]+(stops[k+1][ch]-stops[k][ch])*(5*f-k);
     im.data[4*i+3]=Math.min(218,f*650)
   }
   c.putImageData(im,0,0);
   ctx.save();ctx.beginPath();ctx.rect(...rect);ctx.clip();
   ctx.fillStyle='#0d242e62';ctx.fillRect(0,0,w,h);
   ctx.drawImage(layer,0,0,w,h);ctx.restore()
 }
 function image(canvas,frame,roi,mode,gate){
   const im=frame.im,w=canvas.width=im.width,h=canvas.height=im.height;
   const g=canvas.getContext('2d'),scale=Math.max(1,Math.min(w/780,h/480));
   const [x1,y1,x2,y2]=roi,rect=[w*x1,h*y1,w*(x2-x1),h*(y2-y1)];
   g.drawImage(im,0,0);
   if(mode==='raw')return;
   const selected=frame.boxes.filter(p=>Logic.inside(p,roi));
   if(mode==='heat')heat(g,selected,w,h,rect);
   if(x1||y1||x2!==1||y2!==1){
     g.beginPath();g.rect(0,0,w,h);g.rect(...rect);g.fillStyle='#0017169c';g.fill('evenodd');
     g.lineWidth=2*scale;g.strokeStyle='#a4ffde';g.strokeRect(...rect);
     for(const x of [w*x1,w*x2])for(const y of [h*y1,h*y2]){
       g.fillStyle='white';g.fillRect(x-3*scale,y-3*scale,6*scale,6*scale)
     }
   }
   if(gate){
     const p=Logic.gatePosition(roi,gate),x=gate.vertical?w*p:x1*w,y=gate.vertical?y1*h:h*p;
     g.save();g.beginPath();g.moveTo(x,y);g.lineTo(gate.vertical?x:x2*w,gate.vertical?y2*h:y);
     g.strokeStyle='#092b3bbc';g.lineWidth=5*scale;g.stroke();
     g.strokeStyle='#fff8ac';g.lineWidth=2.4*scale;g.setLineDash([8*scale,5*scale]);g.stroke();
     g.setLineDash([]);g.translate(Math.min(w-37*scale,Math.max(37*scale,gate.vertical?x:x+44*scale)),Math.min(h-18*scale,gate.vertical?y+23*scale:Math.max(18*scale,y)));
     g.fillStyle='#123e39';g.beginPath();g.roundRect(-33*scale,-13*scale,66*scale,26*scale,6*scale);g.fill();
     g.textAlign='center';g.textBaseline='middle';g.fillStyle='white';g.font='bold '+(14*scale)+'px Microsoft YaHei';
     g.fillText('进 '+(gate.vertical?(gate.reverse?'←':'→'):(gate.reverse?'↑':'↓')),0,0);g.restore()
   }
   for(const b of selected){
     const x=b.x*w,y=b.y*h;
     g.save();g.translate(x,y);g.scale(scale,scale);
     if(mode==='points'){
       g.strokeStyle='#062b28aa';g.lineWidth=2;
       g.beginPath();g.arc(0,0,6.3,0,Math.PI*2);g.stroke();
       g.fillStyle=b.score<.4?'#ffb73a':'#0dd7ad';g.fill();g.strokeStyle='white';g.lineWidth=1.8;g.stroke()
     }else{
       g.beginPath();g.arc(0,0,2.1,0,Math.PI*2);g.fillStyle='white';g.fill()
     }
     g.restore()
   }
 }
 function chart(canvas,series,seconds){
   const W=canvas.clientWidth,H=canvas.clientHeight;
   canvas.width=W*2;canvas.height=H*2;
   const g=canvas.getContext('2d');g.scale(2,2);
   const {counts,trend}=series,history=counts.map((v,i)=>[(i-counts.length+1)*seconds/60,v]);
   const future=trend?[[0,counts.at(-1)],...trend.next.map((v,i)=>[i+1,v])]:[];
   const max=Math.max(2,Math.ceil(Math.max(...counts,...(trend?.next||[]))*1.12/2)*2);
   const min=Math.min(-1,history[0][0]),end=trend?10:1;
   const x=t=>31+(t-min)/(end-min)*(W-55),y=v=>H-24-v/max*(H-39);
   g.font='12px Microsoft YaHei';g.textAlign='right';g.fillStyle='#6b817a';
   for(let i of [0,max/2,max]){
     g.fillText(i,25,y(i)+4);g.strokeStyle='#e4ebe7';g.lineWidth=1;
     g.beginPath();g.moveTo(31,y(i));g.lineTo(W-18,y(i));g.stroke()
   }
   g.textAlign='center';g.fillText('当前',x(0),H-4);
   if(x(0)-x(history[0][0])>45)g.fillText('-'+Math.round(-history[0][0]*10)/10+'分',x(history[0][0]),H-4);
   if(trend)g.fillText('+10分',x(10),H-4);
   for(const [points,color,dashed] of [[history,'#087565',false],[future,'#c46b26',true]]){
     if(!points.length)continue;
     g.strokeStyle=color;g.fillStyle=color;g.lineWidth=2.6;g.beginPath();if(dashed)g.setLineDash([5,4]);
     for(const [t,v] of points)g.lineTo(x(t),y(v));g.stroke();
     g.setLineDash([]);
     for(const [t,v] of dashed?points.slice(-1):points){
       g.beginPath();g.arc(x(t),y(v),3.3,0,2*Math.PI);g.fill()
     }
     const [t,v]=points.at(-1);g.fillText(v,x(t),y(v)-9)
   }
 }
 return {image,chart}
})();
