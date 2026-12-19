"""Street camera. Warm, local-only WSGI inference process. No image or request storage."""
import gzip
import io
import json
import logging
from collections import deque
from pathlib import Path
import threading
from time import monotonic

import numpy as np
import onnxruntime as ort
from PIL import Image, UnidentifiedImageError


ROOT = Path(__file__).resolve().parent
ORIGIN = "https://js-sfhy.com"
MAX_BYTES = 1500 * 1024
Image.MAX_IMAGE_PIXELS = 1024**2
logging.basicConfig(level=logging.ERROR)
ort.set_default_logger_severity(3)
config = ort.SessionOptions()
config.intra_op_num_threads = 1
config.inter_op_num_threads = 1
config.add_session_config_entry("session.intra_op.allow_spinning", "0")
config.add_session_config_entry("session.inter_op.allow_spinning", "0")

def load(name):
    return ort.InferenceSession(str(ROOT/"models"/name), config, providers=["CPUExecutionProvider"])

person = load("BODY-CPU.bin")
crowd = load("CROWD-CPU.bin")
vision = load("VIS.bin")
# The self-hosted CPU model is local and versioned with the service.
# No OpenVINO download manager, cache or external provider is used.
import sys,os
os.environ['OPENVINO_TELEMETRY_DISABLED']='1'
if (ROOT/'ov15').is_dir():
    sys.path.insert(0,str(ROOT/'ov15'))
import openvino as ov
if not ov.__version__.startswith('2026.5.1-23908-'):
    raise RuntimeError('Unexpected CPU engine')
core=ov.Core()
fine_model=core.compile_model(str(ROOT/'models'/'RFS15.xml'),'CPU',{
    'INFERENCE_NUM_THREADS':1,'NUM_STREAMS':1,'PERFORMANCE_HINT':'LATENCY','ENABLE_CPU_PINNING':False})
head_model=core.compile_model(core.read_model((ROOT/'models'/'HEAD.bin').read_bytes()),'CPU',{
    'INFERENCE_NUM_THREADS':1,'NUM_STREAMS':1,'PERFORMANCE_HINT':'LATENCY','ENABLE_CPU_PINNING':False})
head_scores=head_model.output("scores")
head_rects=head_model.output("boxes")
logits_key=fine_model.output('logits')
boxes_key=fine_model.output('pred_boxes')
# COCO category IDs include gaps. The UI uses contiguous 0-based indices.
rf_labels={1:0,2:1,3:2,4:3,6:5,8:7,15:13,17:15,18:16,27:24,28:25,31:26,33:28,37:32,39:34,43:38,44:39,49:43,50:44,77:67,84:73}
rgb_mu=np.array([.485,.456,.406],np.float32)
rgb_std=np.array([.229,.224,.225],np.float32)

def fine_detect(im,region=None):
    if region:
        x,y,a,b=region
        box=(x*im.width,y*im.height,a*im.width,b*im.height)
        view=im.resize((512,512),Image.Resampling.BILINEAR,box=box).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    else:
        view=im.resize((512,512),Image.Resampling.BILINEAR)
    x=np.asarray(view,np.float32)/255
    view.close()
    data=np.ascontiguousarray(((x-rgb_mu)/rgb_std).transpose(2,0,1)[None])
    # Do not keep a cached request (or its last input) in the model.
    request=fine_model.create_infer_request()
    prediction=request.infer([data],share_inputs=True,share_outputs=False)
    logits,boxes=prediction[logits_key],prediction[boxes_key]
    del request
    data.fill(0)
    scores=1/(1+np.exp(-logits[0].max(axis=1)))
    cats=logits[0].argmax(axis=1)
    if not np.isfinite(scores).all() or not np.isfinite(boxes).all():
        raise ValueError('bad prediction')
    found=[]
    for i in np.argsort(-scores):
        if scores[i]<.135:break
        cls=rf_labels.get(int(cats[i]))
        if cls is None:continue
        cx,cy,w,h=map(float,boxes[0,i])
        l,t=max(0.,cx-w/2),max(0.,cy-h/2)
        r,b=min(1.,cx+w/2),min(1.,cy+h/2)
        if region:
            x,y,right,bottom=region
            if (x>.001 and r>.992 or right<.999 and l<.008 or
                    y>.001 and t<.008 or bottom<.999 and b>.992):continue
            l,r=x+(right-x)*(1-r),x+(right-x)*(1-l)
            t,b=y+(bottom-y)*t,y+(bottom-y)*b
        if l+.00001<r and t+.00001<b:
            found.append([cls,*[round(v,6) for v in (l,t,r,b,float(scores[i]))]])
    return found
prompts=np.array(json.loads((ROOT/"scene-prompts.json").read_text(encoding="ascii")),dtype=np.float32)
assert prompts.shape==(53,512)
mean = np.array([.48145466, .4578275, .40821073], dtype=np.float32)
std = np.array([.26862954, .26130258, .27577711], dtype=np.float32)
from concurrent.futures import ThreadPoolExecutor
pool = ThreadPoolExecutor(max_workers=1,thread_name_prefix="body")
running = threading.BoundedSemaphore(1)

def embed(im,box=None):
    rgb = im.resize((224,224),Image.Resampling.BILINEAR,box=box)
    arr = (np.asarray(rgb,dtype=np.float32)/255-mean)/std
    features = vision.run(["image_embeds"],{"pixel_values":np.ascontiguousarray(arr.transpose(2,0,1)[None])})[0].reshape(-1)
    assert features.size == 512 and np.isfinite(features).all()
    return np.rint(features/max(float(np.linalg.norm(features)),1e-9)*10000).astype(int).tolist()

# A line next to a sleeve is only a way to propose a magnified view.
# The scene model must separately favour an exposed blade over everyday items.
def side_detail(im, box):
    l,t,r,b=box
    w,h=im.size
    height=(b-t)*h
    width=(r-l)*w
    if height<96 or not 1.35*width<=height<=6*width:
        return None
    scale=260./height
    body=width*scale
    half=int(np.ceil(min(158.,body*.99)))
    W=2*half
    dx=(l+r)*w*.5-half/scale
    pad=im.crop((round(dx),round(t*h),round(dx+W/scale),round(b*h)))
    sample=np.asarray(pad.resize((W,260),Image.Resampling.BILINEAR),dtype=np.float32)[151:244:2]
    light=(sample[:,:,0]+sample[:,:,1]*2+sample[:,:,2])*.25
    xs=np.arange(W)
    eligible=((xs>=10)&(xs<W-10)&(np.abs(xs-half)>=body*.035))&(light>=110)&(np.ptp(sample,axis=2)<=62)
    if eligible.sum()<33:
        return None
    field=np.zeros_like(light)
    for d in (3,5,8):
        left=(np.roll(light,d+1,axis=1)+np.roll(light,d,axis=1))*.5
        right=(np.roll(light,-d-1,axis=1)+np.roll(light,-d,axis=1))*.5
        contrast=np.where(eligible&(np.minimum(left,right)>=8),light-np.maximum(left,right),0)
        np.maximum(field,contrast,out=field)
    line=np.clip((field-8)/42,0,1)
    if (line.max(axis=1)>.45).sum()<22:
        return None
    line=np.maximum(line,.92*np.maximum(np.roll(line,-1,axis=1),np.roll(line,1,axis=1)))
    start=xs[(xs>=6)&(xs<W-6)&(np.abs(xs-half)>=body*.02)&(np.abs(xs-half)<=body*.68)]
    starts=np.repeat(start,39)
    slopes=np.tile(np.arange(-19,20)*.04,len(start))
    valid=((starts-half)*slopes>=-.27*body)&((np.abs(starts-half)>=.2*body)|(np.abs(slopes)>=.22))
    starts,slopes=starts[valid],slopes[valid]
    if not starts.size:
        return None
    y=np.arange(151,244,2)
    order=np.floor(.5+starts[:,None]+(y-149)*slopes[:,None]).astype(int)
    energy=line[np.arange(len(y)),np.clip(order,0,W-1)]
    score=.72*energy.mean(axis=1)+.28*(energy>=.48).mean(axis=1)
    i=int(score.argmax())
    start,end=sorted([energy[i,:16].mean(),energy[i,-15:].mean()])
    weak=score[i]<.68 or start<.38
    if weak and not (score[i]>=.64 and start>=.19 and end>=.79):
        return None
    def horizontal(j):
        return (dx+(starts[i]+(j-149)*slopes[i])/scale)/w
    a,z=sorted([horizontal(125),horizontal(246)])
    extra=.077*height/w
    crop=[max(0.,a-extra),t+.425*(b-t),min(1.,z+extra),min(1.,b+.01)]
    if not crop[0]<crop[2]:
        return None
    v=embed(im,(crop[0]*w,crop[1]*h,crop[2]*w,crop[3]*h))
    values=np.rint((prompts@np.asarray(v,dtype=np.float32))/10000).astype(int).tolist()
    def scores(v):
        return [max(v[:2]),max(v[41:45]),max(v[2:10]+v[45:47])]
    votes=scores(values)
    low=min(votes[:2])
    gap=low-votes[2]
    if low>=25500 and gap>=-2200 and (weak or gap<1200):
        # The same cross-check as the local camera. The box for review
        # continues to include the whole item, not just its grip.
        mid=(crop[0]+crop[2])*.5*w
        grip=(max(0.,mid-.09*height),t*h+.51*height,min(w,mid+.09*height),t*h+.73*height)
        u=embed(im,grip)
        alt=scores(np.rint((prompts@np.asarray(u,dtype=np.float32))/10000).astype(int).tolist())
        if min(alt[:2])>=29000 and min(alt[:2])-alt[2]>max(650,gap):
            votes=alt
        elif weak:return None
    elif weak:return None
    return [list(box),crop,*votes]

def local_regions(im, fine, outfit=False, wide=False):
    # Evaluate a small number of full-body regions, never faces. Send only
    # geometry and a fixed list of anonymous object/action scores to the UI.
    w,h=im.size
    rows=sorted((r[1:5] for r in fine if r[0]==0 and r[5]>=.4),
                key=lambda r:(r[2]-r[0])*(r[3]-r[1]),reverse=True)
    targets=[]
    for l,t,r,b in rows:
        a=(r-l)*(b-t)
        if a<.028 or max(r-l,b-t)<.23:
            continue
        if any(max(0,min(r,z)-max(l,x))*max(0,min(b,s)-max(t,y))>.66*a for x,y,z,s in targets):
            continue
        targets.append((l,t,r,b))
        if len(targets)>=(6 if wide else 3):
            break
    if len(targets)<2:
        arm=side_detail(im,targets[0]) if targets else None
        return [],[],[arm] if arm else []
    def evaluate(box):
        l,t,r,b=box
        # Extend sideways for an outstretched arm or long carried item.
        dx=min(.235,(r-l)*.53)
        left,right=max(0.,l-dx),min(1.,r+dx)
        for nl,nt,nr,nb in targets:
            if min(nb,b)<=max(nt,t):
                continue
            # Stop the context pad at a neighbouring person's side even
            # when two body rectangles overlap slightly at the sleeves.
            overlap=.14*min(nr-nl,r-l) if len(targets)>=3 else 0
            if nl>=r-overlap:
                right=min(right,(nl+r)/2)
            elif nr<=l+overlap:
                left=max(left,(nr+l)/2)
        crop=(left*w,t*h,right*w,min(1.,b+.04)*h)
        v=np.asarray(embed(im,crop),dtype=np.float32)
        values=np.rint((prompts@v)/10000).astype(int).tolist()
        items=values[41:]
        del values[41:]
        # Optional second look at clothing, limited to broad upper-body
        # regions. No face detection or face vectors are used or returned.
        mask=max(values[10:12])
        # High absolute scores can be shared by ordinary medical masks.
        # If both cues are close, verify the broad upper body either way.
        everyday=max(values[12:16])
        # In a line of people a weak, ambiguous background vote alone
        # must not trigger an upper-body pass for every bystander. Keep
        # either direct visual support or a relative garment signal.
        consider=(len(targets)<4 or mask>=25800 or
                  items[9]>=items[10]+200 or mask>=everyday+450)
        if (outfit and consider and (b-t)>.32 and (b-t)*h>(r-l)*w*1.12 and
                mask>=23500 and mask>everyday-2200 and
                (mask<28000 or mask<everyday+1800)):
            pad=(r-l)*.26
            upper=(max(left,l-pad)*w,t*h,min(right,r+pad)*w,min(1.,t+.4*(b-t)+.04)*h)
            u=np.asarray(embed(im,upper),dtype=np.float32)
            extra=np.rint((prompts[10:16]@u)/10000).astype(int).tolist()
            values.extend((max(extra[:2]),max(extra[2:])))
        # Borderline long objects: look along the arms down to the ground
        # and include a small margin between adjacent subjects.
        strength=max(values[:2])
        gap=strength-max(values[2:10])
        if strength>25600 and values[0]>24500 and 450<gap<2150:
            edge=min(.045,(r-l)*.14)
            hand=(max(0.,left-edge)*w,(t+.42*(b-t))*h,min(1.,right+edge)*w,min(1.,b+.04)*h)
            u=np.asarray(embed(im,hand),dtype=np.float32)
            extra=np.rint((prompts[:10]@u)/10000).astype(int).tolist()
            if len(values)==41:
                values.extend((0,0))
            values.extend((extra[0],extra[1],max(extra[2:])))
        return [list(box),values],items,side_detail(im,box)
    # The same two lanes share the next free crop. Each upper-body or
    # hand check is optional and its cost can vary considerably. Preserve
    # exact input order so the UI cannot pair votes with a neighbouring box.
    todo=deque(enumerate(targets))
    results=[None]*len(targets)
    def drain():
        while True:
            try:
                index,target=todo.popleft()
            except IndexError:
                return
            results[index]=evaluate(target)
    job=pool.submit(drain)
    try:
        drain()
    finally:
        job.result()
    regions,items,arms=zip(*results)
    return list(regions),list(items),[a for a in arms if a]

def scene(im, objects, boxes, vector, partial=None, serial=False, fine=None, outfit=False, wide=False):
    # Reuse the body network's class scores. Only geometry and transient
    # whole-scene/pose vectors are returned. The client generates the hints.
    out = {"version":1,"objects":objects,"vec":vector,"extra":partial or []}
    w,h = im.size
    area = lambda b:(b['r']-b['l'])*(b['b']-b['t'])
    ranked = sorted([b for b in boxes if b["score"]>=.30],key=area,reverse=True)
    sharp = any(x["cls"]==43 and x["score"]>=.43 for x in objects)
    if not sharp and ranked and area(ranked[0]) >= .06 and (len(ranked)==1 or area(ranked[1]) <= area(ranked[0])*.32):
        b = ranked[0]
        bw,bh = (b['r']-b['l'])*w,(b['b']-b['t'])*h
        if .44*bh <= bw <= 1.35*bh:
            x,y,d = b['x']*w,(b['t']+b['b'])*h/2,.61*max(bw,bh)
            out['part'] = embed(im,(max(0.,x-d),max(0.,y-d),min(w,x+d),min(h,y+d)))
    # A conditional second look at two overlapping areas, independent of the
    # final decision. Do not invent a weapon rectangle for a scene-level clue.
    scores=prompts[:10]@np.asarray(out['vec'],dtype=np.float32)/10000000
    long_score=max(scores[:2])
    if not sharp and long_score>=24.75 and long_score>max(scores[2:])+1.25:
        b=ranked[0] if ranked else None
        y=min(.78,max(.26,b["t"]+.66*(b["b"]-b["t"]))) if b else .55
        top=max(0.,min(.52,y-.24))
        regions=[(.01,top,.64,top+.48),(.36,top,.99,top+.48)]
        parts=[(x*w,y*h,r*w,b*h) for x,y,r,b in regions]
        if serial:
            out['crops']=[embed(im,area) for area in parts]
        else:
            left=pool.submit(embed,im,parts[0])
            try:
                right=embed(im,parts[1])
            finally:
                one=left.result()
            out["crops"]=[one,right]
    if fine and not serial:
        areas,items,arms=local_regions(im,fine,outfit,wide)
        if areas:
            out['areas']=areas
            out['items16']=items
        if arms:
            out['arms16']=arms
    return out

def detect(im, integrated=False):
    w,h = im.size
    scale = 640 / max(w,h)
    wt,ht = max(1,round(scale*w)), max(1,round(scale*h))
    buf = np.full((640,640,3), 114, dtype=np.float32)
    buf[:ht,:wt] = np.asarray(im.resize((wt,ht), Image.Resampling.BILINEAR))[:,:,::-1]
    feed = np.ascontiguousarray(buf.transpose(2,0,1)[None])
    raw = person.run(None,{person.get_inputs()[0].name:feed})[0].reshape(-1,85)
    start, hits = 0, []
    others = []
    for step in (8,16,32):
        side = 640 // step
        layer = raw[start:start+side*side]
        start += side*side
        for k in np.flatnonzero(layer[:,4] >= .12):
            a = layer[k]
            cls = int(np.argmax(a[5:]))
            if cls and (not integrated or cls not in (1,2,3,5,7,24,25,26,28,32,34,38,43,44)):
                continue
            score = float(a[4]*a[5+cls])
            if score < (.12 if cls==0 else .17):
                continue
            x,y = (float(a[0])+k%side)*step/wt, (float(a[1])+k//side)*step/ht
            if not (0 <= x <= 1 and 0 <= y <= 1):
                continue
            dx,dy = np.exp(a[2:4])*step/np.array([wt*2,ht*2])
            l,r,t,b = max(0.,x-dx),min(1.,x+dx),max(0.,y-dy),min(1.,y+dy)
            if not (l<r and t<b):
                continue
            if cls:
                others.append((score,cls,float(l),float(t),float(r),float(b)))
            else:
                hits.append((score,float(l),float(t),float(r),float(b)))
    kept = []
    for score,l,t,r,b in sorted(hits,reverse=True):
        for p in kept:
            inter = max(0,min(r,p['r'])-max(l,p['l']))*max(0,min(b,p['b'])-max(t,p['t']))
            ab,ac = (r-l)*(b-t),(p['r']-p['l'])*(p['b']-p['t'])
            if inter > .46*(ab+ac-inter) or (inter > .72*min(ab,ac) and min(ab,ac)>.09*max(ab,ac) and abs(t-p['t']) < .23*max(b-t,p['b']-p['t'])):
                break
        else:
            kept.append(dict(cls=0,score=score,l=l,t=t,r=r,b=b,x=(l+r)/2,y=b))
            if len(kept) >= 300:
                break
    if not integrated:
        return kept
    objects = []
    for score,cls,l,t,r,b in sorted(others,reverse=True):
        for p in objects:
            if p["cls"] != cls:
                continue
            inter = max(0,min(r,p['r'])-max(l,p['l']))*max(0,min(b,p['b'])-max(t,p['t']))
            if inter > .46*((r-l)*(b-t)+(p['r']-p['l'])*(p['b']-p['t'])-inter):
                break
        else:
            objects.append(dict(cls=cls,score=score,l=l,t=t,r=r,b=b,x=(l+r)/2,y=b))
            if len(objects)>=160:
                break
    return kept,objects

def head_boxes(im):
    resized = im.resize((640,640),Image.Resampling.BILINEAR)
    pixels = np.ascontiguousarray((np.asarray(resized,dtype=np.float32)/255).transpose(2,0,1)[None])
    req=head_model.create_infer_request()
    out=req.infer([pixels],share_inputs=True,share_outputs=False)
    scores,rects=out[head_scores],out[head_rects]
    del req
    pixels.fill(0)
    if not np.isfinite(scores).all() or not np.isfinite(rects).all():
        raise ValueError('bad head results')
    found = []
    for prob,(cx,cy,w,h) in zip(scores[0,:,0],rects[0]):
        if prob >= .14:
            found.append([round(float(x),6) for x in (cx,cy,w/2,h/2,prob)])
    return found

def focus(boxes,heads):
    line=sorted(b['t']+.24*(b['b']-b['t']) for b in boxes if b['score']>=.2)
    main=[b for b in boxes if b['score']>=.3]
    n=len(main)
    signals=sorted(h[1] for h in heads if h[4]>=.30)
    tiny=[h for h in heads if h[4]>=.18 and h[3]<=.019 and h[2]<=.025]
    if n<=10 and len(tiny)>=4 and n<=len(signals)+2:
        stripe=sorted(h[1] for h in tiny)[len(tiny)//2]
        centers=[]
        for x,y,w,_,_ in tiny:
            if abs(y-stripe)<.048 and not any(abs(cx-x)<max(.018,1.5*w) for cx in centers):
                centers.append(x)
        if len(centers)>=max(4,n*.8):
            return max(0.,min(.61,stripe-.16)),.39,[0.,.305,.61]
    if len(line)<2:
        small=sorted(b['t']+.18*(b['b']-b['t']) for b in boxes if b['b']-b['t']<.16)
        if not small and len(signals)<3:
            return None,0.,[]
        center=signals[len(signals)//2] if len(signals)>=3 else small[len(small)//2]
        return max(0.,min(.38,center-.27)),.62,[0.,.38]
    mid=line[len(line)//2]
    weak=any(b['score']<.42 or b['b']-b['t']<.16 for b in boxes)
    if n<=14 and len(signals)>=max(3,n*1.15) and (weak or n<=3):
        center=signals[len(signals)//2]
        if sum(abs(y-center)<.115 for y in signals)>=len(signals)*.65:
            return max(0.,min(.61,center-.16)),.39,[0.,.305,.61]
    if not weak:
        return None,0.,[]
    remote_row=(n>=8 and len(boxes)>n*1.3 and sum(b['b']-b['t']<.10 for b in boxes)>len(boxes)*.65)
    focused=n<4 or remote_row or (len(boxes)<1.8*n and .10<mid<.90
             and sum(b['score']>=.55 for b in main)>=.72*n
             and sum(b['b']-b['t']<.21 and abs(b['t']+.24*(b['b']-b['t'])-mid)<.08 for b in main)>=.7*n)
    z=.39 if focused else .62
    top=max(0.,min(1-z,mid-z*(.44 if focused else .38)))
    return top,z,([0.,.305,.61] if focused else [0.,.38])

def closer(im,left,top,z,integrated=False):
    w,h=im.size
    with im.crop((round(left*w),round(top*h),round((left+z)*w),round((top+z)*h))) as patch:
        if integrated:
            body,objects=detect(patch,True)
            boxes=body+objects
        else:
            boxes=detect(patch)
    for b in boxes:
        for key in ('l','r','x'):
            b[key]=min(1.,left+z*b[key])
        for key in ('t','b','y'):
            b[key]=min(1.,top+z*b[key])
    return boxes

def density_map(im):
    # DM-Count uses the integral over this non-negative density map.
    rgb=np.asarray(im.resize((352,352), Image.Resampling.BILINEAR),dtype=np.float32)/255
    rgb=(rgb-np.array([.485,.456,.406],np.float32))/np.array([.229,.224,.225],np.float32)
    data=np.ascontiguousarray(rgb.transpose(2,0,1)[None])
    prediction=crowd.run(None,{crowd.get_inputs()[0].name:data})[0]
    return np.maximum(0,prediction.reshape(-1)).astype(float).round(5).tolist()

def infer(im, integrated=False):
    # Two CPU lanes, shared full-frame pass and selective local confirmation.
    start_time=monotonic()
    first=pool.submit(detect,im,integrated)
    visual=pool.submit(embed,im) if integrated else None
    try:
        heads=head_boxes(im)
    finally:
        initial=first.result()
    if integrated:
        bodies,objects=initial
    else:
        bodies,objects=initial,[]
    top,z,starts=focus(bodies,heads)
    if integrated and not starts:
        small=sorted(b['t']+.4*(b['b']-b['t']) for b in objects if b['cls'] in (1,2,3,5,7)
                     and (b['score']<.47 or b['b']-b['t']<.15))
        if small:
            top,z,starts=max(0.,min(.38,small[len(small)//2]-.28)),.62,[0.,.38]
    main=sum(b["score"]>=.30 for b in bodies)
    uncertain=sum(h[4]>=.35 for h in heads)>main+1
    # The dense-crowd engine is not predictive on a clearly visible single
    # subject. A missing map is sent as null, never as an estimate of zero.
    dense=not integrated or not main or main>=8 or uncertain or len(bodies)>main+2 or main>=4 and starts
    crops,extra,partial=[],[],[]
    if starts:
        # Keep the second lane busy with a map and (for distant rows) the
        # middle pass. Never run more than two CPU-bound tasks at a time.
        job=pool.submit(density_map,im) if dense else None
        middle=pool.submit(closer,im,starts[1],top,z,integrated) if len(starts)>2 else None
        other=pool.submit(closer,im,starts[-1],top,z,integrated) if not dense else None
        try:
            one=closer(im,starts[0],top,z,integrated)
            right=other.result() if other else closer(im,starts[-1],top,z,integrated)
        finally:
            mass=job.result() if job else None
            if middle:mid=middle.result()
            if other:other.result()
        crops=[one,mid,right] if middle else [one,right]
        if integrated:
            for x,row in zip(starts,crops):
                for b in row:
                    if b['t']<=top+.002 and top>.002 or b['b']>=top+z-.002 and top+z<.998:
                        continue
                    if b['l']<=x+.002 and x>.002 or b['r']>=x+z-.002 and x+z<.998:
                        continue
                    if b['score']>=.18:partial.append(b)
            crops=[[b for b in row if b['cls']==0] for row in crops]
    else:
        mass=density_map(im) if dense else None
    vector=visual.result() if visual else None
    # If a density band has no corroborating body, search it at a
    # second scale. Never convert a density estimate directly to boxes.
    if (not starts and not any(q["score"]>=.3 for q in bodies)
            and not any(h[4]>=.52 for h in heads) and mass and sum(mass)>=4.):
        weights=np.asarray(mass).reshape(44,44).sum(axis=1)
        row=int(np.searchsorted(np.cumsum(weights),weights.sum()*.5))
        top=max(0.,min(.38,(row+.5)/44-.27))
        right=pool.submit(closer,im,.38,top,.62)
        try:
            crops=[closer(im,0.,top,.62)]
        finally:
            extra=[right.result()]
    strips,strip_y=[],None
    hints=sorted(b["t"]+.25*(b["b"]-b["t"]) for b in bodies if b["b"]-b["t"]<.20)
    # Optional fourth-scale sweep runs only after a fast first pass.
    # Preserve the three main results and leave time for encoding and the return trip.
    if hints and sum(q["score"]>=.3 for q in bodies)<=3 and max(im.size)>780 and monotonic()-start_time<.28 and not integrated:
        side=.29
        strip_y=max(0.,min(1.-side,hints[len(hints)//2]-side*.39))
        for i in (0,2):
            left=pool.submit(closer,im,i*(1-side)/3,strip_y,side)
            try:
                right=closer(im,(i+1)*(1-side)/3,strip_y,side)
            finally:
                a=left.result()
            strips.extend([[b for b in row if b['score']>=.35] for row in (a,right)])
    result={"boxes":bodies,"heads":heads,"tiles":crops+extra,"top":top,"density":mass,
            "strips":strips,"stripY":strip_y,"version":1}

    if integrated:
        result["scene"]=scene(im,objects,bodies,vector,sorted(partial,key=lambda x:-x["score"])[:300])
    return result

def distant_line(heads):
    # A distant row can have repeated candidates at a single head. Require
    # several horizontally distinct locations and independent spatial extent.
    hints=sorted((x,y,w,h,p) for x,y,w,h,p in heads
                 if p>=.18 and 0<h<=.016 and 0<w<=.026 and 0<x<1 and 0<y<1)
    if len(hints)<4:return None
    line=sorted(h[1] for h in hints)[len(hints)//2]
    band=[q for q in hints if abs(q[1]-line)<=.038]
    if len(band)<max(4,len(hints)*.57) or sum(h[4]>=.235 for h in band)<2:return None
    centers=[]
    for x,y,w,h,p in band:
        if not centers or x-centers[-1]>max(.014,1.35*w):centers.append(x)
    if len(centers)<4 or centers[-1]-centers[0]<.16:return None
    return line

def magnify_line(im,line):
    # Fit three overlapping horizontal crops into ONE model pass. Reject
    # every seam and reverse the projection into the original image space.
    w,h=im.size
    starts=(0.,.305,.61)
    z=.39
    dy=min(.36,max(.105,z*w/h*.31875))
    top=max(0.,min(1.-dy,line-.31*dy))
    offset=min(.61,max(0.,line-.16,top+dy-z))
    offset=min(top,offset)
    with Image.new('RGB',(640,640),(114,114,114)) as bands:
        for i,x in enumerate(starts):
            reg=(x*w,top*h,min(w,(x+z)*w),min(h,(top+dy)*h))
            with im.resize((640,204),Image.Resampling.BILINEAR,box=reg) as tile:
                bands.paste(tile,(0,i*218))
        found=detect(bands)
    tiles=[[],[],[]]
    for b in found:
        t,bt=b['t']*640,b['b']*640
        i=min(2,int(t//218))
        if (t<i*218+2 and top>.001 or bt>i*218+202 and top+dy<.999 or
                i and b['l']<=.004 or i<2 and b['r']>=.996):continue
        for k in ('x','l','r'):b[k]=min(1.,starts[i]+z*b[k])
        for k in ('t','b','y'):b[k]=min(1.,top+dy*min(1.,(640*b[k]-i*218)/204))
        if b['b']>b['t'] and b['score']>=.18:tiles[i].append(b)
    return offset,tiles

def detail_window(rows,has_strips=False):
    # Same plan as Zoom16 in the offline package. Use only a single crop
    # and keep full-photo geometry. A crowded head-map has its own path.
    n=sum(c==0 and s>=.30 for c,l,t,r,b,s in rows)
    traffic=sum(c in (1,2,3,5,7) and s>=.2 for c,l,t,r,b,s in rows)
    far=sum(c==0 and b-t<.21 and s>=.18 for c,l,t,r,b,s in rows)
    if n>18 or not (traffic and far or traffic>=2 or n>=4 or far>=3):return None
    if has_strips:
        all_boxes=[(t,b) for c,l,t,r,b,s in rows if c==0 and s>=.18]
        small=[t for t,b in all_boxes if b-t<=.11]
        if len(small)>=max(5,len(all_boxes)/2) and any(sum(abs(y-t)<.038 for y in small)>=.66*len(small) for t in small):
            return None
    pts=[((l+r)*.5,t+.3*(b-t),max(.04,.5-(b-t))*min(1,s*3))
         for c,l,t,r,b,s in rows if c==0 and s>.135 and b-t<.46]
    # Only skip the centre crop if the near people are independently
    # strong and visibly separate. Competing body boxes in an occluded
    # foreground require a second detector pass even at close range.
    if not pts and traffic<2:
        near=[(l,t,r,b,s) for c,l,t,r,b,s in rows if c==0 and s>=.30]
        clear=bool(near) and all(q[4]>=.65 for q in near)
        if clear:
            for i,(l,t,r,b,_) in enumerate(near):
                if any(max(0,min(r,z)-max(l,x))*max(0,min(b,s)-max(t,y)) >
                       .40*min((r-l)*(b-t),(z-x)*(s-y)) for x,y,z,s,_ in near[:i]):
                    clear=False
                    break
        if clear:
            return None
    side=.58
    def score(p):
        x,y=p
        v=-.002*(abs(x-.5)+abs(y-.5))
        for a,b,w in pts:
            l,t=abs(a-x),abs(b-y)
            if l<side*.45 and t<side*.41:v+=w*(1-.4*(l+t))
        return v
    x,y=max(((side/2+(1-side)*i/8,side/2+(1-side)*j/8) for i in range(9) for j in range(9)),key=score)
    return max(0.,x-side/2),max(0.,y-side/2),min(1.,x+side/2),min(1.,y+side/2)

def detailed(im,integrated,outfit=False,wide=False):
    # At most two CPU lanes. Both sample this single photo and finish
    # before the request returns. No intermediate files or image cache.
    job=pool.submit(fine_detect,im)
    lens=None
    def after_full(zoom):
        # Queue behind the full-photo pass on the same worker. Start as
        # soon as both inputs are ready instead of waiting on the other CPU.
        region=detail_window(job.result(),zoom)
        return fine_detect(im,region) if region else None
    try:
        heads=head_boxes(im)
        strong_heads=sum(h[4]>=.32 for h in heads)
        line=distant_line(heads)
        zoom=line is not None and strong_heads<18
        lens=pool.submit(after_full,zoom)
        dense=strong_heads>=7
        top,tiles,mass=None,[],None
        if zoom:
            top,tiles=magnify_line(im,line)
        elif dense:
            mass=density_map(im)
        else:
            bodies,objects=detect(im,True)
        if integrated:
            vector=embed(im)
        fine=job.result()
        if zoom or dense:
            bodies=[dict(cls=0,l=l,t=t,r=r,b=b,x=(l+r)/2,y=b,score=score)
                    for c,l,t,r,b,score in fine if c==0 and score>=.31]
            objects=[]
        result={'boxes':bodies,'heads':heads,'density':mass,'top':top,'tiles':tiles,'version':1,'fine':fine}
        if integrated:
            result['scene']=scene(im,objects,bodies,vector,fine=fine,outfit=outfit,wide=wide)
    finally:
        # Do not let a failed pass hold the photo beyond this request.
        if lens is not None:
            focus=lens.result()
        else:
            job.result()
    if focus is not None:result['focus16']=focus
    return result

# Warm all inference paths before the process advertises readiness.
with Image.new("RGB",(384,256),(114,114,114)) as warm:
    probe=infer(warm,True)
    detailed(warm,True)
    if len(probe["density"])!=44*44 or len(probe["scene"]["vec"])!=512:
        raise RuntimeError("Unexpected map size")

def decode(data,fmt):
    with Image.open(io.BytesIO(data),formats=[fmt]) as pic:
        if max(pic.size)>1024 or min(pic.size)<16 or getattr(pic,'n_frames',1)!=1:
            raise ValueError()
        return pic.convert("RGB")

def application(env,start):
    def reply(status,obj):
        body=json.dumps(obj,separators=(',',':'),allow_nan=False).encode('ascii')
        headers=[('Content-Type','application/json'),('Cache-Control','no-store'),('Vary','Accept-Encoding')]
        # A dense scene can carry several overlapping detection passes. Keep
        # exact values, but avoid extra round trips on congested mobile links.
        supported=[part.strip().lower() for part in env.get('HTTP_ACCEPT_ENCODING','').split(',')]
        if len(body)>768 and 'gzip' in supported:
            body=gzip.compress(body,compresslevel=5,mtime=0)
            headers.append(('Content-Encoding','gzip'))
        start(status,headers+[('Content-Length',str(len(body)))])
        return [body]
    if env['REQUEST_METHOD']=='GET' and env['PATH_INFO']=='/ready':
        return reply('200 OK',{'ready':True,'signals':1,'detail':1,'speed':1})
    if env['REQUEST_METHOD']!='POST' or env['PATH_INFO']!='/recognize':
        return reply('404 Not Found',{})
    if env.get('HTTP_X_STREET')!='count-v1' or env.get('HTTP_ORIGIN')!=ORIGIN:
        return reply('403 Forbidden',{})
    fmt={'image/jpeg':'JPEG','image/png':'PNG'}.get(env.get('CONTENT_TYPE'))
    length=int(env.get('CONTENT_LENGTH') or '0')
    if fmt is None or length<32 or length>MAX_BYTES:
        return reply('400 Bad Request',{})
    if not running.acquire(timeout=1.8):
        return reply('503 Service Unavailable',{})
    try:
        before=monotonic()
        try:
            im=decode(env['wsgi.input'].read(length),fmt)
        except (OSError,ValueError,Image.DecompressionBombError,UnidentifiedImageError,SyntaxError,OverflowError):
            return reply('422 Unprocessable Entity',{})
        with im:
            view=env.get('HTTP_X_STREET_VIEW')
            signals=env.get('HTTP_X_STREET_MODE')=='signals-v1'
            # Keep the original three-crop wire format for open tabs.
            wide=signals and env.get('HTTP_X_STREET_REGIONS')=='wide-v1'
            output=detailed(im,signals,view=='detail-items-v1',wide) if view in ('detail-v1','detail-items-v1') else infer(im,signals)
        output['computeMs']=round(1000*(monotonic()-before))
        return reply('200 OK',output)
    except Exception:
        return reply('500 Internal Server Error',{})
    finally:
        running.release()

if __name__=='__main__':
    infer(Image.new('RGB',(384,256)))
    from waitress import serve
    serve(application,host='127.0.0.1',port=8844,threads=2,connection_limit=16,
          max_request_body_size=MAX_BYTES+1024,inbuf_overflow=2*1024**2,
          channel_timeout=12,cleanup_interval=3,max_request_header_size=8192,expose_tracebacks=False)
