"""Generate compact Latvia-only GeoJSON from geoBoundaries official Latvian Geoportal.
Usage: python scripts/latvia-boundary.py input.geojson
Simplification 5 metres approximate at Latvia latitude, rounded to 6 decimals.
"""
import json,sys,math
from pathlib import Path
src=json.load(open(sys.argv[1]))['features'][0]['geometry']
def simplify(ring):
    pts=[(x*math.cos(math.radians(57)),y) for x,y,*_ in ring]
    keep={0,len(pts)-1}; stack=[(0,len(pts)-1)];tol=(5/111320)**2
    while stack:
        a,b=stack.pop()
        x,y=pts[a];dx=pts[b][0]-x;dy=pts[b][1]-y;d=dx*dx+dy*dy
        peak=tol;best=None
        for i in range(a+1,b):
            px,py=pts[i]; t=max(0,min(1,((px-x)*dx+(py-y)*dy)/d)) if d else 0
            dist=(px-x-t*dx)**2+(py-y-t*dy)**2
            if dist>peak:peak=dist;best=i
        if best is not None:keep.add(best);stack.extend([(a,best),(best,b)])
    return [[round(ring[i][0],6),round(ring[i][1],6)] for i in sorted(keep)]
polys=src['coordinates'] if src['type']=='MultiPolygon' else [src['coordinates']]
out={"type":"MultiPolygon","coordinates":[[simplify(r) for r in p if len(r)>3] for p in polys]}
def encode(r):
    prev=[0,0]; out=[]
    for point in r:
        for i,v in enumerate(point):
            cur=round(v*1e6); delta=cur-prev[i]; prev[i]=cur; n=(delta<<1) if delta>=0 else ((-delta<<1)-1)
            while n>=32:out.append(chr(((n&31)|32)+63)); n>>=5
            out.append(chr(n+63))
    return ''.join(out)
Path('shared/latvia.json').write_text(json.dumps({"encoding":"polyline6","rings":[[encode(r) for r in p] for p in out['coordinates']]},separators=(',',':')))
print(sum(len(r) for p in out['coordinates'] for r in p),'vertices')
