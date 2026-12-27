import unittest
import numpy as np
from registration import register


class RegistrationTests(unittest.TestCase):
    def test_subline_drift(self):
        # Text on alternating lines has different spaces. The hidden centers
        # are closer to the preceding baseline on every row.
        image=np.full((220,240),255,dtype=np.uint8)
        rows,words=[],[]
        for i in range(8):
            y=20+i*10
            rows.append([0,y,120,9])
            for j in range(4):
                l=j*30+(13 if i%2 else 0)
                image[2*y-6:2*y+6,2*l:2*l+30]=0
                words.append((l,y-5.6,l+15,str(i)))
        c={'rows':rows,'print':[[] for _ in rows]}
        register([c],words,image)
        self.assertEqual(c['registration'],[5.6]*8)
        for i,assigned in enumerate(c['print']):
            self.assertEqual([w for _,w in assigned],[str(i)]*4)

    def test_no_space_evidence_keeps_nearest_row(self):
        c={'rows':[[2,10,102,8],[2,20,102,8]],'print':[[],[]]}
        register([c],[(5,12,10,'word')],np.full((100,220),255))
        self.assertEqual(c['registration'],[0,0])
        self.assertEqual(c['print'],[[(7.5,'word')],[]])


if __name__=='__main__':
    unittest.main()
