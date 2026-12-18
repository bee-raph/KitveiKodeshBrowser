"""Estimate physical Vilna print regions from geometry alone."""
import argparse
from collections import Counter
from pathlib import Path
import sqlite3

from sklearn.ensemble import RandomForestClassifier
import numpy as np

from layout_db import DEFAULT_DB

# Hand-measured on a 300 by 400 grid. Each entry gives body bounds followed
# by one or more Gemara rectangles. Omit ambiguous wide commentary from side QA.
TRAIN = {
    'Keritot 10a': [(65,25,249,348),(117,44,196,92),(65,92,196,228)],
    'Keritot 18b': [(54,25,237,279),(107,46,186,167),(107,167,237,259),(54,259,237,279)],
    'Keritot 3b': [(55,24,239,337),(108,45,188,267),(55,267,239,337)],
    'Arakhin 4a': [(53,24,255,346),(111,47,197,325)],
    'Horayot 10b': [(57,16,246,304),(112,39,192,174),(57,174,246,304)],
    'Meilah 10a': [(41,20,241,279),(98,40,184,136)],
    'Meilah 3b': [(41,20,241,270),(98,40,184,142)],
    'Berakhot 2a': [(54,24,253,314),(111,49,196,268)],
    'Shabbat 62b': [(51,23,251,338),(109,47,251,303)],
    'Yevamot 71b': [(50,23,251,356),(107,45,193,281)],
    'Bava Batra 63a': [(52,21,256,340),(111,44,198,165)],
    'Gittin 76a': [(52,24,253,350),(109,48,196,236),(52,236,196,297)],
    'Sotah 46a': [(51,22,254,343),(110,44,196,217),(51,217,254,343)],
    'Nedarim 2a': [(50,24,248,305),(106,49,192,119)],
    'Ketubot 48b': [(46,19,247,339),(106,44,190,295)],
    'Yevamot 121a': [(54,14,255,276),(54,34,198,270)],
    'Yevamot 100b': [(54,14,255,293),(112,33,255,256)],
    'Pesachim 57a': [(50,21,252,316),(109,44,195,221),(50,221,195,287)],
    'Chullin 93b': [(50,22,253,359),(108,44,194,318),(108,318,253,357)],
    'Menachot 55b': [(50,22,249,365),(107,44,192,263),(50,263,192,293)],
    'Sanhedrin 90b': [(43,25,245,350),(104,47,187,222),(43,222,245,350)],
    'Yoma 21a': [(49,21,250,317),(106,44,193,196),(49,196,193,246)],
    'Kiddushin 40a': [(51,22,251,331),(108,45,194,111),(51,111,194,291),(51,291,251,331)],
    'Yevamot 122b': [(45,25,255,179),(105,45,195,104),(105,104,255,139),(45,139,255,179)],
    'Niddah 58a': [(49,17,264,343),(111,39,202,313)],
}
HOLDOUT = {
    'Keritot 24b': [(57,23,242,282),(110,46,190,205),(110,205,242,267)],
    'Meilah 16a': [(41,20,241,273),(98,39,184,121)],
    'Shabbat 128a': [(54,26,258,355),(113,47,199,243),(113,243,258,326),(54,326,258,355)],
    'Bava Metzia 57a': [(56,25,260,356),(115,47,202,258)],
    'Zevachim 42b': [(50,21,248,360),(107,44,192,199)],
    'Eruvin 11b': [(46,25,248,319),(104,48,191,95),(104,95,248,272),(46,272,248,298)],
    'Yevamot 94a': [(55,15,255,279),(112,34,198,234)],
    'Bava Batra 170a': [(53,23,255,328),(111,46,198,323)],
}
ROLES = ('other','gemara','rashi','tosafot')
SCHEMA = """
CREATE TABLE IF NOT EXISTS line_roles(
 page_id INTEGER NOT NULL, printed_seq INTEGER NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('other','gemara','rashi','tosafot')),
 confidence REAL NOT NULL CHECK(confidence BETWEEN 0 AND 1),
 PRIMARY KEY(page_id,printed_seq),
 FOREIGN KEY(page_id,printed_seq) REFERENCES printed_lines(page_id,seq) ON DELETE CASCADE
) WITHOUT ROWID
"""


def geometry(db, ref):
    pid,w,h = db.execute('SELECT id,width,height FROM pages WHERE ref=?',(ref,)).fetchone()
    data = db.execute('''SELECT seq,x0,y0,x1,y1,column_left,column_right,column_id
                         FROM printed_lines WHERE page_id=? ORDER BY seq''',(pid,)).fetchall()
    if not data:
        raise ValueError('Reconstruct '+ref+' before classification')
    seq,l,t,r,b,left,right,col = np.asarray(data).T
    scale = 300/w
    x,y = (l+r)*scale/2,(t+b)*200/h
    l,r,left,right = (v*scale for v in (l,r,left,right))
    height = (b-t)*scale
    # Use the center of the column for short lines near its ends.
    cx = (left+right)/2
    mid = (t+b)*scale/2
    count = np.bincount(col.astype(int))[col.astype(int)]
    # Nearest rows above and below, including across changes in column width.
    # Limit distance to avoid crossing unrelated blocks.
    order = mid.argsort()
    pos = order.argsort()
    ids = order[np.clip(pos[:,None]+np.arange(-14,15),0,len(mid)-1)]
    dist = mid[ids]-mid[:,None]
    hit = (l[ids]<x[:,None]) & (r[ids]>x[:,None])
    up = np.where(hit & (dist < -1),-dist,15).min(axis=1)
    down = np.where(hit & (dist > 1),dist,15).min(axis=1)
    mask = hit & (abs(dist)<13)
    local = (height[ids]*mask).sum(axis=1)/mask.sum(axis=1)
    features = np.column_stack([x,y,l,r,left,right,cx,r-l,right-left,
        abs(x-150),abs(cx-150),height,local,up,down,np.minimum(up,down),
        np.minimum(l,300-r),np.minimum(left,300-right),count,
        (height/np.median(height)),local/np.median(height)])
    return pid,seq.astype(int),x,y,cx,right-left,features.astype('float32')


def target(ref, data, boxes):
    _,_,x,y,_,width,_ = data
    def inside(box):
        l,t,r,b = box
        return (x>=l)&(x<r)&(y>=t)&(y<b)
    body = inside(boxes[0])
    main = np.logical_or.reduce([inside(box) for box in boxes[1:]])
    inner = (x>(boxes[0][0]+boxes[0][2])/2) == ref.endswith('a')
    return np.where(main,1,np.where(body,np.where(inner,2,3),0))


def train(db):
    features,labels = [],[]
    for ref,boxes in TRAIN.items():
        data = geometry(db,ref)
        features.append(data[-1])
        labels.append(np.minimum(target(ref,data,boxes),2))
    model = RandomForestClassifier(n_estimators=80,max_depth=14,min_samples_leaf=3,random_state=42)
    model.fit(np.vstack(features),np.concatenate(labels))
    return model


def predict(model, ref, data):
    _,_,x,y,cx,width,features = data
    votes = model.predict_proba(features)
    role = votes.argmax(axis=1)
    score = votes.max(axis=1)/votes.sum(axis=1)
    side = (cx+x)/2
    left = (role==2)&(width<125)&(side<150)
    right = (role==2)&(width<125)&(side>=150)
    role[left if ref.endswith('a') else right] = 3
    # A commentary spanning both sides usually continues the adjacent column.
    wide = (role==2)&(width>=125)
    for i in np.flatnonzero(wide):
        dl = np.min(abs(y[left]-y[i]),initial=400)
        dr = np.min(abs(y[right]-y[i]),initial=400)
        if abs(dl-dr)>4 and ((dl<dr)==ref.endswith('a')):
            role[i] = 3
    score[wide] = np.minimum(score[wide],0.5)
    return role,score


def validate(db,model):
    matrix = np.zeros((4,4),int)
    for ref,boxes in HOLDOUT.items():
        data = geometry(db,ref)
        truth = target(ref,data,boxes)
        pred,_ = predict(model,ref,data)
        keep = (truth<2)|(data[5]<125)
        np.add.at(matrix,(truth[keep],pred[keep]),1)
        print(ref,keep.sum(),round(100*np.mean(pred[keep]==truth[keep]),1))
    print(ROLES,'expected rows, predicted columns')
    print(matrix)


def build(path, check=False):
    with sqlite3.connect(path) as db:
        db.execute('PRAGMA foreign_keys=ON')
        model = train(db)
        validate(db,model)
        if check:
            return
        db.execute(SCHEMA)
        counts = Counter()
        refs = db.execute('SELECT ref FROM pages ORDER BY id').fetchall()
        for i,(ref,) in enumerate(refs):
            data = geometry(db,ref)
            role,score = predict(model,ref,data)
            counts.update(role.tolist())
            db.executemany('INSERT OR REPLACE INTO line_roles VALUES(?,?,?,?)',
                ((data[0],int(j),ROLES[k],float(v)) for j,k,v in zip(data[1],role,score,strict=True)))
            if i%1000==999:
                print(i+1,flush=True)
        print({ROLES[k]:v for k,v in counts.items()})


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db',type=Path,default=DEFAULT_DB)
    parser.add_argument('--check',action='store_true')
    args = parser.parse_args()
    build(args.db,args.check)
