"""Refine measured PDF rectangles using only the rendered image."""
import cv2 as cv
import numpy as np
import pymupdf as fitz

SCALE = 3  # 216 dpi. Independent of the 288 dpi Poppler audit.


def vertical(profile, center, height):
    # A local threshold accounts for small or faint Rashi type. Look for
    # one band of ink bounded by the whitespace on either side of the row.
    smooth = np.convolve(profile, (.25,.5,.25), mode="same")
    peak = smooth[center-height//3:center+height//3+1].max()
    if peak < .07:
        return None
    threshold = max(.038, min(.105, peak*.19))
    on = smooth > threshold
    on[1:-1] |= on[:-2] & on[2:]
    boundaries = np.flatnonzero(on[1:] != on[:-1])+1
    best = None
    if on[0]:
        boundaries = boundaries[1:]
    for a,b in zip(boundaries[::2], boundaries[1::2]):
        h = b-a
        delta = abs((a+b)/2-center)
        if h < max(4, .30*height) or h > 1.29*height or delta > height*.425:
            continue
        score = delta + .35*abs(h - height*.74)
        if best is None or score < best[0]:
            best = score, a, b
    if best is None:
        return None
    _, a, b = best
    # Capture ascenders without extending to the next line's letter bodies.
    pad = min(5, max(2, round(height*.16)))
    for _ in range(pad):
        if a > 0 and smooth[a-1] < threshold:
            a -= 1
        if b < len(profile) and smooth[b] < threshold:
            b += 1
    return int(a), int(b)


def horizontal(ink, x, y, r, b):
    # Restrict each correction to the first or last glyph near the original
    # endpoint. Never bridge a gutter to pick up a different column.
    reach = min(6, (b-y)//4)
    left, right = max(0,x-reach), min(ink.shape[1],r+reach)
    cols = np.flatnonzero(np.count_nonzero(ink[y:b,left:right], axis=0) >= 2) + left
    if len(cols) < 3:
        return x,r
    a = max(left, int(cols[0])-1)
    z = min(right, int(cols[-1])+2)
    return (a if abs(a-x)<=reach else x, z if abs(z-r)<=reach else r)


def refine(page, rows):
    """Return one rectangle for each input row, in unchanged sequence order."""
    pix = page.get_pixmap(matrix=fitz.Matrix(SCALE,SCALE), colorspace=fitz.csGRAY,
                          alpha=False, annots=False)
    gray = np.frombuffer(pix.samples, np.uint8).reshape(pix.height,pix.width)
    _, ink = cv.threshold(gray, 0, 1, cv.THRESH_BINARY_INV | cv.THRESH_OTSU)
    width, height = page.rect.width, page.rect.height
    result = []
    for row in rows:
        x0,y0,x1,y1,baseline,*rest = row
        x,y,r,b = (round(v*SCALE) for v in row[:4])
        x,y,r,b = max(x,0),max(y,0),min(r,pix.width),min(b,pix.height)
        h = b-y
        if r-x < 9 or h < 9 or h > 72:
            result.append(row)
            continue
        top = max(0,y-h)
        strip = ink[top:b+h, x:r]
        profile = cv.reduce(strip,1,cv.REDUCE_SUM,dtype=cv.CV_32S).ravel()/(r-x)
        band = vertical(profile,(b+y)//2-top,h)
        if band is None:
            result.append(row)
            continue
        start, stop = top+band[0], top+band[1]
        a,z = horizontal(ink,x,start,r,stop)
        ynew, bnew = round(start/SCALE,3), min(height,round(stop/SCALE,3))
        if baseline is not None:
            baseline = round(min(bnew,max(ynew,baseline+(ynew+bnew-y0-y1)*.5)),3)
        result.append((round(a/SCALE,3),ynew,min(width,round(z/SCALE,3)),bnew,baseline,*rest))
    candidate = recover_strokes(ink, result, width, height)
    # Reject large regressions instead of silently replacing a good OCR page.
    before, overlap = coverage(ink, rows)
    after, new_overlap = coverage(ink, candidate)
    if after < before - .005 or new_overlap > overlap + .015:
        return [clipped(row, width, height) for row in rows]
    return candidate


def clipped(row, width, height):
    x,y,r,b,baseline,*rest = row
    x,y,r,b = max(0,x),max(0,y),min(width,r),min(height,b)
    if baseline is not None:
        baseline = max(y,min(b,baseline))
    return (x,y,r,b,baseline,*rest)


def coverage(ink, rows):
    counts = np.zeros_like(ink)
    for row in rows:
        x,y,r,b = (round(v*SCALE) for v in row[:4])
        counts[max(0,y):b,max(0,x):r] += 1
    total = max(1,cv.countNonZero(ink))
    return (cv.countNonZero(cv.bitwise_and(ink,ink,mask=counts))/total,
            cv.countNonZero(cv.bitwise_and(ink,ink,mask=cv.compare(counts,1,cv.CMP_GT)))/total)


def recover_strokes(ink, rows, width, height):
    """Recover nearby unclaimed strokes without expanding into another row."""
    remaining = ink.copy()
    rects = []
    for row in rows:
        x,y,r,b = (round(v*SCALE) for v in row[:4])
        x,y,r,b = max(0,x),max(0,y),min(r,ink.shape[1]),min(b,ink.shape[0])
        rects.append((x,y,r,b))
        remaining[y:b,x:r] = 0
    result = []
    for row,(x,y,r,b) in zip(rows,rects):
        x0,y0,x1,y1,baseline,*rest = row
        # Only grow into space that has ink and no strong competing box.
        pad = min(4, (b-y)//6)
        if pad and r-x >= 12:
            above = max(0,y-pad)
            top = remaining[above:y,x:r]
            bottom = remaining[b:b+pad,x:r]
            for patch,offset,sign in ((top,above,-1),(bottom,b,1)):
                n = cv.countNonZero(patch) if patch.size else 0
                if n < 2 or n < .025*(r-x):
                    continue
                if cv.countNonZero(ink[offset:offset+len(patch),x:r]) > n+2:
                    continue
                indices = np.flatnonzero(patch.any(axis=1))
                if sign < 0:
                    y0 = round((offset+int(indices[0]))/SCALE,3)
                else:
                    y1 = round((offset+int(indices[-1])+1)/SCALE,3)
                patch[:] = 0
        result.append(clipped((x0,y0,x1,y1,baseline,*rest),width,height))
    return result
