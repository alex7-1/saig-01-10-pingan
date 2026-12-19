"""Street 03. Warm, local-only WSGI inference process. No image or request storage."""
import io
import json
import logging
from pathlib import Path
import threading
from time import monotonic

import numpy as np
import onnxruntime as ort
from PIL import Image, UnidentifiedImageError
from waitress import serve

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

person = load("MODEL.bin")
vision = load("VIS.bin")
mean = np.array([.48145466, .4578275, .40821073], dtype=np.float32)
std = np.array([.26862954, .26130258, .27577711], dtype=np.float32)
running = threading.BoundedSemaphore(1)

def detect(im):
    w,h = im.size
    scale = 640 / max(w,h)
    wt,ht = max(1,round(scale*w)), max(1,round(scale*h))
    buf = np.full((640,640,3), 114, dtype=np.float32)
    buf[:ht,:wt] = np.asarray(im.resize((wt,ht), Image.Resampling.BILINEAR))[:,:,::-1]
    feed = np.ascontiguousarray(buf.transpose(2,0,1)[None])
    raw = person.run(None,{person.get_inputs()[0].name:feed})[0].reshape(-1,85)
    start, hits = 0, []
    for step in (8,16,32):
        side = 640 // step
        layer = raw[start:start+side*side]
        start += side*side
        for k in np.flatnonzero(layer[:,4]*layer[:,5] >= .30):
            a = layer[k]
            if np.argmax(a[5:]) != 0:
                continue
            x,y = (float(a[0])+k%side)*step/wt, (float(a[1])+k//side)*step/ht
            if not (0 <= x <= 1 and 0 <= y <= 1):
                continue
            dx,dy = np.exp(a[2:4])*step/np.array([wt*2,ht*2])
            l,r,t,b = max(0.,x-dx),min(1.,x+dx),max(0.,y-dy),min(1.,y+dy)
            hits.append((float(a[4]*a[5]),float(l),float(t),float(r),float(b)))
    kept = []
    for score,l,t,r,b in sorted(hits,reverse=True):
        for p in kept:
            inter = max(0,min(r,p['r'])-max(l,p['l']))*max(0,min(b,p['b'])-max(t,p['t']))
            ab,ac = (r-l)*(b-t),(p['r']-p['l'])*(p['b']-p['t'])
            if inter > .46*(ab+ac-inter) or (inter > .72*min(ab,ac) and abs(t-p['t']) < .23*max(b-t,p['b']-p['t'])):
                break
        else:
            kept.append(dict(cls=0,score=score,l=l,t=t,r=r,b=b,x=(l+r)/2,y=b))
            if len(kept) >= 100:
                break
    return kept

def embed(im,box=None):
    rgb = im.resize((224,224),Image.Resampling.BILINEAR,box=box)
    arr = (np.asarray(rgb,dtype=np.float32)/255-mean)/std
    features = vision.run(["image_embeds"],{"pixel_values":np.ascontiguousarray(arr.transpose(2,0,1)[None])})[0].reshape(-1)
    assert features.size == 512 and np.isfinite(features).all()
    return np.rint(features/max(float(np.linalg.norm(features)),1e-9)*10000).astype(int).tolist()

def infer(im):
    w,h = im.size
    boxes = detect(im)
    out = {"boxes":boxes,"vec":embed(im)}
    area = lambda b:(b['r']-b['l'])*(b['b']-b['t'])
    ranked = sorted(boxes,key=area,reverse=True)
    if ranked and area(ranked[0]) >= .06 and (len(ranked)==1 or area(ranked[1]) <= area(ranked[0])*.32):
        b = ranked[0]
        bw,bh = (b['r']-b['l'])*w,(b['b']-b['t'])*h
        if bw <= 1.35*bh:
            x,y,d = b['x']*w,(b['t']+b['b'])*h/2,.61*max(bw,bh)
            out['part'] = embed(im,(max(0.,x-d),max(0.,y-d),min(w,x+d),min(h,y+d)))
    return out

def decode(data,fmt):
    with Image.open(io.BytesIO(data),formats=[fmt]) as pic:
        if max(pic.size)>1024 or min(pic.size)<16 or getattr(pic,'n_frames',1)!=1:
            raise ValueError()
        return pic.convert("RGB")

def application(env,start):
    def reply(status,obj):
        body=json.dumps(obj,separators=(',',':'),allow_nan=False).encode('ascii')
        start(status,[('Content-Type','application/json'),('Cache-Control','no-store'),('Content-Length',str(len(body)))])
        return [body]
    if env['REQUEST_METHOD']=='GET' and env['PATH_INFO']=='/ready':
        return reply('200 OK',{'ready':True})
    if env['REQUEST_METHOD']!='POST' or env['PATH_INFO']!='/recognize':
        return reply('404 Not Found',{})
    if env.get('HTTP_X_STREET')!='still-v1' or env.get('HTTP_ORIGIN')!=ORIGIN:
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
            output=infer(im)
        output['computeMs']=round(1000*(monotonic()-before))
        return reply('200 OK',output)
    except Exception:
        return reply('500 Internal Server Error',{})
    finally:
        running.release()

if __name__=='__main__':
    infer(Image.new('RGB',(384,256)))
    serve(application,host='127.0.0.1',port=8843,threads=2,connection_limit=16,
          max_request_body_size=MAX_BYTES+1024,inbuf_overflow=2*1024**2,
          channel_timeout=12,cleanup_interval=3,max_request_header_size=8192,expose_tracebacks=False)

