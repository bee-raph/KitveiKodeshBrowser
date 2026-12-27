"""Register the hidden PDF word layer against visible spaces between words."""
from collections import defaultdict
from statistics import median
from math import sqrt
import numpy as np


def correlation(ink, boxes, x0):
    """Phi coefficient for the printed horizontal projection vs a word mask."""
    mask = np.zeros(len(ink), dtype=bool)
    for l, _, r, _ in boxes:
        mask[max(0,round(2*l)-x0):max(0,round(2*r)-x0)] = True
    n = len(mask)
    a, b = np.count_nonzero(ink), np.count_nonzero(mask)
    denom = sqrt(a*(n-a)*b*(n-b))
    return (n*np.count_nonzero(ink & mask)-a*b)/denom if denom else 0


def register(columns, words, image):
    # The hidden layer can drift across the halfway point between two
    # baselines. Test nearby OCR lines against the *visible* horizontal gaps.
    # No source text or candidate cut is used to estimate the displacement.
    bins = defaultdict(list)
    for word in words:
        bins[int(word[1]//10)].append(word)
    grid = defaultdict(list)
    for col in columns:
        rows = col['rows']
        votes = {}
        for i,(l,y,r,h) in enumerate(rows):
            if r-l<35 or h<4:continue
            x0=max(0,round(2*l))
            cy=round(2*y)
            rad=max(3,round(.63*min(h,15)))
            strip=image[max(0,cy-rad):cy+rad,x0:round(2*r)]
            ink=(strip<165).sum(axis=0)>=2
            nearby=[]
            radius=min(13,h*1.55)
            for b in range(int((y-radius)//10),int((y+radius)//10)+1):
                nearby.extend(w for w in bins[b] if l-1<=(w[0]+w[2])/2<=r+1 and abs(w[1]-y)<=radius)
            groups=[]
            for word in sorted(nearby,key=lambda w:w[1]):
                if not groups or word[1]-groups[-1][0][1]>h*.43:
                    groups.append([])
                groups[-1].append(word)
            scores=sorted(((correlation(ink,g,x0),y-median(w[1] for w in g))
                           for g in groups if len(g)>=3),reverse=True)
            if scores and scores[0][0]>=.38 and (len(scores)==1 or scores[0][0]-scores[1][0]>=.15):
                votes[i]=scores[0][1]
        shifts=[]
        for i,(l,y,r,h) in enumerate(rows):
            samples=[]
            for j in range(max(0,i-5),min(len(rows),i+6)):
                a,b,d,_=rows[j]
                if j in votes and abs(b-y)<65 and min(r,d)-max(l,a)>.65*max(r-l,d-a):
                    samples.append(votes[j])
            shift=0
            if len(samples)>=3:
                m=median(samples)
                if abs(m)>=1 and sum(abs(v-m)<1.6 for v in samples)>=.7*len(samples):
                    shift=round(m,2)
            shifts.append(shift)
            center=y-shift
            for band in range(int((center-h*.65)//5),int((center+h*.65)//5)+1):
                grid[band].append((l,center,r,h,col['print'][i]))
        col['registration']=shifts
    for a,y,b,word in words:
        x=(a+b)/2
        best=None
        score=.65
        for l,cy,r,h,line in grid[int(y//5)]:
            gap=abs(cy-y)/h
            if l-1<=x<=r+1 and gap<score:
                best,score=line,gap
        if best is not None:best.append((x,word))
