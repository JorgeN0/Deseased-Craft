#!/usr/bin/env python3
"""Build region block-replacement tables. Run: python3 -I materials.py [--check|--preview] [--buildings-only]"""
import sys,os,re,json,glob,zipfile,collections
O=os.path.dirname(os.path.abspath(__file__));sys.path.append(O)
from extract import *
# --buildings-only: ONLY safe if the add-on never touches street chunks; it then also maps the
# wall/roof materials that streets use too (smooth stone, stone bricks, concrete, deepslate...)
PAVE='--buildings-only' in sys.argv
OUT=O+('/materials_buildings_only' if PAVE else '/materials')

# block registry of a server world with the pack's mods plus Regions Unexplored (snapshot via reg.py)
REG=set(open(O+'/registry.txt').read().split())
BS={}
for j in sorted(glob.glob(S+'/srv/pack/mods/*.jar'))+sorted(glob.glob(S+'/mods/jars/*.jar')):
    z=zipfile.ZipFile(j)
    for n in z.namelist():
        m=re.match(r'assets/([^/]+)/blockstates/(.+)\.json$',n)
        if m: BS.setdefault(f'{m[1]}:{m[2]}',(z,n))

def cls(i):
    n=i.split(':')[1]
    for s in('vertical_slab','stairs','trapdoor','fence_gate'):
        if n.endswith('_'+s): return s
    if n.endswith('_slab'): return 'slab'
    if n.endswith('_wall'): return 'wall'
    if n.endswith('_fence'): return 'fence'
    if n.endswith('_door'): return 'door'
    if n.endswith(('_pane','_bars')): return 'pane'
    if n.endswith(('_pillar','_log')): return 'pillar'
    if n.endswith('_post'): return 'post'
    return 'full'
H4=['north','south','east','west'];TF=['true','false']
BASEPROPS={'full':{},'pillar':{'axis':list('xyz')},
 'stairs':{'facing':H4,'half':['top','bottom'],'shape':['straight','inner_left','inner_right','outer_left','outer_right'],'waterlogged':TF},
 'slab':{'type':['top','bottom','double'],'waterlogged':TF},
 'vertical_slab':{'type':H4+['double'],'waterlogged':TF},
 'wall':dict({d:['none','low','tall'] for d in H4},up=TF,waterlogged=TF),
 'fence':dict({d:TF for d in H4},waterlogged=TF),'pane':dict({d:TF for d in H4},waterlogged=TF),
 'fence_gate':{'facing':H4,'open':TF,'powered':TF,'in_wall':TF},
 'trapdoor':{'facing':H4,'half':['top','bottom'],'open':TF,'powered':TF,'waterlogged':TF},
 'door':{'facing':H4,'half':['upper','lower'],'hinge':['left','right'],'open':TF,'powered':TF}}
def fileprops(i):
    if i.startswith('v_slab_compat:'):
        z=zipfile.ZipFile(glob.glob(S+'/srv/pack/mods/v_slab_compat*.jar')[0]);d=json.loads(z.read('assets/v_slab_compat/blockstates/vertical_slab_template.json'))
    elif i in BS: d=json.loads(BS[i][0].read(BS[i][1]))
    else: return None
    p=collections.defaultdict(set)
    for k in d.get('variants',{}):
        for kv in k.split(','):
            if '=' in kv: a,b=kv.split('=');p[a].add(b)
    def when(w):
        for k,v in w.items():
            if k in('OR','AND'):
                for x in v: when(x)
            else: p[k].update(str(v).split('|'))
    for e in d.get('multipart',[]): when(e.get('when',{}))
    return p
def props(i):
    """(properties, problem). Vanilla: by shape class. Mods: blockstate file, which must show the class's properties (waterlogged/powered never appear there)."""
    c=cls(i)
    if i.startswith('minecraft:'):
        return ({'axis':list('xyz')},None) if i.endswith(('_pillar','_log')) else (BASEPROPS.get(c,{}),None)
    f=fileprops(i)
    if f is None: return None,'no blockstate file'
    if c=='post':
        p={k:set(v)|({'none'} if k.startswith('connect_') else set()) for k,v in f.items()};p['waterlogged']=set(TF);return p,None
    want=BASEPROPS[c];hidden={'waterlogged','powered','in_wall'}|({'up'} if c=='wall' else set())
    miss=[k for k in want if k not in f and k not in hidden]
    extra=[k for k in f if k not in want]
    if miss or extra: return None,f'class {c} but blockstate missing {miss} extra {extra}'
    return want,None

def fam(b):
    """{shape: id} of the family whose base block is b"""
    ns,n=b.split(':');out={}
    if b in REG: out[cls(b)]=b
    stems=[n]+[n[:-len(x)] for x in('s','_block','_planks') if n.endswith(x)]
    for s in('stairs','slab','wall','fence','fence_gate','trapdoor','door','vertical_slab'):
        if s=='vertical_slab': c=[f'{ns}:{t}_{s}' for t in stems]+[f'quark:{t}_{s}' for t in stems if ns=='minecraft']+[f'v_slab_compat:{ns}/{t}_{s}' for t in stems]
        else: c=[f'{x}:{t}_{s}' for x in([ns,'embellishcraft','quark'] if ns=='minecraft' else [ns]) for t in stems]
        for i in c:
            if i in REG and i!=b: out[s]=i;break
    return out

# ---- source roles: blocks of the American buildings, grouped by what they do in a facade
m,e,q,cr,bop,ie,an,ru='minecraft:','embellishcraft:','quark:','create:','biomesoplenty:','immersiveengineering:','apocalypsenow:','regions_unexplored:'
def L_(ns,s): return [ns+x for x in s.split()]
ROLES=dict(
 marble=L_(e,'smooth_marble'), marble2=L_(e,'polished_marble marble marble_cobblestone'),
 white=L_(m,'smooth_quartz quartz_block white_concrete')+[bop+'smooth_white_sandstone',ie+'hempcrete',e+'white_tiles'],
 house=L_(cr,'cut_calcite cut_limestone')+L_(q,'polished_calcite calcite_bricks polished_limestone')+[e+'smooth_diorite'],
 stone=L_(cr,'layered_limestone polished_cut_limestone polished_cut_calcite polished_cut_diorite')+[q+'polished_tuff',m+'smooth_red_sandstone'],
 dark=L_(e,'smooth_slate polished_basalt smooth_andesite')+[m+'gray_terracotta',cr+'polished_cut_scorchia'],
 accent=L_(m,'cyan_terracotta'), red=L_(m,'red_terracotta'), brick=L_(m,'bricks'),
 pillar=L_(cr,'limestone_pillar calcite_pillar')+[m+'quartz_pillar',q+'calcite_pillar',ie+'hempcrete_pillar',ie+'concrete_pillar'],
 pillar2=L_(cr,'tuff_pillar'),
 roof=L_(m,'polished_andesite stone')+[an+'concrete_bricks',cr+'polished_cut_deepslate',cr+'layered_tuff',cr+'cut_tuff',e+'polished_gneiss'],
 woodL=L_(m,'birch_planks oak_planks'), woodM=[bop+'fir_planks',m+'spruce_planks',bop+'maple_planks'], woodD=L_(m,'dark_oak_planks'),
 log=L_(m,'stripped_oak_log stripped_birch_log stripped_spruce_log stripped_dark_oak_log'),
 postD=L_(q,'stripped_dark_oak_post'), postL=L_(q,'stripped_spruce_post stripped_oak_post stripped_birch_post'),
)
# also used by the streets (dropped by the STREET filter unless --buildings-only)
ROLES['roof']+=[m+'smooth_stone',e+'polished_gneiss']
ROLES['house']+=[m+'stone_bricks',cr+'cut_limestone_bricks']
ROLES['dark']+=[m+'polished_deepslate',e+'smooth_basalt']
ROLES['stone']+=[ie+'concrete']
ROLES['white']+=[m+'quartz_bricks']
# long tail of wall and roof materials
ROLES['roof']+=[m+'cobblestone',e+'smooth_gneiss',e+'concrete_tiles']
ROLES['stone']+=[cr+'layered_calcite']
ROLES['dark']+=[e+'basalt_large_bricks',q+'black_corundum',e+'black_corrugated_metal_plate']
ROLES['metal']=[e+'gray_corrugated_metal_plate',ie+'sheetmetal_constantan',ie+'sheetmetal_copper',ie+'sheetmetal_iron',cr+'andesite_casing']
ROLES['wallpaper']=[e+'beige_wallpaper']
ROLES['woodM']+=[bop+'hellbark_planks']
ROLES['house']+=[cr+'small_limestone_bricks',ie+'cokebrick']
ROLES['log']+=[m+'stripped_jungle_log',bop+'stripped_dead_log',bop+'stripped_fir_log']

# ---- targets per region. role -> base blocks; the first that has the needed shape wins
S_,CS,SB,LB,PS,PV=m+'smooth_sandstone',m+'cut_sandstone',e+'sandstone_bricks',e+'sandstone_large_bricks',e+'polished_sandstone',e+'sandstone_paving'
WSB=bop+'white_sandstone'
SS,WS,OS,ORS=m+'sandstone',bop+'smooth_white_sandstone',bop+'smooth_orange_sandstone',bop+'orange_sandstone'
TC,TCB,TCR,SH=e+'terracotta_tiles',e+'terracotta_bricks',e+'terracotta_rooftiles',q+'shingles'
PRIS,OXC,MUD=m+'prismarine_bricks',m+'oxidized_cut_copper',m+'mud_bricks'
CT,CP,WCP,DCP=e+'concrete_tiles',e+'concrete_paving',e+'white_concrete_paving',e+'dark_concrete_paving'
SLATE,ART,DRT,JADE,DT,DP=e+'slate_rooftiles',e+'andesite_rooftiles',e+'diorite_rooftiles',e+'jade_rooftiles',e+'diorite_tiles',e+'diorite_paving'
RED,YEL,WHT=ru+'red_painted_planks',ru+'yellow_painted_planks',ru+'white_painted_planks'
def pl(w): return m+w+'_planks'
def lg(w): return m+f'stripped_{w}_log'
def po(w): return q+f'stripped_{w}_post'
def V(name,weight,glass,**t):
    t.setdefault('metal',t['stone']);t.setdefault('wallpaper',t['white'])
    return dict(name=name,weight=weight,glass=glass,t={k:v if isinstance(v,list) else [v] for k,v in t.items()})
def G(gray=None,black=None,white=None,light=None,wood=None): return dict(gray=gray,black=black,white=white,light_gray=light,wood=wood)
def me(name,w,glass,marble,marble2,white,house,stone,dark,roof,top,accent=PRIS):
    return V(name,w,glass,marble=[marble,SB,S_],marble2=[marble2,LB],white=[white,SB],house=[house,SB],stone=[stone,SS],dark=[dark,TC],
      accent=accent,red=TCB,brick=MUD,pillar=cr+'ochrum_pillar',pillar2=q+'mud_pillar',roof=[roof,SS,TC],woodL=pl('jungle'),woodM=pl('mangrove'),woodD=[top,pl('jungle')],metal=[PS,SS],postD=po('jungle'),
      log=lg('jungle'),postL=po('jungle'))
def med(name,w,glass,marble,marble2,white,house,stone,roof,roof2,trimwood='warped'):
    # blue-green on doors and shutters only; plank walls stay a warm wood
    v=V(name,w,glass,marble=[marble,SB,S_],marble2=[marble2,LB],white=[white,SB],house=[house,SB],stone=[stone,SS],dark=[TCB,TC],
      accent=PRIS,red=TCB,brick=TC,pillar=cr+'ochrum_pillar',pillar2=q+'mud_pillar',roof=[roof,TC],woodL=pl('jungle'),woodM=[roof2,pl('acacia')],
      woodD=[TCR,pl(trimwood)],log=lg('acacia'),postD=po('acacia'),postL=po('acacia'))
    v['shutters']=trimwood;return v
def ea(name,w,glass,marble,marble2,white,house,stone,roof,accent=pl('mangrove'),timber='spruce',roof2=SLATE):
    return V(name,w,glass,marble=[marble,DP,CT],marble2=[marble2,DP],white=[white,DP],house=[house,DP],stone=[stone,CT],dark=[DCP],
      accent=[accent,pl('spruce')],red=pl('mangrove'),brick=CT,pillar=lg(timber),pillar2=lg('spruce'),roof=[roof,ART],
      woodL=pl(timber),woodM=pl(timber),woodD=[roof2,pl('spruce')],log=lg(timber),postL=po(timber))
def nordic(name,w,glass,paint,trim,panel,panel2):
    return V(name,w,glass,marble=[panel,CT,SLATE],marble2=[panel2,CP],white=[trim,WCP],house=[paint,CT],stone=[panel2,CP],dark=[DCP],
      accent=[paint,DCP],red=pl('mangrove'),brick=[paint,CP],pillar=lg('spruce'),pillar2=lg('spruce'),roof=[SLATE,DCP],
      woodL=[pl('spruce'),pl('mangrove')],woodM=[paint,pl('mangrove')],woodD=[SLATE,pl('mangrove')],log=lg('spruce'),postL=po('spruce'),postD=po('spruce'))
REGIONS=dict(
 middle_east=[
  me('sand',3,G('brown','brown','light_gray','white','jungle'),S_,LB,WS,SB,PS,TC,OS,TC),
  me('white plaster',3,G('light_blue','cyan','white','light_gray','jungle'),WS,PS,S_,LB,SB,TCB,TC,OS,OXC),
  me('ochre',2,G('brown','black','white','orange','spruce'),OS,ORS,WS,PS,SB,TCB,LB,TC),
  me('cream brick',2,G('brown','black','light_gray','white','acacia'),SB,PS,WS,S_,LB,TC,TCB,ORS,OXC),
 ],
 nordic=[
  nordic('falu red',3,G(white='white',black='black',wood='spruce'),RED,WHT,CT,CP),
  nordic('ochre',2,G(white='white',wood='birch'),YEL,WHT,WCP,CT),
  nordic('white timber',2,G(white='light_blue',wood='dark_oak'),WHT,DT,CP,DCP),
  V('soviet panel',3,G('light_gray','black','white','gray','spruce'),marble=[CT,CP,DCP],marble2=[CP,DCP],white=[WCP,DP],house=[CT],stone=[CP],
    dark=[DCP],accent=[DCP],red=TCB,brick=[CP],pillar=cr+'andesite_pillar',pillar2=cr+'andesite_pillar',roof=[DCP],woodL=[pl('spruce')],woodM=[pl('spruce')],
    woodD=[DCP,pl('spruce')],log=lg('spruce'),postL=po('spruce')),
 ],
 east_asia=[
  ea('white plaster',3,G('light_gray','black','white','white','dark_oak'),WS,DP,WSB,WS,CT,ART),
  ea('muted concrete',3,G('gray','black','light_gray','white','spruce'),CT,WCP,WS,WCP,CP,SLATE),
  ea('grey tile',2,G('cyan','gray','white','light_blue','dark_oak'),DT,CT,WS,DP,CP,SLATE),
  ea('temple red',2,G('light_gray','black','white','white','dark_oak'),WS,WCP,WSB,WS,CT,JADE,accent=pl('mangrove'),timber='mangrove',roof2=ART),
 ],
 mediterranean=[
  med('white',3,G('light_blue','cyan','white','light_gray','oak'),WS,S_,PS,WS,SB,TC,TCR),
  med('cream',3,G('light_gray','cyan','white','white','oak'),PS,LB,WS,S_,SB,TC,SH),
  med('ochre',2,G('brown','black','white','light_gray','oak'),OS,ORS,WS,PS,S_,TCB,TCR),
  med('rose',2,G('light_blue','cyan','white','white','oak'),TCB,TC,WS,PS,LB,SH,TCR),
 ],
)

# ---- data
Z,res,allc,states,fams=stats()
def street_materials():
    """road/pavement/street blocks: street palette chars, road paint, and anything >=1% of street-part blocks"""
    import extract
    cp=pal(common);c=collections.Counter();out=set()
    for f in glob.glob(P+'/parts/streets/*.json'):
        j=L(f);own=extract.G['palref'](j)
        for sl in j['slices']:
            for ch in ''.join(sl):
                d,_=extract.G['resolve']([('shared',cp),('own',own)],ch)
                for b,w in expand(d or []):
                    if base(b)!='minecraft:air': c[base(b)]+=w
    for ch in 'HG=v_':
        d,_=extract.G['resolve']([('shared',cp)],ch);out|={base(b) for b,w in expand(d)}
    t=sum(c.values())
    out|={b for b,w in c.items() if w>=0.01*t or b.startswith('refueled:')}
    out.discard('minecraft:air')
    if PAVE: out={b for b in out if b.startswith(('refueled:',bop+'black_sandstone',m+'grass',m+'moss',e+'moist',e+'polished_paving')) or 'leaves' in b or 'hedge' in b}
    return out,c
STREET,STREETALL=street_materials()
FORBID=re.compile(r'chest|barrel|furnace|_sign$|banner|_bed$|lamp|lantern|torch|light(?!_(gray|blue))|glow|shroom|magma|(^|:)(red_)?sand$|gravel|powder|anvil|leaves|sapling|flower|grass|moss|vine|bush|fern|cactus|water|lava')
USED=set(allc)

def glassmap(g):
    out={}
    for c in('gray','black','white','light_gray'):
        if g.get(c) and g[c]!=c:
            for s in('','_pane'): out[m+c+'_stained_glass'+s]=m+g[c]+'_stained_glass'+s
    if g.get('wood'):
        out[cr+'dark_oak_window_pane']=cr+g['wood']+'_window_pane';out[cr+'dark_oak_window']=cr+g['wood']+'_window'
    return out
def build(v):
    out={}
    for role,srcs in ROLES.items():
        tg=v['t'].get(role)
        if not tg: continue
        tf=[fam(t) for t in tg]
        for s in srcs:
            for shape,sid in fam(s).items():
                if sid not in USED or sid in STREET: continue
                for f in tf:
                    t=f.get(shape)
                    if t and t!=sid and t not in STREET: out[sid]=t;break
    if v.get('shutters'):
        for w in('oak','birch','spruce','dark_oak'):
            for k in('door','trapdoor'):
                s,t=m+f'{w}_{k}',m+f"{v['shutters']}_{k}"
                if s in USED: out[s]=t
    out.update({s:t for s,t in glassmap(v['glass']).items() if s in USED and s not in STREET and s!=t})
    # never replace twice: a block used as a target stays itself
    for t in set(out.values()): out.pop(t,None)
    return out

def coverage(blocks,zone,cat):
    tot=hit=0
    for n,f in Z[zone].items():
        for b,w in res[n][cat].items():
            tot+=f*w;hit+=f*w*(b in blocks)
    return hit/tot

def write():
    os.makedirs(OUT,exist_ok=True)
    for r,vs in REGIONS.items():
        json.dump({'variants':[{'weight':v['weight'],'blocks':dict(sorted(build(v).items()))} for v in vs]},open(f'{OUT}/{r}.json','w'),indent=1)

def check():
    bad=collections.Counter();goal=[]
    zones=[z for z in Z if not z.endswith('_open')]
    for z in zones:
        if z+'_open' in Z and Z[z+'_open']!=Z[z]: zones.append(z+'_open')
    print('street/pavement blocks never mapped:',' '.join(sorted(STREET)))
    print(f'{"region/variant":32}'+''.join(f'{z[5:]+" wall/roof":>18}' for z in zones))
    for r in REGIONS:
        d=json.load(open(f'{OUT}/{r}.json'));vs=d['variants']
        if not 3<=len(vs)<=5: bad[f'{r}: {len(vs)} variants']+=1
        for v,spec in zip(vs,REGIONS[r]):
            bl=v['blocks'];name=f'{r}/{spec["name"]}';row=f'{name:32}'
            for s,t in bl.items():
                if s not in REG: bad[f'unknown source {s}']+=1
                if t not in REG: bad[f'unknown target {t}']+=1;continue
                if cls(s)!=cls(t): bad[f'shape {s} -> {t}']+=1
                if t in bl: bad[f'chain {s} -> {t} -> {bl[t]}']+=1
                if t in STREET or s in STREET: bad[f'street block {s} -> {t}']+=1
                if FORBID.search(t): bad[f'forbidden target {t}']+=1
                if re.search('glass|window',s) and not re.search('glass|window',t): bad[f'glass to non-glass {s} -> {t}']+=1
                if cls(s)=='door' and t==m+'iron_door' and s!=t: bad[f'iron door target {s}']+=1
                p,why=props(t)
                if why: bad[f'{t}: {why}']+=1;continue
                need=collections.defaultdict(set)
                sp,_=props(s)
                for k,vals in (sp or {}).items(): need[k]|=set(vals)
                for st in states.get(s,()):
                    if '[' in st:
                        for kv in st.split('[')[1][:-1].split(','): a,b=kv.split('=');need[a].add(b)
                for k,vals in need.items():
                    if k not in p or not vals<=set(p[k]): bad[f'property {k}={sorted(vals)} of {s} missing on {t}']+=1
            for z in zones:
                w,rf=coverage(bl,z,'walls'),coverage(bl,z,'roof')
                row+=f'{w*100:11.1f}/{rf*100:5.1f} '
                if w<.85: goal.append((name,z,'walls',w))
                if rf<.80: goal.append((name,z,'roof',rf))
            print(row)
    for k in bad: print('FAIL',k)
    print(f'structure problems: {len(bad)}; coverage goals missed: {len(goal)}')
    return 1 if bad or goal else 0

VANCOL=dict(x.split('=') for x in """white_concrete=#cfd5d6 cyan_terracotta=#575b5b gray_terracotta=#3a2a24 red_terracotta=#8f3d2e yellow_terracotta=#ba8523 polished_andesite=#848685 andesite=#888889 stone=#7d7d7d cobblestone=#7f7f7f polished_diorite=#c1c1c3 quartz_pillar=#ebe6e0 quartz_block=#ece6df quartz_bricks=#eae5de prismarine_bricks=#63ab9e oxidized_cut_copper=#4f9a7e mud_bricks=#89684f smooth_stone=#9e9e9e stone_bricks=#7a797a polished_deepslate=#48484a birch_planks=#c0af79 oak_planks=#a2834f spruce_planks=#735531 dark_oak_planks=#432b14 jungle_planks=#a07351 mangrove_planks=#763631 acacia_planks=#a85a32 warped_planks=#2b6963 bamboo_planks=#c1ad50 stripped_oak_log=#b1904f stripped_birch_log=#c5ae74 stripped_spruce_log=#73593a stripped_dark_oak_log=#493824 stripped_jungle_log=#ab8454 stripped_mangrove_log=#783630 stripped_acacia_log=#ae5d3b smooth_sandstone=#dfd6aa sandstone=#d8cb9b cut_sandstone=#d9ce9f smooth_red_sandstone=#b5621f bricks=#966152 calcite=#dfe0dc iron_bars=#888888 grass_block=#6a8a45 dirt_path=#94793f lantern=#c8a050 iron_door=#c1c1c1 tall_grass=#6a8a45 large_fern=#5a7a40""".split())
STAIN=dict(gray='#474f52',black='#19191d',white='#e8eef0',light_gray='#9d9d97',brown='#6e4a30',orange='#c87a32',light_blue='#6fa8d0',blue='#33449a',cyan='#3a8a96',green='#5a6e30')
ALLCOL=json.load(open(S+'/agent_culture_blocks/all.json'))['col']
for f in json.load(open(S+'/agent_culture_blocks/families.json')).values():
    if f['colour'] and f['ids'].get('base') and not ALLCOL.get(f['ids']['base']): ALLCOL[f['ids']['base']]=f['colour']
ALLCOL.setdefault(e+'smooth_marble','#dcdcd8');ALLCOL.setdefault(e+'polished_marble','#d2d2ce')
def colour(i):
    n=i.split(':')[1]
    if n.endswith(('_stained_glass','_stained_glass_pane')): return STAIN.get(n.split('_stained')[0],'#aad1d7')
    if re.search('glass|window',n) and i not in ALLCOL: return '#7f9fb0'
    k=re.sub(r'_(vertical_slab|stairs|slab|wall)$','',n)
    ns=i.split(':')[0]
    if i.startswith('v_slab_compat:'): ns,k=k.split('/')
    for c in(k,k+'s',k+'_block',k+'_planks',k+'_bricks' if k=='' else k):
        if ns in('minecraft','quark','embellishcraft') and c in VANCOL: return VANCOL[c]
        if ALLCOL.get(f'{ns}:{c}'): return ALLCOL[f'{ns}:{c}']
    if ALLCOL.get(i): return ALLCOL[i]
    for w,c in(('dark_oak','#432b14'),('spruce','#735531'),('jungle','#a07351'),('acacia','#a85a32'),('mangrove','#763631'),('warped','#2b6963'),('birch','#c0af79'),('oak','#a2834f')):
        if w in n: return c
    return '#c020c0'
VIEW=[('house','building_residentiala'),('small apartment','building_apartmentsmalla'),('office','building_office2b'),('shop','building_premiumclothstore'),('tower','multi_courtyardofficetower'),('community ctr','multi_communitycenter')]
def front(cells):
    best={}
    for (x,y,z),(d,src) in cells.items():
        b=base(d[0][0])
        if b in(m+'air',m+'structure_void',m+'command_block'): continue
        if (x,y) not in best or z>best[x,y][0]: best[x,y]=(z,b)
    return {k:v[1] for k,v in best.items()}
def preview():
    from PIL import Image,ImageDraw
    cols=[('american',{})]+[(f'{r.split("_")[0][:4] if r!="middle_east" else "ME"} {v["name"]}',build(v)) for r,vs in REGIONS.items() for v in vs]
    views=[(t,front(cellsof(fams[n])[0])) for t,n in VIEW]
    K=5;size=[(max(x for x,y in v)+1,max(y for x,y in v)+1) for _,v in views]
    cw=[max(w*K+8,90) for w,h in size];rows=[('american',{})]
    groups=[[cols[0]]+[c for c,(r,v) in zip(cols[1:],[(r,v) for r,vs in REGIONS.items() for v in vs]) if r==reg] for reg in REGIONS]
    lines=[c for g in groups for c in g]
    rh=[h*K+6 for w,h in size]
    H_=max(rh);W=110+sum(cw)
    im=Image.new('RGB',(W,20+H_*len(lines)+10*len(groups)),'#8db7e8');d=ImageDraw.Draw(im)
    x=110
    for (t,_),w in zip(views,cw): d.text((x,5),t,fill='black');x+=w
    y=20
    for gi,g in enumerate(groups):
        for name,bl in g:
            d.text((4,y+H_//2),name,fill='black');x=110
            for (t,v),w,(sw,sh) in zip(views,cw,size):
                for (bx,by),b in v.items():
                    d.rectangle([x+bx*K,y+H_-(by+1)*K,x+bx*K+K-1,y+H_-by*K-1],fill=colour(bl.get(b,b)))
                x+=w
            y+=H_
        d.line([0,y+4,W,y+4],fill='black');y+=10
    f=O+('/preview_buildings_only.png' if PAVE else '/preview.png');im.save(f);print(f,im.size)

if __name__=='__main__':
    if '--preview' in sys.argv: preview();sys.exit()
    if '--check' in sys.argv: sys.exit(check())
    write();print('wrote',OUT)
