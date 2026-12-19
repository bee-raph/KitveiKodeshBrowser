"""Synthetic print with known fragment, column and missing-row ground truth."""
import unittest
from unittest.mock import patch

import numpy as np

from printed_lines import S, reconstruct


def fragment(left, top, right, bottom):
    return dict(zip(('x0','y0','x1','y1'),(v/S for v in (left,top,right,bottom))))


class ReconstructionTest(unittest.TestCase):
    def test_wrapping_and_sources(self):
        ink = np.zeros((700,540), dtype='uint8')
        source = []
        def line(left, y, right):
            for x in range(left,right-7,11):
                ink[y:y+16,x:x+7]=1
        for i in range(18):
            y=60+i*30
            if i<10:
                line(60,y,250)
                line(291,y,480)
                if i==3: # one rectangle incorrectly spanning two columns
                    source.append(fragment(60,y,480,y+16))
                elif i==5: # two fragments on the left, right line missing
                    source.extend([fragment(60,y,140,y+16),fragment(150,y,250,y+16)])
                else:
                    source.extend([fragment(60,y,250,y+16),fragment(291,y,480,y+16)])
            else:
                line(60,y,480)
                if i==13: # merged vertical pair
                    source.append(fragment(60,y,480,y+46))
                elif i!=14:
                    source.append(fragment(60,y,480,y+16))
        with patch('printed_lines.raster',return_value=ink):
            rows,links,columns=reconstruct(None,source)
        self.assertEqual(len(rows),28)
        self.assertEqual(len(set(c[0] for c in columns)),3)
        for i in range(18):
            group=[j for j,(_,y,_,b) in enumerate(rows) if y<=68+i*30<b]
            self.assertEqual(len(group),2 if i<10 else 1)
            if i<10:
                self.assertTrue(all(rows[j][2]<270 or rows[j][0]>270 for j in group))
            if i==3:
                self.assertEqual([links[j] for j in group],[[6],[6]])
            if i==5:
                self.assertEqual(sorted(len(links[j]) for j in group),[0,2])
        self.assertEqual(links[-5],links[-4])
        self.assertTrue(links[-5])


if __name__=='__main__':
    unittest.main()
