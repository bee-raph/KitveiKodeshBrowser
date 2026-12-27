"""Compare both horizontal edges of every physical line with PDF ink."""
from multiprocessing import Pool
from pathlib import Path
import json, sys
import numpy as np

OUT=Path('comparison/results/raw/full')
DIR=OUT/'edges'

def bounds(mask,l,r,gap,zoom=3):
    x=np.flatnonzero(mask)
    # Ignore isolated flecks and stems from adjacent baselines.
    if len(x)<6:return
    p=np.searchsorted(x,[l+2,r-2])
    if p[1]-p[0]<5:return
    gaps=np.flatnonzero(np.diff(x)>gap)
    before=gaps[gaps<p[0]]
    after=gaps[gaps>=p[1]-1]
    start=before[-1]+1 if before.size else 0
    stop=after[0] if after.size else len(x)-1
    return [round(x[start]/zoom,2),round((x[stop]+1)/zoom,2)]

def measure(page,extra=0):
    with np.load(DIR/(page['ref']+'.npz')) as z:
        light,dark=[np.unpackbits(z[name],axis=1) for name in ('light','dark')]
    out=[]
    for k,t,l,y,r,size,text,kind in page['rows']:
        cy=round(3*y)
        h=round(min(12,max(7,size))*(.85 if k else 1))
        gap=15 if k else 21
        gap+=extra
        pair=[]
        for im,rad,threshold in ((light,h,2),(dark,h-1,3)):
            band=im[max(0,cy-rad):cy+rad]
            projection=band.sum(0,dtype=np.uint8)>=threshold
            pair.append(bounds(projection,round(l*3),round(r*3),gap))
        out.append(pair)
    return json.dumps([page['ref'],out],separators=(',',':'))

if __name__=='__main__':
    source=OUT/('edges-'+sys.argv[1]+'.jsonl')
    with Pool(4) as pool:
        for i,result in enumerate(pool.imap(measure,map(json.loads,source.open()),chunksize=4)):
            print(result)
