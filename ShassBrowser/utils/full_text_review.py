"""Independent validation. Re-read only changed scan rows with Tesseract."""
import atexit
import ctypes as ct
import ctypes.util
import json, sys, os, base64
from multiprocessing import Pool
from pathlib import Path
from full_text import OUT, volume
from vilna_pdf import load_map, locate, COLLECTION_MAP
from scan_catalog import clean
import pymupdf as fitz
import numpy as np

os.environ['OMP_THREAD_LIMIT'] = '1'


def init(model='best'):
    global api, handle
    lib = ct.CDLL(ct.util.find_library('tesseract') or '/opt/homebrew/lib/libtesseract.dylib')
    p, i, s = ct.c_void_p, ct.c_int, ct.c_char_p
    api = {}
    for name, result, args in [
        ('BaseAPICreate',p,[]), ('BaseAPIDelete',None,[p]), ('BaseAPIInit3',i,[p,s,s]),
        ('BaseAPISetPageSegMode',None,[p,i]), ('BaseAPISetImage',None,[p,p,i,i,i,i]),
        ('BaseAPIGetUTF8Text',p,[p]), ('DeleteText',None,[p]), ('BaseAPIClearAdaptiveClassifier',None,[p])
    ]:
        fn = getattr(lib, 'Tess'+name)
        fn.restype, fn.argtypes = result, args
        api[name] = fn
    handle = api['BaseAPICreate']()
    atexit.register(api['BaseAPIDelete'],handle)
    if api['BaseAPIInit3'](handle,os.fsencode(OUT/model),b'heb'):
        raise RuntimeError('Missing heb.traineddata')
    api['BaseAPISetPageSegMode'](handle,7)


def distance(a,b):
    row=list(range(len(b)+1))
    for i,x in enumerate(a):
        nxt=[i+1]
        for j,y in enumerate(b):
            nxt.append(min(row[j+1]+1,nxt[j]+1,row[j]+(x!=y)))
        row=nxt
    return row[-1]


def review(task, zoom=4):
    ref, path, number, changes=task
    page=volume(path)[number-1]
    result=[]
    pix=page.get_pixmap(matrix=fitz.Matrix(zoom,zoom),colorspace=fitz.csGRAY)
    im=np.frombuffer(pix.samples_mv,np.uint8).reshape(pix.height,pix.width)
    for k,t,(l,y,r,h),a,b in changes:
        strip=im[max(0,round((y-.51*h)*zoom)):round((y+.51*h)*zoom),max(0,round(l*zoom)):round(r*zoom)]
        image=np.pad(strip,10,constant_values=255)
        height,width=image.shape
        api['BaseAPIClearAdaptiveClassifier'](handle)
        api['BaseAPISetImage'](handle,image.ctypes.data,width,height,1,width)
        ptr=api['BaseAPIGetUTF8Text'](handle)
        text=clean(ct.string_at(ptr).decode()) if ptr else ''
        if ptr: api['DeleteText'](ptr)
        old,new=a.replace(' ',''),b.replace(' ','')
        da,db=distance(text,old),distance(text,new)
        png=fitz.Pixmap(fitz.csGRAY,width,height,image.tobytes(),False).tobytes('png')
        result.append([ref,k,t+1,a,b,da,db,text,base64.b64encode(png).decode()])
    return result


def jobs(root):
    mapping=load_map(root,COLLECTION_MAP)
    plans=json.loads((OUT/'proposals.json').read_text())
    with (OUT/'registered.jsonl').open() as f:
        for line in f:
            ref,_,cols=json.loads(line)
            if ref not in plans:continue
            changes=[]
            for col in cols:
                k=col['k']
                if str(k) not in plans[ref]:continue
                old=col['cuts']
                new=old.copy()
                for t,n in plans[ref][str(k)]:
                    new[t]=n
                for i,row in enumerate(col['rows']):
                    if old[i:i+2]==new[i:i+2]:continue
                    changes.append([k,i,row,*[' '.join(col['words'][p[i]:p[i+1]]) for p in (old,new)]])
            yield ref,*locate(mapping,ref),changes


if __name__=='__main__':
    init()
    with Pool(7,initializer=init) as pool,(OUT/'best.jsonl').open('w') as dst:
        for batch in pool.imap(review,jobs(Path(sys.argv[1]))):
            for record in batch:
                print(json.dumps(record,ensure_ascii=False),file=dst)
