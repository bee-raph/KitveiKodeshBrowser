"""Trace the visible print, then associate source fragments without changing them."""
from collections import defaultdict
import cv2 as cv
import numpy as np
import pymupdf as fitz

S = 3  # pixels per PDF point


def runs(mask):
    edges = np.flatnonzero(np.diff(np.r_[False,mask,False]))
    return zip(edges[::2].tolist(),edges[1::2].tolist())


def raster(page):
    pix = page.get_pixmap(matrix=fitz.Matrix(S,S), colorspace=fitz.csGRAY, alpha=False, annots=False)
    raw = np.frombuffer(pix.samples,np.uint8).reshape(pix.height,pix.width)
    return cv.threshold(raw,0,1,cv.THRESH_BINARY_INV|cv.THRESH_OTSU)[1]


def gutters(ink):
    # A gutter is locally white across several consecutive lines. Opening
    # along y preserves its ends so columns can change width within a page.
    sparse = cv.boxFilter(ink,cv.CV_32S,(11,75),normalize=False) < 12
    white = (cv.boxFilter(ink,cv.CV_32S,(7,11),normalize=False)<3).astype('uint8')
    broad = cv.morphologyEx(white,cv.MORPH_OPEN,np.ones((96,18),'uint8'))
    narrow = cv.morphologyEx(sparse.astype('uint8'),cv.MORPH_OPEN,np.ones((77,4),'uint8'))
    # At a shoulder the line above or below can extend into the gap.
    # Only clip a row where that row also has a local break in ink.
    clear = cv.boxFilter(ink,cv.CV_32S,(5,15),normalize=False) <= 2
    channels=cv.dilate(narrow|broad,np.ones((37,5),'uint8'))
    return cv.morphologyEx(channels & clear.astype('uint8'),cv.MORPH_OPEN,np.ones((1,5),'uint8'))


def trace(ink):
    height,width = ink.shape
    gaps = gutters(ink)
    # Recompute the x partition every 3 pt. A row may cross the boundary
    # of a sampling window, hence the vertical padding and duplicate check.
    step = 3*S
    found = []
    for pos in range(step//2,height,step):
        top = max(0,pos-11*S)
        stop = min(height,pos+11*S)
        for left,right in runs(gaps[pos]==0):
            if right-left < 10*S:
                continue
            strip=ink[top:stop,left:right]
            density = cv.reduce(strip,1,cv.REDUCE_SUM, dtype=cv.CV_32S).ravel()/(right-left)
            profile=np.convolve(density,(.25,.5,.25),mode='same')
            mask=profile>.056
            mask[1:-1] |= mask[:-2]&mask[2:]
            for a,b in runs(mask):
                mid=(a+b)/2+top
                if abs(mid-pos)>step*.65 or not 6<=b-a<=45 or profile[a:b].max()<.14:
                    continue
                cols=np.flatnonzero(np.count_nonzero(strip[a:b],axis=0)>=2)
                if len(cols)<10 or cols[-1]-cols[0]<8*S:
                    continue
                x=max(0,left+int(cols[0])-2)
                r=min(width,left+int(cols[-1])+3)
                # Bound padding by whitespace on each side.
                pad=min(5,max(2,round((b-a)*.23)))
                for _ in range(pad):
                    if a>0 and not mask[a-1]:a-=1
                    if b<len(mask) and not mask[b]:b+=1
                found.append((x,a+top,r,b+top,left,right))
    # Keep the longest consistent observation at a column transition.
    keep=[]
    for row in sorted(found,key=lambda v: (v[2]-v[0]),reverse=True):
        x,y,r,t,_,_=row
        if any(abs(y+t-b-d)<.75*min(t-y,d-b) and
               min(r,c)-max(x,a)>.4*(r-x) for a,b,c,d,_,_ in keep):
            continue
        keep.append(row)
    return sorted(keep,key=lambda v: ((v[1]+v[3])/2,-v[2]))


def join_rows(ink, rows, fragments):
    # Estimate persistent gutters over five to eight baselines. Use the
    # longer window on either side so a shoulder can terminate at this row.
    quiet=cv.boxFilter(ink,cv.CV_32S,(9,155),normalize=False)<22
    height=ink.shape[0]
    fx,fy,fr,fb=fragments.T
    # An empty space left above/below a heading is not a column break.
    # Count the ink on both sides before treating white space as a gutter.
    def barrier(u,x,mid):
        if x-u<10:return False
        gap=quiet[max(0,mid-58):min(height,mid+59):15,u:x]
        if not gap.any():return False
        top=max(0,mid-78)
        low=mid+78
        left=ink[top:low,max(0,u-45):u]
        right=ink[top:low,x:x+45]
        return min(left.mean(),right.mean()) > .083

    out=[]
    for x,y,r,b in sorted(rows,key=lambda v:v[0]):
        mid=(y+b)//2
        h=b-y
        best=None
        for j,(l,t,u,v) in enumerate(out):
            gap=x-u
            if not -3<=gap<=S*26 or abs(y+b-t-v)>.43*min(h,v-t):
                continue
            if min(h,v-t)<.65*max(h,v-t):
                continue
            bridged = gap>9 and np.any((fx<=u-4)&(fr>=x+4)&(fy<=mid)&(fb>=mid))
            if gap>9 and barrier(u,x,mid):
                if not bridged:
                    continue
                # Reject false channels above and below isolated headings.
                neighborhood=ink[max(0,mid-120):mid+120,max(0,u-30):x+30]
                if (neighborhood.mean(axis=1)>.09).sum()>82:
                    continue
            if gap>9 and not bridged:
                # A real column has a corridor of whitespace as well as
                # local separation on this line. Keep substantial gaps.
                if gap>=S*9:
                    continue
                if gap>=16 and (u-l>80 and r-x>80):
                    # Also protect the short-lived central gutter at the
                    # top of a daf where only two or three rows are split.
                    if ink[max(0,mid-32):mid+32,u+2:x-2].mean()<.012:
                        continue
            if best is None or gap<best[0]:
                best=gap,j
        if best is not None:
            _,j=best
            l,t,u,v=out[j]
            out[j]=(l,min(y,t),r,max(b,v))
        else:
            out.append((x,y,r,b))
    return sorted(out,key=lambda v: ((v[1]+v[3])/2,-v[2]))


def associate(rows, fragments):
    # Many-to-many geometry: a line can contain numerous source boxes and
    # a source box can contain material belonging to several visible rows.
    links=[[] for _ in rows]
    x,y,r,b=fragments.T
    for i,(a,t,c,d) in enumerate(rows):
        dx=np.minimum(c,r)-np.maximum(a,x)
        dy=np.minimum(d,b)-np.maximum(t,y)
        hits=(dx>=.42*np.minimum(c-a,r-x)) & (dy>=.54*np.minimum(d-t,b-y))
        links[i]=np.flatnonzero(hits).tolist()
    return links


def supplement(ink, rows, fragments):
    # Recover small initials, short rows and edge pieces missed by the
    # projection. Do not lay a full old rectangle across separated lines.
    free=ink.copy()
    for a,t,c,d in rows:
        free[t:d,a:c]=0
    for x,y,r,b in fragments.tolist():
        patch=free[y:b,x:r]
        n=cv.countNonZero(patch) if patch.size else 0
        if n<6 or n<.045*patch.size:
            continue
        cols=np.flatnonzero(np.count_nonzero(patch,axis=0)>=2)
        if not len(cols):
            continue
        for section in np.split(cols,np.flatnonzero(np.diff(cols)>12)+1):
            a=x+int(section[0])
            c=x+int(section[-1])+1
            if c-a<3:
                continue
            if cv.countNonZero(free[y:b,a:c]) < .65*cv.countNonZero(ink[y:b,a:c]):
                continue
            rows.append((a,y,c,b))
            free[y:b,a:c]=0
    return rows


def columns(rows):
    """Group consecutive lines with stable edges into page-local column spans."""
    tracks=[]
    labels=[]
    for i,(a,t,c,d) in enumerate(rows):
        choice=None
        for j,track in enumerate(tracks):
            x,y,r,b=rows[track[-1]]
            if t-b>max(24,1.6*(b-y)) or t < b-.25*(d-t):
                continue
            l0,_,r0,_=rows[track[0]]
            if abs(l0-a)>8*S or abs(r0-c)>8*S:
                continue
            score=abs(x-a)+abs(r-c)+abs(t-b)
            if choice is None or score<choice[0]:
                choice=score,j
        if choice is None:
            labels.append(len(tracks))
            tracks.append([i])
        else:
            labels.append(choice[1])
            tracks[choice[1]].append(i)
    # Attach a short last line to a preceding column only when contained.
    for j,track in enumerate(tracks):
        if len(track)!=1:
            continue
        i=track[0]
        a,t,c,d=rows[i]
        for k in range(i-1,-1,-1):
            x,y,r,b=rows[k]
            if t-y>65:break
            if len(tracks[labels[k]])<2 or tracks[labels[k]][-1]!=k:continue
            if -3<=t-b<=12 and a>=x-5 and abs(c-r)<=12:
                labels[i]=labels[k]
                tracks[labels[k]].append(i)
                track.clear()
                break
    extents={}
    for j,track in enumerate(tracks):
        if track:
            extents[j]=(min(rows[i][0] for i in track),max(rows[i][2] for i in track))
    return [(label,*extents[label]) for label in labels]


def reconstruct(page, source):
    ink=raster(page)
    height,width=ink.shape
    fragments=np.rint(np.array([[l[k] for k in ('x0','y0','x1','y1')] for l in source])*S).astype(int)
    rows=[]
    for x,y,r,b,_,_ in trace(ink):
        # Avoid page frames and long horizontal rules.
        if (b-y<11 and r-x>8*(b-y) and ink[y:b,x:r].mean(1).max()>.75):
            continue
        if (y<height*.015 or b>height*.985) and b-y<18:
            continue
        rows.append((x,y,r,b))
    rows=join_rows(ink,supplement(ink,rows,fragments),fragments)
    links=associate(rows,fragments)
    return rows,links,columns(rows)
