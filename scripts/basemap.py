"""Generate compact regional Natural Earth 1:50m basemap. Source files at /tmp/jmp-ne-{land,lakes,rivers}.json."""
import json
out=[]
def clip_ring(r):
 for a,k,sign in [(0,18,1),(0,31,-1),(1,54,1),(1,60,-1)]:
  if not r:return []
  o=[];s=r[-1]
  for e in r:
   si=(s[a]-k)*sign>=0;ei=(e[a]-k)*sign>=0
   if si!=ei:
    t=(k-s[a])/(e[a]-s[a]);o.append([s[0]+t*(e[0]-s[0]),s[1]+t*(e[1]-s[1])])
   if ei:o.append(e)
   s=e
  r=o
 if len(r)>2 and r[0]!=r[-1]:r=r+[r[0]]
 return [[round(x,3),round(y,3)] for x,y,*_ in r]
for k in ['land','lakes','rivers']:
 for f in json.load(open('/tmp/jmp-ne-'+k+'.json'))['features']:
  g=f['geometry'];props=f['properties']; name=props.get('ADMIN','')
  if not g:continue
  if k=='land' and name not in ['Latvia','Lithuania','Estonia','Sweden','Russia','Belarus','Poland','Finland']:continue
  if g['type'] in ['Polygon','MultiPolygon']:
   for p in ([g['coordinates']] if g['type']=='Polygon' else g['coordinates']):
    r=clip_ring(p[0])
    if len(r)>=4:out.append({'t':'lv' if name=='Latvia' else 'land' if k=='land' else 'water','p':r})
  elif k=='rivers':
   for l in ([g['coordinates']] if g['type']=='LineString' else g['coordinates']):
    r=[]
    for x,y,*_ in l:
     if 18<x<31 and 54<y<60:r.append([round(x,3),round(y,3)])
     elif r:
      if len(r)>1:out.append({'t':'river','p':r})
      r=[]
    if len(r)>1:out.append({'t':'river','p':r})
out.sort(key=lambda f:['land','lv','water','river'].index(f['t']))
with open('src/basemap.json','w') as f:json.dump(out,f,separators=(',',':'))
print(len(out),'features')
