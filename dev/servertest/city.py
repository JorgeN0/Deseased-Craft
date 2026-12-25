#!/usr/bin/env python3
"""Measures the street ramps of a generated city.

  python3 dev/servertest/city.py REGION_DIR dump_CX_CZ.csv    report steps and soil
  python3 dev/servertest/city.py --count REGION_DIR CX CZ     full chunks in the 17x17 around the centre

A measurement, not a pass/fail: exits 0 when it could measure."""
import csv,glob,os,re,sys,types
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','tools'))
sys.modules.setdefault('numpy',types.ModuleType('numpy'))  # only the pure Python reader is used
from city_edges import chunks,klass,AIR,VEG,WATER

R=8
# Planner.java
STREET,EDGE,RURAL=1,0,5
STYLES=('edge','suburb','inner','core','shops','rural')
REGIONS=('american','middle_east','nordic','east_asia','mediterranean')
GROUND,STEP=65,6
SOIL={'minecraft:'+n for n in ('grass_block','dirt','coarse_dirt','podzol','moss_block','mud')}  # Slopes.SOIL
DECOR=re.compile(r'carpet|torch|_sign$|_button$|pressure_plate|rail$|lantern$|chain$|_banner$|ladder|lever|tripwire|redstone_wire|string|candle|flower_pot|potted_|_bars$|_pane$|_fence$|_fence_gate$|:light$|structure_void')

def full_chunks(region,cx,cz):
    """(x,z) -> chunk for the fully generated chunks of the area"""
    out={}
    for path in glob.glob(glob.escape(region)+'/r.*.mca'):
        rx,rz=map(int,os.path.basename(path).split('.')[1:3])
        if rx*32>cx+R or rx*32+31<cx-R or rz*32>cz+R or rz*32+31<cz-R: continue
        try:
            for c in chunks(path):
                if c and c.get('Status')=='minecraft:full' and abs(c['xPos']-cx)<=R and abs(c['zPos']-cz)<=R: out[c['xPos'],c['zPos']]=c
        except Exception: pass  # the server is writing this file; count it next time
    return out

def unpack(data,n):
    """4096 palette indices of a section (city_edges.unpack without numpy)"""
    if data is None: return [0]*4096
    bits=max(4,(n-1).bit_length()); mask=(1<<bits)-1
    return [(v>>i)&mask for v in data for i in range(0,64//bits*bits,bits)][:4096]

def blocks(chunk):
    """-> y -> (16x16 palette indices [z*16+x], palette)"""
    out={}
    for s in chunk['sections']:
        bs=s.get('block_states')
        if not bs: continue
        ids=unpack(bs.get('data'),len(bs['palette']))
        for y in range(16): out[s['Y']*16+y]=(ids[y*256:y*256+256],bs['palette'])
    return out

def surface(column,x,z,ground):
    """(height, block name) of the highest solid block in ground..ground+8, else None"""
    for y in range(ground+8,ground-1,-1):
        if y not in column: continue
        ids,pal=column[y]
        e=pal[ids[z*16+x]]; n=e['Name']
        if klass(n) in (AIR,WATER) or DECOR.search(n) or (klass(n)==VEG and not n.endswith('_wall')) or n=='minecraft:snow': continue
        half=n.endswith('_slab') and e.get('Properties',{}).get('type')=='bottom'
        return y+(0.5 if half else 1),n
    return None

def at(s,k,t):  # Slopes.at()
    return ((t,15-k),(k,t),(t,k),(15-k,t))[s]

def main():
    if sys.argv[1]=='--count':
        print(len(full_chunks(sys.argv[2],int(sys.argv[3]),int(sys.argv[4])))); return
    region,dump=sys.argv[1:3]
    cx,cz=map(int,re.search(r'dump_(-?\d+)_(-?\d+)\.csv$',dump).groups())
    with open(dump) as f: rows=[r for r in csv.DictReader(f) if abs(int(r['x'])-cx)<=R and abs(int(r['z'])-cz)<=R]
    streets=[r for r in rows if int(r['kind'])==STREET]
    ramps=[r for r in streets if int(r['climb'])>=0]
    got=full_chunks(region,cx,cz)
    print('%d full chunks, %d street chunks, %d ramps'%(len(got),len(streets),len(ramps)))
    measured=stepped=soiled=0; kinds={'city':[0,0,0],'country':[0,0,0]}
    for r in ramps:
        x,z=int(r['x']),int(r['z'])
        if (x,z) not in got: print('chunk %d %d not generated'%(x,z)); continue
        measured+=1
        column=blocks(got[x,z]); ground=GROUND+STEP*int(r['level']); climb=int(r['climb']); style=int(r['style'])
        top=[[surface(column,*at(climb,k,t),ground) for k in range(16)] for t in range(4,12)]
        steps=[k for k in range(15) if sum(bool(l[k] and l[k+1] and l[k+1][0]-l[k][0]>=1) for l in top)>=6]
        soil=[k for k in range(16) if sum(bool(l[k] and l[k][1] in SOIL) for l in top)>=6]
        c=kinds['country' if style in (EDGE,RURAL) else 'city']
        c[0]+=1; c[1]+=bool(steps); c[2]+=bool(soil); stepped+=bool(steps); soiled+=bool(soil)
        if steps or soil:
            print('chunk %d %d %s %s level %s steps=%s soil=%s'%(x,z,REGIONS[int(r['region'])],STYLES[style],r['level'],steps,soil))
    for name,c in kinds.items(): print('%s: %d ramps, %d with a step, %d with soil'%(name,*c))
    print('%d ramps, %d with a full-block step across the road, %d with soil across the road'%(measured,stepped,soiled))

if __name__=='__main__': main()
