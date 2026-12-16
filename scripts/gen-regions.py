# Generates src/lib/compare/regionDefs.ts region vertex lists from MediaPipe canonical_face_model.obj
# Usage: python3 scripts/gen-regions.py canonical_face_model.obj > regions.json
import sys, json
V=[tuple(map(float,l.split()[1:4])) for l in open(sys.argv[1]) if l.startswith('v ')]
def sel(f): return [i for i,(x,y,z) in enumerate(V) if f(x,y,z)]
# canonical: x + = patient's LEFT (index 263/362 have +x), y up, z toward camera
R={
 "nasal_dorsum": sel(lambda x,y,z: abs(x)<0.7 and -0.3<y<3.0 and z>5.0),
 "nasal_tip": sel(lambda x,y,z: abs(x)<1.1 and -1.9<y<-0.3 and z>6.2),
 "alar_R": sel(lambda x,y,z: -2.2<x<-1.0 and -1.9<y<-0.2 and z>4.4),
 "alar_L": sel(lambda x,y,z: 1.0<x<2.2 and -1.9<y<-0.2 and z>4.4),
 "perinasal_R": sel(lambda x,y,z: -3.3<x<-2.0 and -2.6<y<0.6),
 "perinasal_L": sel(lambda x,y,z: 2.0<x<3.3 and -2.6<y<0.6),
 "infraorbital_R": sel(lambda x,y,z: -4.8<x<-1.6 and 0.6<y<1.9 and z>1.5),
 "infraorbital_L": sel(lambda x,y,z: 1.6<x<4.8 and 0.6<y<1.9 and z>1.5),
 "periorbital_R": sel(lambda x,y,z: -5.2<x<-1.3 and 1.9<y<4.2 and z>1.0),
 "periorbital_L": sel(lambda x,y,z: 1.3<x<5.2 and 1.9<y<4.2 and z>1.0),
 "cheek_R": sel(lambda x,y,z: -6.5<x<-3.3 and -3.5<y<0.6),
 "cheek_L": sel(lambda x,y,z: 3.3<x<6.5 and -3.5<y<0.6),
 "upper_lip": sel(lambda x,y,z: abs(x)<2.3 and -3.7<y<-2.1 and z>4.5),
 "lower_lip": sel(lambda x,y,z: abs(x)<2.0 and -5.4<y<-4.2 and z>4.6),
 "chin": sel(lambda x,y,z: abs(x)<2.2 and -9.5<y<-6.3),
 "jawline_R": sel(lambda x,y,z: -6.8<x<-2.2 and -9.0<y<-4.6 and z<4.0),
 "jawline_L": sel(lambda x,y,z: 2.2<x<6.8 and -9.0<y<-4.6 and z<4.0),
 "forehead": sel(lambda x,y,z: abs(x)<4.0 and 5.2<y<8.5),
}
for k,v in R.items(): print(k,len(v), file=sys.stderr)
print(json.dumps(R))
