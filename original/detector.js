'use strict';
// Offline YOLOX-s. The public model stores raw logits for box geometry and probabilities for classes.
const Detector=(()=>{
  let net,vision,accelerated=false;
  const dim=640, n=dim*dim;
  function unpack(key){
    const s=window[key]; window[key]=null;
    if(Uint8Array.fromBase64) return Uint8Array.fromBase64(s);
    const chars=atob(s), arr=new Uint8Array(chars.length);
    for(let i=0;i<arr.length;i++)arr[i]=chars.charCodeAt(i);
    return arr;
  }
  async function init(){
    const url=URL.createObjectURL(new Blob([await resource('MOD')],{type:'text/javascript'}));
    ort.env.wasm.numThreads=1;
    const wasm=URL.createObjectURL(new Blob([await resource('WASM')],{type:'application/wasm'}));
    ort.env.wasm.wasmPaths={mjs:url,wasm};
    ort.env.wasm.initTimeout=45000;
    if(webData.sizes.MODEL){
      const model=await resource('MODEL');
      let adapter;
      try{adapter=await navigator.gpu?.requestAdapter()}catch{}
      if(adapter&&!adapter.info?.isFallbackAdapter){
        try{
          net=await ort.InferenceSession.create(model,{executionProviders:['webgpu'],graphOptimizationLevel:'all'});
          accelerated=true;
        }catch{}
      }
      if(!net)net=await ort.InferenceSession.create(model,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
    }
    if(webData.sizes.VIS)vision=await ort.InferenceSession.create(await resource('VIS'),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
    URL.revokeObjectURL(url); URL.revokeObjectURL(wasm);
    return accelerated;
  }
  // Detections remain in local memory in normalized image coordinates.
  async function scan(image,region=[0,0,1,1],min=.12){
    const [rx,ry,rw,rh]=region,iw=image.width*rw,ih=image.height*rh,ratio=dim/Math.max(iw,ih);
    const w=iw*ratio,h=ih*ratio;
    const canvas=document.createElement('canvas');canvas.width=canvas.height=dim;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='#727272';ctx.fillRect(0,0,dim,dim);
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,image.width*rx,image.height*ry,iw,ih,0,0,w,h);
    const pixels=ctx.getImageData(0,0,dim,dim).data, planes=new Float32Array(n*3);
    for(let j=0,k=0;j<n;j++,k+=4){
      planes[j]=pixels[k+2];planes[n+j]=pixels[k+1];planes[n*2+j]=pixels[k];
    }
    const x=new ort.Tensor('float32',planes,[1,3,dim,dim]);
    const result=await net.run({[net.inputNames[0]]:x});
    const tensor=result[net.outputNames[0]],a=tensor.data; x.dispose();
    let base=0;
    const hits=[];
    for(const step of [8,16,32]){
      const side=dim/step;
      for(let k=0;k<side*side;k++,base+=85){
        if(a[base+4]<min)continue;
        let cls=0;
        for(let j=1;j<80;j++)if(a[base+5+j]>a[base+5+cls])cls=j;
        const score=a[base+4]*a[base+5+cls];
        if(!(score>=min))continue;
        const cx=(a[base]+k%side)*step/w,cy=(a[base+1]+Math.floor(k/side))*step/h;
        const dx=Math.exp(a[base+2])*step/(w*2),dy=Math.exp(a[base+3])*step/(h*2);
        if(cx<0||cx>1||cy<0||cy>1)continue;
        const l=rx+Math.max(0,cx-dx)*rw,t=ry+Math.max(0,cy-dy)*rh;
        const r=rx+Math.min(1,cx+dx)*rw,b=ry+Math.min(1,cy+dy)*rh;
        hits.push({l,t,r,b,score,x:(l+r)/2,y:b,cls});
      }
    }
    tensor.dispose();
    return hits
  }
  function nms(boxes,confidence=.35,iou=.5){
    const keep=[];
    for(const b of boxes.filter(p=>p.score>=confidence).sort((p,q)=>q.score-p.score)){
      if(!keep.some(c=>{
        if(b.cls!==c.cls)return false;
        const area=Math.max(0,Math.min(b.r,c.r)-Math.max(b.l,c.l))*Math.max(0,Math.min(b.b,c.b)-Math.max(b.t,c.t));
        const ab=(b.r-b.l)*(b.b-b.t),ac=(c.r-c.l)*(c.b-c.t);
        return area>iou*(ab+ac-area) ||
          (area>.72*Math.min(ab,ac)&&Math.abs(b.t-c.t)<.23*Math.max(b.b-b.t,c.b-c.t));
      }))keep.push(b)
    }
    return keep
  }
  // Look closer only for groups or small people. Discard incomplete detections along tile seams.
  async function run(image,dense=true){
    if(!net)return [];
    const main=await scan(image);
    const seed=nms(main.filter(x=>!x.cls),.20,.46);
    const crowded=seed.length>=15||seed.filter(p=>p.b-p.t<.10).length>=3;
    if(!dense||!crowded)return nms(main,.30,.46);
    const hits=seed.slice();
    for(const [cols,rows] of (image.width>=image.height?[[3,2],[4,3]]:[[2,3],[3,4]])){
      const tw=1.3/cols,th=1.35/rows;
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
        const x=(1-tw)*i/(cols-1),y=(1-th)*j/(rows-1);
        const tile=await scan(image,[x,y,tw,th],.22);
        for(const b of tile){
          if(i&&b.l<x+.01||j&&b.t<y+.01||i<cols-1&&b.r>x+tw-.01||j<rows-1&&b.b>y+th-.01)continue;
          if(!b.cls)hits.push(b)
        }
      }
    }
    return [...nms(hits,.22,.46),...nms(main.filter(x=>x.cls),.30,.46)];
  }
  function pixels(img,rect,w,h){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingQuality='high';
    const [x,y,r,b]=rect;
    ctx.drawImage(img,x*img.width,y*img.height,(r-x)*img.width,(b-y)*img.height,0,0,w,h);
    return ctx.getImageData(0,0,w,h).data;
  }
  async function embed(img,rect=[0,0,1,1]){
    if(!vision)return [];
    const data=pixels(img,rect,224,224),size=224*224,arr=new Float32Array(3*size);
    for(let c=0;c<3;c++)for(let i=0;i<size;i++)
      arr[i+c*size]=(data[i*4+c]/255-[.48145466,.4578275,.40821073][c])/[.26862954,.26130258,.27577711][c];
    const tensor=new ort.Tensor('float32',arr,[1,3,224,224]);
    const y=(await vision.run({pixel_values:tensor})).image_embeds;
    const den=Math.hypot(...y.data)||1,out=Array.from(y.data,x=>Math.round(x/den*10000));
    y.dispose();tensor.dispose();return out;
  }
  function dot(a,b){let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s}
  function meaning(vec){
    if(!vec.length)return {};
    return Object.fromEntries(Object.entries(window.WORDS).map(([k,v])=>[k,Math.round(dot(vec,v)/10000)/1000]));
  }
  function hist(img,rect){
    const data=pixels(img,rect,32,48),h=Array(64).fill(0);
    for(let i=0;i<data.length;i+=4)h[(data[i]>>6)*16+(data[i+1]>>6)*4+(data[i+2]>>6)]++;
    return h;
  }
  return {init,scan,nms,run,embed,meaning,dot,hist,get accelerated(){return accelerated}};
})();
