#!/usr/bin/env python3
"""How big is the step where Lost Cities streets meet natural land?

  python3 dev/tools/city_edges.py "saves/<world>/region" [lowerMin lowerMax]

Reads the save only. Prints the measured step at every city edge. With lowerMin/lowerMax
(terrainFixLowerMin/MaxOffset) it also rebuilds the mod's terrain floor (BuildingInfo
getDesiredMaxHeightL2 + correctTerrainShape, Lost Cities 7.4.11) and predicts the step with
those values. The prediction is only valid if they are not lower than the world was made with.
Which chunks are city is judged from their blocks, so treat small differences as noise. Needs numpy."""
import sys,os,re,glob,struct,zlib,collections,multiprocessing as mp
import numpy as np
CITY_MIN=40; BIG=100000

def nbt(b):
    p=0
    def rd(t):
        nonlocal p
        if t==1: v=(b[p]^128)-128;p+=1;return v
        if t==2: v=struct.unpack_from('>h',b,p)[0];p+=2;return v
        if t==3: v=struct.unpack_from('>i',b,p)[0];p+=4;return v
        if t==4: v=struct.unpack_from('>q',b,p)[0];p+=8;return v
        if t==5: p+=4;return 0
        if t==6: p+=8;return 0
        if t==7: n=struct.unpack_from('>i',b,p)[0];p+=4+n;return None
        if t==8: n=struct.unpack_from('>H',b,p)[0];p+=2;v=b[p:p+n].decode('utf8','replace');p+=n;return v
        if t==9:
            et=b[p];n=struct.unpack_from('>i',b,p+1)[0];p+=5;return [rd(et) for _ in range(n)]
        if t==10:
            d={}
            while True:
                tt=b[p];p+=1
                if tt==0:return d
                k=rd(8);d[k]=rd(tt)
        if t==11: n=struct.unpack_from('>i',b,p)[0];p+=4+4*n;return None
        if t==12: n=struct.unpack_from('>i',b,p)[0];v=struct.unpack_from('>%dq'%n,b,p+4);p+=4+8*n;return v
    t=b[0];p=1;rd(8);return rd(t)

YMIN=-64
AIR,VEG,WATER,NAT,ART=range(5)
LEV=[71+6*k for k in range(11)]
NATRE=re.compile(r'^(minecraft:(grass_block|dirt|coarse_dirt|podzol|rooted_dirt|mycelium|mud|muddy_mangrove_roots|stone|granite|diorite|andesite|deepslate|tuff|calcite|dripstone_block|basalt|smooth_basalt|sand|red_sand|gravel|clay|sandstone|red_sandstone|(\w+_)?terracotta|snow_block|powder_snow|ice|packed_ice|blue_ice|bedrock|magma_block|obsidian|lava|netherrack|moss_block|amethyst_block|budding_amethyst|\w*_ore)'
 r'|create:(\w*_ore|asurine|crimsite|limestone|ochrum|scoria|scorchia|veridium)|immersiveengineering:\w*ore_\w+|embellishcraft:(gneiss|slate|marble|basalt|jade)'
 r'|biomesoplenty:(black_sandstone|white_sandstone|orange_sandstone|black_sand|white_sand|orange_sand|origin_grass_block|dried_salt|brimstone|flesh))$')
VEGRE=re.compile(r'leaves|_log$|_wood$|sapling|vine|^minecraft:(snow|grass|tall_grass|fern|large_fern|dead_bush|cactus|bamboo|sugar_cane|cobweb|moss_carpet|azalea|flowering_azalea|dandelion|poppy|allium|azure_bluet|\w+_tulip|oxeye_daisy|cornflower|lily_of_the_valley|blue_orchid|sunflower|lilac|rose_bush|peony|lily_pad|brown_mushroom|red_mushroom|\w*mushroom\w*|sweet_berry_bush|glow_lichen|big_dripleaf\w*|small_dripleaf|spore_blossom|pumpkin|melon|hanging_roots|pointed_dripstone|\w+_cluster|\w+_amethyst_bud|fire)$'
 r'|^rocks:|_hedge$|leaf_carpet|_blossom$|^biomesoplenty:(high_grass\w*|clover|huge_clover\w*|bush|sprout|wildflower|\w*daffodil|cattail|reed|toadstool|glowshroom|lavender|violet|goldenrod|blue_hydrangea|orange_cosmos|rose|barley|watergrass|dune_grass|desert_grass|dead_grass|willow_vine|spanish_moss|mangrove_root|tiny_cactus|\w+_flower)$')
def klass(n):
    if n in('minecraft:air','minecraft:cave_air','minecraft:void_air'): return AIR
    if n in('minecraft:water','minecraft:bubble_column','minecraft:kelp','minecraft:kelp_plant','minecraft:seagrass','minecraft:tall_seagrass'): return WATER
    if VEGRE.search(n) or n.endswith('_wall'): return VEG   # thin walls are not ground
    return NAT if NATRE.match(n) else ART

def unpack(data,n,minbits,size):
    if data is None: return np.zeros(size,np.int64)
    bits=max(minbits,(n-1).bit_length()); per=64//bits
    L=np.array(data,dtype=np.int64).view(np.uint64)
    return ((L[:,None]>>(np.arange(per,dtype=np.uint64)*np.uint64(bits)))&np.uint64((1<<bits)-1)).ravel()[:size].astype(np.int64)

def load(c):
    """-> names, ids[y,z,x], biomes[y/4,z/4,x/4] names"""
    names=['minecraft:air']; idx={'minecraft:air':0}
    ids=np.zeros((384,16,16),np.int32); bn=[]; bx={}; bio=np.zeros((96,4,4),np.int16)
    for s in c['sections']:
        i=s['Y']+4
        if not 0<=i<24: continue
        b=s.get('biomes')
        if b:
            m=[]
            for p in b['palette']:
                if p not in bx: bx[p]=len(bn); bn.append(p)
                m.append(bx[p])
            bio[i*4:i*4+4]=np.array(m)[unpack(b.get('data'),len(m),1,64)].reshape(4,4,4)
        bs=s.get('block_states')
        if not bs: continue
        m=[]
        for e in bs['palette']:
            n=e['Name']
            if n not in idx: idx[n]=len(names); names.append(n)
            m.append(idx[n])
        if m!=[0]: ids[i*16:i*16+16]=np.array(m)[unpack(bs.get('data'),len(m),4,4096)].reshape(16,16,16)
    return names,ids,bio,bn

def chunks(path):
    d=open(path,'rb').read()
    if len(d)<8192: return
    for i in range(1024):
        off=struct.unpack_from('>I',d,i*4)[0]
        if not off: continue
        s=(off>>8)*4096; n,c=struct.unpack_from('>IB',d,s)
        if c!=2: yield None; continue
        yield nbt(zlib.decompress(d[s+5:s+4+n]))

def top(mask):
    """highest True y index per column, -1 if none"""
    t=383-np.argmax(mask[::-1],axis=0); t[~mask.any(0)]=-1; return t

def analyze(c):
    names,ids,bio,bn=load(c)
    k=np.array([klass(n) for n in names],np.uint8)[ids]
    ys=np.arange(384)[:,None,None]+YMIN
    ground=k>=WATER; ta=top(ground); tn=top(k>=WATER)
    vote=collections.Counter()
    for j,L in enumerate(LEV):      # column tops on a street level and solid 3 below
        vote[j]=int((((ta+YMIN==L)|(ta+YMIN==L+1))&ground[L-3-YMIN]).sum())
    j,n=vote.most_common(1)[0]
    ktop=np.take_along_axis(k,np.maximum(tn,0)[None],0)[0]
    return dict(x=c['xPos'],z=c['zPos'],art=int(((k==ART)&(ys>=66)).any(0).sum()),lvl=j if n>=77 else None,
        nattop=np.where(ktop==NAT,tn+YMIN,-999),solid=top((k==NAT)|(k==ART))+YMIN,
        ocean='ocean' in bn[bio[max(int(tn[8,8]),0)//4,2,2]])

def work(p): return [analyze(c) for c in chunks(p) if c and c.get('Status')=='minecraft:full']

class JRand:                                   # java.util.Random
    def __init__(s, seed): s.s = (seed ^ 0x5DEECE66D) & ((1 << 48) - 1)
    def nxt(s, b):
        s.s = (s.s * 0x5DEECE66D + 0xB) & ((1 << 48) - 1); r = s.s >> (48 - b)
        return r - (1 << b) if r >= 1 << (b - 1) else r
    def nextInt(s, n):
        r = s.nxt(31) & 0x7fffffff
        if n & (n - 1) == 0: return (n * r) >> 31
        while True:
            v = r % n
            if r - v + (n - 1) < 1 << 31: return v
            r = s.nxt(31) & 0x7fffffff
def off(cx, cz, lo, hi): return JRand(cz * 256203221 + cx * 899809363).nextInt(hi - lo + 1) + lo
def o1(cx, cz): return JRand(cz * 341873128712 + cx * 132897987541).nextInt(5)
def o2(cx, cz): return JRand(cz * 132897987541 + cx * 341873128712).nextInt(5)
NB = [(-1,-1,25),(-1,0,20),(-1,1,25),(0,-1,20),(0,1,20),(1,-1,25),(1,0,20),(1,1,25)]

def floors(C, L, lohi):
    H, M1, M2 = {}, {}, {}
    def chunk_h(p):
        d = C.get(p)
        if d is None: return None
        if d['city']: return 71 + 6 * L.get(p, 0)
        return 67 if d['ocean'] else BIG
    def corner(p):
        if p in H: return H[p]
        ps = [p, (p[0]-1, p[1]), (p[0], p[1]-1), (p[0]-1, p[1]-1)]
        hs = [chunk_h(q) for q in ps]
        if None in hs: r = None
        else:
            n = sum(C[q]['city'] for q in ps); r = BIG if n in (0, 4) else min(hs)
        H[p] = r; return r
    def m1(p):
        if p in M1: return M1[p]
        h = corner(p)
        if h is None: r = None
        elif h < 256: r = h + off(p[0], p[1], *lohi)
        else:
            v = [corner((p[0]+a, p[1]+b)) for a, b, _ in NB]
            r = None if None in v else min([BIG] + [x - (o + o1(p[0]+a, p[1]+b)) for x, (a, b, o) in zip(v, NB)])
        M1[p] = r; return r
    def m2(p):
        if p in M2: return M2[p]
        r = m1(p)
        if r is not None and r >= 256:
            v = [m1((p[0]+a, p[1]+b)) for a, b, _ in NB]
            r = None if None in v else min([BIG] + [x - (o + o2(p[0]+a, p[1]+b)) for x, (a, b, o) in zip(v, NB)])
        M2[p] = r; return r
    F = {}
    x = np.arange(16)[None, :]; z = np.arange(16)[:, None]
    for p, d in C.items():
        if d['city'] or d['struct']: continue
        c = [m2(p), m2((p[0]+1, p[1])), m2((p[0], p[1]+1)), m2((p[0]+1, p[1]+1))]
        if None in c or min(c) >= 320: continue
        m00, m10, m01, m11 = [(-64 if v >= 320 else v) for v in c]
        fx = (15 - x) / 15; a = m11 + (m01 - m11) * fx; b = m10 + (m00 - m10) * fx
        F[p] = np.trunc(a + (b - a) * (15 - z) / 15).astype(int)
    return F

def show(name,v):
    a=np.abs(np.concatenate(v)); print(f"{name}: {a.size} columns, mean {a.mean():.2f}, "+', '.join(f">={t} {100*(a>=t).mean():.1f}%" for t in (2,3,4,8)))

def main():
    if len(sys.argv) not in (2,4): sys.exit(__doc__)
    files=sorted((f for f in glob.glob(glob.escape(sys.argv[1])+'/*.mca') if os.path.getsize(f)),key=lambda f:-os.path.getsize(f))
    if not files: sys.exit('no region files in '+sys.argv[1])
    with mp.Pool() as p: C={(d['x'],d['z']):d for r in p.map(work,files,chunksize=1) for d in r}
    A={p for p,d in C.items() if d['art']>=CITY_MIN}      # man-made; city = part of a man-made 3x3, else a lone structure
    near=lambda p:[(p[0]+i,p[1]+j) for i in (-1,0,1) for j in (-1,0,1)]
    core={p for p in A if all(q in A or q not in C for q in near(p))}
    for p,d in C.items(): d['city']=p in A and any(q in core for q in near(p)); d['struct']=p in A and not d['city']
    side=((1,0),(-1,0),(0,1),(0,-1))
    L={p:d['lvl'] for p,d in C.items() if d['city'] and d['lvl'] is not None}
    for _ in range(30):                                   # buildings hide their level: take the neighbours'
        new={}
        for p,d in C.items():
            if d['city'] and p not in L:
                nb=sorted(L[q] for q in ((p[0]+a,p[1]+b) for a,b in side) if q in L)
                if nb: new[p]=nb[len(nb)//2]
        if not new: break
        L.update(new)
    for p,d in C.items():                                 # tunnels under hills are not city
        if d['city'] and (d['nattop']>LEV[L.get(p,0)]+8).mean()>.25: d['city']=False; d['struct']=True
    print(f"{len(C)} full chunks, {sum(d['city'] for d in C.values())} city")
    F=floors(C,L,(int(sys.argv[2]),int(sys.argv[3]))) if len(sys.argv)==4 else {}
    now,new,worst=[],[],[]
    for (cx,cz),d in C.items():
        if d['city'] or d['struct']: continue
        for a,b in side:
            q=(cx+a,cz+b)
            if q not in C or not C[q]['city']: continue
            sl=(slice(None),15 if a>0 else 0) if a else (15 if b>0 else 0,slice(None))
            street=71+6*L.get(q,0); step=street-d['solid'][sl]; now.append(step)
            worst.append((abs(float(np.median(step))),cx*16+(8 if b else 15*(a>0)),cz*16+(8 if a else 15*(b>0)),street))
            if (cx,cz) in F: new.append(street-np.maximum(d['solid'][sl],F[cx,cz][sl]))
    if not now: sys.exit('no city edges in this area')
    show('city edge step, measured ',now)
    if new: show('city edge step, predicted',new)
    print('worst edges (x z, step, street y):',[(x,z,int(s),y) for s,x,z,y in sorted(worst,reverse=True)[:8]])

if __name__=='__main__': main()
