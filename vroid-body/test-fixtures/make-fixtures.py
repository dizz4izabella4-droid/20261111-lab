from pathlib import Path
import copy, struct, json, io
from PIL import Image, ImageDraw

root=Path(__file__).resolve().parent
raw=(root/'Base_Male.vrm').read_bytes()
n=struct.unpack_from('<I',raw,12)[0]
original=json.loads(raw[20:20+n])
binary=raw[28+n:]
skin_name='M00_001_01_Body_00_SKIN'
widths={5121:('B',1),5123:('H',2),5125:('I',4),5126:('f',4)}
def rows(j,id):
 a=j['accessors'][id];v=j['bufferViews'][a['bufferView']];f,w=widths[a['componentType']];d={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
 off=v.get('byteOffset',0)+a.get('byteOffset',0);sd=v.get('byteStride',w*d)
 return [struct.unpack_from('<'+f*d,binary,off+i*sd) for i in range(a['count'])]
class Model:
 def __init__(self,j=original,bin_data=binary):
  self.j=copy.deepcopy(j);self.bin=bytearray(bin_data)
 def view(self,data):
  self.bin.extend(b'\0'*(-len(self.bin)%4))
  off=len(self.bin);self.bin.extend(data)
  self.j['bufferViews'].append(dict(buffer=0,byteOffset=off,byteLength=len(data)))
  return len(self.j['bufferViews'])-1
 def accessor(self,values,component,type):
  flat=[x for row in values for x in row];f=widths[component][0]
  a=dict(bufferView=self.view(struct.pack('<'+f*len(flat),*flat)),componentType=component,type=type,count=len(values))
  if type=='VEC3':
   a['min']=[min(row[i] for row in values) for i in range(3)];a['max']=[max(row[i] for row in values) for i in range(3)]
  self.j['accessors'].append(a);return len(self.j['accessors'])-1
 def skin_texture(self,material,mode):
  im=Image.new('RGBA',(1024,1024),(209,154,125,255))
  draw=ImageDraw.Draw(im)
  if mode=='mask-rgb':draw.rectangle((145,105,850,520),fill=(209,154,125,0))
  if mode=='mask-black':draw.rectangle((145,105,850,520),fill=(0,0,0,0))
  if mode=='paint':draw.rectangle((145,105,850,520),fill=(25,52,119,255))
  with io.BytesIO() as stream:
   im.save(stream,format='PNG')
   self.j['images'].append(dict(mimeType='image/png',bufferView=self.view(stream.getvalue())))
  self.j['textures'].append(dict(source=len(self.j['images'])-1))
  material.pop('normalTexture',None);material.pop('emissiveTexture',None)
  material['pbrMetallicRoughness']=dict(baseColorTexture=dict(index=len(self.j['textures'])-1),roughnessFactor=1,metallicFactor=0)
  material['alphaMode']='MASK';material['alphaCutoff']=.5
  material['extensions']={'KHR_materials_unlit':{}}
 def save(self,name):
  self.bin.extend(b'\0'*(-len(self.bin)%4))
  self.j['buffers'][0]['byteLength']=len(self.bin)
  text=json.dumps(self.j,separators=(',',':')).encode()
  text+=b' '*(-len(text)%4)
  out=struct.pack('<5I',0x46546c67,2,28+len(text)+len(self.bin),len(text),0x4e4f534a)+text+struct.pack('<2I',len(self.bin),0x004e4942)+self.bin
  (root/name).write_bytes(out)

for tag in ['reference','deleted','mask-rgb','mask-black','paint']:
 m=Model()
 j=m.j
 body=next(x for x in j['nodes'] if x.get('name')=='Body')
 mesh=j['meshes'][body['mesh']]
 source=[p for p in mesh['primitives'] if skin_name in j['materials'][p['material']].get('name','')]
 mats={p['material'] for p in source}
 for mat in mats:m.skin_texture(j['materials'][mat],tag)
 cloth_index=len(j['materials'])
 j['materials'].append(dict(name='Sports_Swimsuit_CLOTH',pbrMetallicRoughness=dict(baseColorFactor=[.035,.14,.35,1],metallicFactor=0,roughnessFactor=.85)))
 mesh['primitives']=[p for p in mesh['primitives'] if p['material'] in mats or 'HAIR' in j['materials'][p['material']].get('name','')]
 deleted=0
 for p in source:
  pos=rows(original,p['attributes']['POSITION'])
  normals=rows(original,p['attributes']['NORMAL'])
  ids=[i[0] for i in rows(original,p['indices'])]
  keep=[];swim=[]
  for k in range(0,len(ids),3):
   tri=ids[k:k+3]
   x,y,z=[sum(pos[i][axis] for i in tri)/3 for axis in range(3)]
   # Test holes span the shoulders, upper back, waist and outside of the right thigh.
   drop=(1.27<y<1.43 and .085<abs(x)<.21)or(1.05<y<1.32 and z>.06 and abs(x)<.10)or(.94<y<1.05 and abs(x)<.10)or(.62<y<.76 and x>.088)
   if tag=='deleted' and drop:deleted+=1
   else:keep.extend((i,)for i in tri)
   # Swim jammer geometry: a high-waisted knee-length racing short.
   if .56<y<.95 and abs(x)<.23:swim.extend((i,)for i in tri)
  if swim:
   cloth=copy.deepcopy(p); cloth['material']=cloth_index
   cloth['attributes']['POSITION']=m.accessor([tuple(x+normal*.010 for x,normal in zip(point,normal))for point,normal in zip(pos,normals)],5126,'VEC3')
   cloth['indices']=m.accessor(swim,5125,'SCALAR');mesh['primitives'].append(cloth)
  if tag=='deleted' and keep:p['indices']=m.accessor(keep,5125,'SCALAR')
  elif tag=='deleted':mesh['primitives'].remove(p)
 j['extensions']['VRM']['meta']['title']='Adult Athletic Fixture - '+tag
 m.save('sports-'+tag+'.vrm')
 print(tag,'deleted faces',deleted)

paint_mask=Image.new('L',(1024,1024))
ImageDraw.Draw(paint_mask).rectangle((145,105,850,520),fill=255)
paint_mask.save(root/'sports-painted-area.png')

tiny=Model()
body=next(n for n in tiny.j['nodes'] if n.get('name')=='Body')
prims=tiny.j['meshes'][body['mesh']]['primitives']
from collections import defaultdict
from math import dist
for pr in prims:
 if skin_name not in tiny.j['materials'][pr['material']]['name']:continue
 pos=rows(original,pr['attributes']['POSITION'])
 uv=rows(original,pr['attributes']['TEXCOORD_0'])
 ids=[i[0] for i in rows(original,pr['indices'])]
 edges=defaultdict(list)
 for at in range(0,len(ids),3):
  t=ids[at:at+3]
  for k in range(3):edges[tuple(sorted((t[k],t[(k+1)%3])))].append(at)
 found=None
 for e,cells in edges.items():
  if len(cells)!=2:continue
  a,b=cells;t1,t2=ids[a:a+3],ids[b:b+3];loop=set(t1+t2)
  if len(loop)!=4 or max(dist(pos[x],pos[y])for x in loop for y in loop)>.025:continue
  if not all(.3<pos[x][1]<1.30 and -.19<pos[x][0]<-.035 for x in loop):continue
  if max(dist(uv[x],uv[y])for x in loop for y in loop)>.065:continue
  boundary=[edge for t in (t1,t2)for edge in [tuple(sorted((t[k],t[(k+1)%3])))for k in range(3)]if edge!=e]
  if not all(len(edges[edge])==2 for edge in boundary):continue
  found=(a,b);break
 if found:
  pr['indices']=tiny.accessor([(x,)for k,x in enumerate(ids) if k-k%3 not in found],5125,'SCALAR')
  tiny.save('sports-tiny-hole.vrm')
  print('tiny hole',found)
  break
else:raise RuntimeError('no suitable tiny-hole fixture')
