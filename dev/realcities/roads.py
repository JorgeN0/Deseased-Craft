#!/usr/bin/env python3
"""Street parts for Lost Cities 7.4.11 (Minecraft 1.20.1), nine road sets.

roads.py            write data/ and preview.png (preview needs Pillow)
roads.py --check    validate the files on disk, exit 1 on failure

x = index in a slice string (west->east), z = string index (north->south), slice 0 = ground.
Unrotated connections (from generateNormalStreetSection): end W; straight W+E; bend W+N;
t W+E+N; all and full W+E+N+S; none -.
"""
import glob, io, json, math, os, random, shutil, sys, zipfile
from collections import deque

O = os.path.dirname(os.path.abspath(__file__))
SC = os.path.dirname(O)
NS = 'injury_fusion'
LC = os.path.join(O, 'data', NS, 'lostcities')
H = 8
CONN = dict(none='', end='W', straight='WE', bend='WN', t='WEN', all='WENS', full='WENS')
PARTS = [(t, '') for t in CONN] + [('straight', '_2'), ('all', '_2')]
TURNS = dict(W=0, N=1, E=2, S=3)          # clockwise quarter turns from the west arm
CARD = ['north', 'east', 'south', 'west']


def rot_xz(x, z, n):
    for _ in range(n % 4):
        x, z = 15 - z, x
    return x, z


def parse(s):
    name, _, p = s.partition('[')
    return name, dict(kv.split('=') for kv in p.rstrip(']').split(',') if kv)


def fmt(name, props):
    return name + ('[' + ','.join(f'{k}={v}' for k, v in props.items()) + ']' if props else '')


def rot_state(s, n):
    name, p = parse(s)
    n %= 4
    if not n:
        return s
    q = dict(p)
    if p.get('facing') in CARD:
        q['facing'] = CARD[(CARD.index(p['facing']) + n) % 4]
    if p.get('axis') in ('x', 'z') and n % 2:
        q['axis'] = 'z' if p['axis'] == 'x' else 'x'
    for i, d in enumerate(CARD):
        if d in p:
            q[CARD[(i + n) % 4]] = p[d]
    return fmt(name, q)


# ---------------------------------------------------------------- blocks
def mc(n):
    return 'minecraft:' + n


def ec(n):
    return 'embellishcraft:' + n


def mix(*w):
    """Weighted block (weights are scaled to 128)."""
    tot = sum(a for a, _ in w)
    out = [[round(a * 128 / tot), b] for a, b in w]
    out[0][0] += 128 - sum(a for a, _ in out)
    return tuple((a, b) for a, b in out)


GRASS = mc('grass_block[snowy=false]')
COARSE, DIRT, MOSS, MUD = mc('coarse_dirt'), mc('dirt'), mc('moss_block'), mc('mud')
PODZOL = mc('podzol[snowy=false]')
ASPHALT, BLACK = ec('smooth_basalt'), 'biomesoplenty:black_sandstone'
TUFT, FERN, BUSH = mc('grass'), mc('fern'), mc('dead_bush')
TALL = (mc('tall_grass[half=lower]'), mc('tall_grass[half=upper]'))


def slab(b, half='bottom'):
    return f'{b}_slab[type={half},waterlogged=false]'


def fence(b, **on):
    return fmt(f'{b}_fence', {**{d: str(bool(on.get(d))).lower() for d in CARD}, 'waterlogged': 'false'})


def wall(b, up=True, **on):
    return fmt(f'{b}_wall', {**{d: 'low' if on.get(d) else 'none' for d in CARD},
                             'up': str(up).lower(), 'waterlogged': 'false'})


def leaves(kind):
    return mc(f'{kind}_leaves[distance=1,persistent=true,waterlogged=false]')


def line(color, north_edge=False, cut=False):
    """Flat refueled marking along x, hugging the south (or north) edge of its cell."""
    return f"refueled:side{'_separated' if cut else ''}[color={color},facing={'west' if north_edge else 'east'}]"


# ---------------------------------------------------------------- sets
# half: carriageway half width. band[k]: surface at lateral distance k (0 = columns 7/8 ... 7 = 0/15).
def sets():
    am = mix((100, ASPHALT), (20, BLACK), (8, mc('tuff')))
    shoulder = mix((50, mc('andesite')), (40, COARSE), (24, mc('stone')), (14, mc('tuff')))
    ditch = mix((80, COARSE), (30, MUD), (18, MOSS))
    meadow = mix((112, GRASS), (16, MOSS))
    track = mix((70, mc('packed_mud')), (38, COARSE), (20, mc('smooth_sandstone')))
    sand = mix((100, mc('smooth_sandstone')), (22, mc('sandstone')), (6, mc('packed_mud')))
    nroad = mix((56, mc('andesite')), (34, mc('stone')), (20, mc('tuff')), (18, mc('cobblestone')))
    nrut = mix((70, mc('tuff')), (38, mc('andesite')), (20, COARSE))
    forest = mix((92, GRASS), (20, PODZOL), (16, MOSS))
    medroad = mix((50, mc('diorite')), (34, mc('calcite')), (30, mc('smooth_sandstone')), (14, mc('andesite')))
    dry = mix((104, GRASS), (24, COARSE))
    me_road = mix((90, ASPHALT), (14, mc('brown_terracotta')), (10, mc('packed_mud')), (14, BLACK))
    conc = mix((70, ASPHALT), (34, ec('dark_concrete_paving')), (24, ec('damaged_paving')))
    cobble = mix((60, mc('cobblestone')), (30, mc('andesite')), (20, mc('stone')), (18, ec('andesite_paving_stones')))
    return dict(
        country_american=dict(half=3, round=True, band=[am, am, am, shoulder, ditch, meadow, meadow, meadow]),
        country_middle_east=dict(half=3, round=True, band=[track, mix((80, COARSE), (48, mc('packed_mud'))), track,
                                                           sand, sand, sand, sand, sand]),
        country_nordic=dict(half=3, round=True, band=[nroad, nrut, nroad, mix((80, COARSE), (48, mc('andesite'))),
                                                      forest, forest, forest, forest]),
        country_east_asia=dict(half=3, round=True, band=[am, am, am, mc('smooth_stone'), ditch, meadow, meadow, meadow]),
        country_mediterranean=dict(half=3, round=True, band=[medroad, medroad, medroad,
                                                             mix((70, COARSE), (58, mc('diorite'))), dry, dry, dry, dry]),
        city_middle_east=dict(half=4, round=False, band=[me_road] * 4
                              + [ec('sandstone_paving_stones')]
                              + [mix((96, ec('sandstone_paving')), (32, ec('terracotta_paving')))] * 3),
        city_nordic=dict(half=4, round=False, band=[conc] * 4 + [mix((76, GRASS), (28, MOSS), (24, COARSE))]
                         + [mix((110, ec('white_concrete_paving')), (18, ec('diorite_paving')))] * 3),
        city_east_asia=dict(half=3, round=False, band=[am] * 3 + [mc('green_concrete')] * 2
                            + [mix((100, mc('smooth_stone')), (28, ec('concrete_paving')))] * 3),
        city_mediterranean=dict(half=4, round=False, band=[cobble] * 4 + [ec('polished_paving')]
                                + [mix((80, ec('diorite_paving')), (48, ec('sandstone_paving')))] * 3))


class Part:
    def __init__(self, sname, typ, var):
        self.s, self.sname, self.typ, self.var = sets()[sname], sname, typ, var
        self.conn = CONN[typ]
        self.rng = random.Random(f'road-{sname}-{typ}{var}')
        self.v = {}
        self.k = {(x, z): self.dist(x, z) for x in range(16) for z in range(16)}
        band = self.s['band']
        for (x, z), k in self.k.items():
            self.v[x, 0, z] = band[k]
        self.mouth = [rot_xz(0, z, TURNS[d]) for d in self.conn for z in range(5, 11)]

    def dist(self, x, z):
        best = 99.0
        for d in self.conn or '-':
            u, w = rot_xz(x, z, -TURNS.get(d, 0))       # in the west arm's frame
            dx = max(0, u - 7.5) if d != '-' else abs(u - 7.5)
            dz = abs(w - 7.5)
            if d != '-':
                dz = max(dz, 0.5)
                dx = dx if dx > 0 else 0
            v = math.hypot(dx, dz) if self.s['round'] else max(dx, dz)
            best = min(best, v)
        k = min(7, int(best))
        if self.typ == 'full' and 2 <= x <= 13 and 2 <= z <= 13:
            k = min(k, self.s['half'] - 1)
        if not self.conn and not self.s['round']:
            k = 6                                 # city chunk without roads: a paved square
        return k

    # ---- placement
    def clear(self, x, z):
        """3 free blocks between a standing object and the mouth of any connected carriageway."""
        return all(max(abs(x - a), abs(z - b)) >= 4 for a, b in self.mouth)

    def put(self, items, soil=None, ks=None):
        """items: [(x, y, z, state)] placed all or nothing. ks: lateral bands allowed at ground."""
        for x, y, z, _ in items:
            if not (0 <= x < 16 and 0 <= z < 16) or (x, y, z) in self.v or not self.clear(x, z):
                return False
            if ks is not None and self.k[x, z] not in ks:
                return False
        for x, y, z, s in items:
            self.v[x, y, z] = s
            if soil and y == 1:
                self.v[x, 0, z] = soil
        return True

    def cells(self, ks, p=1.0, margin=1):
        out = [c for c, k in sorted(self.k.items()) if k in ks and margin <= c[0] <= 15 - margin
               and margin <= c[1] <= 15 - margin]
        return [c for c in out if self.rng.random() < p]

    def scatter(self, ks, p, plant, soil=None):
        for x, z in self.cells(ks, p):
            if (x, 1, z) not in self.v:
                if soil:
                    self.v[x, 0, z] = soil
                under = self.v[x, 0, z]
                if isinstance(under, str) and under in (GRASS, COARSE, DIRT, MOSS, MUD, PODZOL) \
                        or isinstance(under, tuple) and all(b in (GRASS, COARSE, DIRT, MOSS, MUD, PODZOL) for _, b in under):
                    if isinstance(plant, tuple):
                        self.v[x, 1, z], self.v[x, 2, z] = plant
                    else:
                        self.v[x, 1, z] = plant

    def crack(self, ks, p, block):
        for x, z in self.cells(ks, p):
            self.v[x, 0, z] = block

    def rubble(self, ks, n, blocks):
        spots = [c for c in self.cells(ks) if self.clear(*c)]
        self.rng.shuffle(spots)
        for x, z in spots[:n]:
            self.put([(x, 1, z, slab(self.rng.choice(blocks)))])

    def run(self, k, block, gap, tall=None):
        """A broken row along lateral band k; block(on) builds the connected state."""
        cs = {c for c, v in self.k.items() if v == k and self.clear(*c)}
        keep = set()
        for x, z in sorted(cs):
            if (x // 3 * 7 + z // 3 * 5 + self.rng.randrange(2)) % 6 >= gap and (x, 1, z) not in self.v:
                keep.add((x, z))
        for x, z in sorted(keep):
            on = {d: (x + a, z + b) in keep for d, (a, b) in zip(CARD, ((0, -1), (1, 0), (0, 1), (-1, 0)))}
            self.v[x, 1, z] = block(on)
            if tall and self.rng.random() < 0.25:
                self.v[x, 2, z] = tall

    def arm(self, d, x, y, z, state):
        """A block given in the west arm's frame, turned onto arm d."""
        a, b = rot_xz(x, z, TURNS[d])
        return a, y, b, rot_state(state, TURNS[d]) if state else state

    def lines(self, rows, color, phase=lambda t: True, cut=False, north_first=False):
        reach = 4 if len(self.conn) > 2 else 8
        for d in self.conn:
            for t in range(reach):
                for z, north in rows:
                    if phase(t):
                        x, y, zz, s = self.arm(d, t, 1, z, line(color, north, cut))
                        self.v.setdefault((x, y, zz), s)

    def feature(self, build, ks_at, tries):
        """build(x, z) -> items; first spot in `tries` (west-arm x, z) on any arm that fits."""
        for d in self.conn or 'W':
            for x, z in tries:
                items = [self.arm(d, a, y, b, s) for a, y, b, s in build(x, z)]
                base = [i for i in items if i[1] == 1]
                if all((a, b) in self.k and self.k[a, b] in ks_at for a, _, b, _ in base) and self.put(items):
                    return items
        return None


# ---------------------------------------------------------------- features (west-arm frame)
def pole(trunk, h, arm):
    """Utility pole; cross arm across the road."""
    def build(x, z):
        out = [(x, y, z, trunk) for y in range(1, h)]
        out += [(x, h, z, arm(dict(south=True, north=True))), (x, h, z - 1, arm(dict(south=True))),
                (x, h, z + 1, arm(dict(north=True)))]
        return out
    return build


def tree(trunk, crown, th, top, soil):
    def build(x, z):
        out = [(x, y, z, trunk) for y in range(1, th + 1)]
        for dy, r in enumerate(top):
            y = th + 1 + dy
            out += [(x + a, y, z + b, crown) for a in range(-1, 2) for b in range(-1, 2) if abs(a) + abs(b) <= r]
        return out
    return build


def planter(crown):
    def build(x, z):
        td = lambda f: f'minecraft:spruce_trapdoor[facing={f},half=bottom,open=true,powered=false,waterlogged=false]'
        out = [(x, 1, z, MOSS), (x, 2, z, fence('minecraft:spruce')), (x, 3, z, crown), (x, 4, z, crown)]
        out += [(x, 1, z - 1, td('north')), (x, 1, z + 1, td('south')), (x - 1, 1, z, td('west')), (x + 1, 1, z, td('east'))]
        out += [(x + a, 3, z + b, crown) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]
        return out
    return build


def stall(cloth, goods):
    def build(x, z):
        out = []
        for a in (0, 3):
            out += [(x + a, 1, z, fence('minecraft:jungle')), (x + a, 2, z, fence('minecraft:jungle'))]
        out += [(x + a, 3, z + b, mc(cloth[a % len(cloth)] + '_carpet')) for a in (0, 3) for b in (0,)]
        out += [(x + 1, 3, z, slab(mc('jungle'))), (x + 2, 3, z, slab(mc('jungle')))]
        out += [(x + 1, 1, z, goods[0]), (x + 2, 1, z, goods[1])]
        return out
    return build


def lamp(post, head, h=4):
    def build(x, z):
        toward = 1 if z < 8 else -1
        return [(x, y, z, post) for y in range(1, h + 1)] + [(x, h, z + toward, head)]
    return build


def column(*states):
    return lambda x, z: [(x, y + 1, z, s) for y, s in enumerate(states)]


def spots(k, xs=(7, 8, 6, 5, 4, 9, 10, 11)):
    return [(x, 7 - k) for x in xs] + [(x, 8 + k) for x in xs]


def decorate(p):
    s, v2, t = p.sname, p.var == '_2', p.typ
    if s == 'country_american':
        p.lines([(7, False), (8, True)], 'yellow', lambda i: i % 5 != 3)
        p.crack({0, 1, 2}, 0.04, mc('tuff'))
        p.crack({1, 2}, 0.02, COARSE)
        p.scatter({1, 2}, 0.02, TUFT)
        p.scatter({4}, 0.3, FERN)
        p.scatter({5, 6, 7}, 0.3, TUFT)
        p.scatter({6, 7}, 0.06, TALL)
        p.rubble({3}, 1, [mc('andesite')])
        if v2 or t in ('bend', 'none'):
            trunk = mc('stripped_spruce_log[axis=y]')
            p.feature(pole(trunk, 6, lambda on: fence('minecraft:spruce', **on)), (5, 6), spots(5) + spots(6))
    elif s == 'country_middle_east':
        p.run(5, lambda on: wall('minecraft:mud_brick', **on), 2, slab(mc('mud_brick')))
        for x, z in p.cells({5}, 0.15):
            if p.v.get((x, 1, z), '').startswith('minecraft:mud_brick_wall'):
                p.v[x, 1, z] = mc('packed_mud')
                p.v.pop((x, 2, z), None)
        p.scatter({4, 6, 7}, 0.09, BUSH, COARSE)
        p.scatter({1}, 0.015, BUSH, COARSE)
        p.rubble({2, 3, 4}, 3, [mc('mud_brick'), mc('smooth_sandstone')])
        if v2:
            p.feature(column(mc('packed_mud'), mc('packed_mud'), slab(mc('mud_brick'))), (5,), spots(5))
    elif s == 'country_nordic':
        p.scatter({3}, 0.12, TUFT, COARSE)
        p.scatter({0}, 0.02, TUFT, COARSE)
        p.scatter({4, 5, 6, 7}, 0.14, FERN)
        p.scatter({4, 5, 6, 7}, 0.14, TUFT)
        for d in p.conn or 'W':          # snow poles
            for x, z in ((5, 4), (5, 11)) if not v2 else ((4, 4), (7, 4), (5, 11)):
                a, _, b, _ = p.arm(d, x, 1, z, '')
                if p.k[a, b] == 3:
                    p.put([(a, 1, b, fence('minecraft:spruce')), (a, 2, b, fence('minecraft:mangrove'))])
        for _ in range(4 if v2 else 3):
            x, z = p.rng.choice([(3, 2), (3, 13), (12, 2), (12, 13), (7, 2), (8, 13)])
            if v2:
                p.put(column(mc('birch_log[axis=y]'), mc('birch_log[axis=y]'), leaves('birch'), leaves('birch'))(x, z),
                      ks=(4, 5, 6, 7))
            x2, z2 = p.rng.choice([(2, 3), (13, 3), (2, 12), (13, 12)])
            p.put([(x2, 1, z2, leaves('spruce')), (x2 + 1, 1, z2, leaves('spruce')), (x2, 2, z2, leaves('spruce'))],
                  ks=(4, 5, 6, 7))
        p.rubble({3}, 1, [mc('cobblestone')])
    elif s == 'country_east_asia':
        p.run(5, lambda on: fmt('quark:azalea_hedge', {**{d: str(on[d]).lower() for d in CARD},
                                                       'extend': 'false', 'waterlogged': 'false'}), 2)
        p.crack({0, 1, 2}, 0.03, mc('tuff'))
        p.crack({3}, 0.08, mc('cracked_stone_bricks'))
        p.scatter({4}, 0.3, FERN)
        p.scatter({6, 7}, 0.35, TUFT)
        p.scatter({1, 2}, 0.015, TUFT, MOSS)
        if v2 or t in ('bend', 'none'):
            p.feature(pole(wall('minecraft:andesite'), 6, lambda on: fence('minecraft:nether_brick', **on)),
                      (6,), spots(6))
    elif s == 'country_mediterranean':
        p.run(5, lambda on: wall('minecraft:cobblestone', up=not (on['east'] and on['west']), **on), 1)
        p.scatter({4, 6, 7}, 0.2, TUFT)
        p.scatter({6, 7}, 0.04, BUSH, COARSE)
        p.scatter({1}, 0.015, TUFT, COARSE)
        p.rubble({3, 4}, 3, [mc('cobblestone'), mc('diorite')])
        if v2 or t == 'end':
            trees = [tree(mc('spruce_log[axis=y]'), leaves('spruce'), 1, (1, 1, 1, 1, 0, 0), COARSE),
                     tree(mc('oak_log[axis=y]'), leaves('azalea'), 2, (1, 2, 1), COARSE)]
            p.feature(trees[0 if t == 'straight' else 1], (6,), spots(6))
    elif s == 'city_middle_east':
        for c in p.cells({4}, 1.0, 0):
            p.v.setdefault((c[0], 1, c[1]), slab(mc('smooth_sandstone')))
        p.crack({0, 1, 2, 3}, 0.06, mc('packed_mud'))
        p.crack({5, 6, 7}, 0.07, mc('cut_sandstone'))
        p.scatter({1, 2, 3}, 0.012, BUSH, COARSE)
        p.scatter({5, 6, 7}, 0.04, BUSH, COARSE)
        p.rubble({5, 6, 7, 2, 3}, 4, [mc('smooth_sandstone'), mc('mud_brick'), mc('cut_sandstone')])
        if v2 or t in ('full', 't', 'none'):
            goods = [mc('composter'), mc('hay_block[axis=x]')]
            p.feature(stall(('orange', 'red', 'orange', 'white'), goods), (6,),
                      [(x, z) for x in (5, 6, 4, 9, 7, 8) for z in (1, 14)])
    elif s == 'city_nordic':
        p.lines([(7, False), (8, True)], 'white', lambda i: i % 4 in (1, 2))
        p.crack({0, 1, 2, 3}, 0.07, mc('cracked_stone_bricks'))
        p.crack({5, 6, 7}, 0.04, ec('damaged_paving'))
        p.scatter({4}, 0.45, TUFT)
        p.scatter({4}, 0.08, TALL)
        p.scatter({1, 2, 3}, 0.015, TUFT, MOSS)
        p.rubble({5, 6, 7, 3}, 3, [mc('cobblestone'), mc('andesite')])
        if t in ('straight', 'bend', 't', 'all', 'end'):
            head = slab(mc('polished_deepslate'), 'top')
            p.feature(lamp(wall('minecraft:polished_deepslate'), head), (4,) if not v2 else (5,), spots(4 + v2))
        if v2:
            p.feature(column(fence('minecraft:spruce'), leaves('birch'), leaves('birch')), (6,), spots(6))
    elif s == 'city_east_asia':
        p.lines([(5, True), (10, False)], 'white')
        p.lines([(7, False), (8, True)], 'white', lambda i: i % 4 in (1, 2), cut=True)
        p.crack({0, 1, 2}, 0.04, mc('tuff'))
        p.crack({3, 4}, 0.09, mc('green_terracotta'))
        p.crack({5, 6, 7}, 0.05, mc('cracked_stone_bricks'))
        p.scatter({5, 6, 7}, 0.03, TUFT, MOSS)
        p.rubble({5, 6, 7}, 3, [mc('stone'), mc('andesite')])
        if v2 or t in ('straight', 'end', 'bend'):
            arm = lambda on: fence('minecraft:nether_brick', **on)
            p.feature(pole(wall('minecraft:andesite'), 6, arm), (5,), spots(5))
        if v2:
            p.feature(column(mc('composter'), slab(mc('smooth_stone'))), (6,), spots(6, (10, 11, 4, 5)))
    else:
        p.crack({0, 1, 2, 3}, 0.04, mc('mossy_cobblestone'))
        p.crack({5, 6, 7}, 0.05, ec('damaged_paving'))
        p.scatter({1, 2, 3}, 0.015, TUFT, MOSS)
        p.scatter({7}, 0.03, TUFT, MOSS)
        for d in p.conn:                 # bollards
            for x in (4, 6):
                for z in (3, 12):
                    a, _, b, _ = p.arm(d, x, 1, z, '')
                    if p.k[a, b] == 4 and p.rng.random() < 0.85:
                        p.put([(a, 1, b, wall('minecraft:stone_brick'))])
        if v2 or t in ('full', 'bend', 'none', 't'):
            for i in range(2 if v2 else 1):
                p.feature(planter(leaves('azalea' if i else 'oak')), (5, 6, 7), spots(6, (6, 7, 8, 9, 10, 11, 5)))
        p.rubble({5, 6, 7}, 2, [mc('cobblestone'), mc('diorite')])


def build(sname, typ, var):
    p = Part(sname, typ, var)
    decorate(p)
    return p


# ---------------------------------------------------------------- write
def write():
    shutil.rmtree(os.path.join(O, 'data'), ignore_errors=True)
    os.makedirs(os.path.join(LC, 'parts'))
    os.makedirs(os.path.join(LC, 'palettes'))
    chars = {mc('air'): ' '}
    free = iter([c for c in map(chr, range(33, 127)) if c not in '"\\'] + [chr(c) for c in range(0xA1, 0x17F) if c != 0xAD])

    def ch(spec):
        if spec not in chars:
            chars[spec] = next(free)
        return chars[spec]

    for sname in sets():
        for typ, var in PARTS:
            p = build(sname, typ, var)
            top = max(y for _, y, _ in p.v)
            slices = [[''.join(ch(p.v.get((x, y, z), mc('air'))) for x in range(16)) for z in range(16)]
                      for y in range(top + 1)]
            name = f'road_{sname}_{typ}{var}'
            with open(os.path.join(LC, 'parts', name + '.json'), 'w', encoding='utf-8') as f:
                json.dump(dict(refpalette=f'{NS}:road_palette', xsize=16, zsize=16, slices=slices), f, indent=1,
                          ensure_ascii=False)
    pal = []
    for spec, c in chars.items():
        if isinstance(spec, tuple):
            pal.append(dict(char=c, blocks=[dict(random=w, block=b) for w, b in spec]))
        else:
            pal.append(dict(char=c, block=spec))
    with open(os.path.join(LC, 'palettes', 'road_palette.json'), 'w', encoding='utf-8') as f:
        json.dump(dict(palette=pal), f, indent=1, ensure_ascii=False)


def load():
    pal = {}
    for e in json.load(open(os.path.join(LC, 'palettes', 'road_palette.json'), encoding='utf-8'))['palette']:
        pal[e['char']] = [(b['random'], b['block']) for b in e['blocks']] if 'blocks' in e else [(128, e['block'])]
    parts = {os.path.basename(f)[:-5]: json.load(open(f, encoding='utf-8'))
             for f in sorted(glob.glob(os.path.join(LC, 'parts', '*.json')))}
    return pal, parts


# ---------------------------------------------------------------- check
def block_index():
    """id -> blockstate json, from the pack's mod jars (nested too) and the vanilla client jar."""
    out = {}

    def scan(z):
        for n in z.namelist():
            a = n.split('/')
            if n.endswith('.json') and len(a) >= 4 and a[0] == 'assets' and a[2] == 'blockstates':
                out[f"{a[1]}:{'/'.join(a[3:])[:-5]}"] = (z.filename, n)
            elif n.endswith('.jar') and n.startswith('META-INF/'):
                inner = zipfile.ZipFile(io.BytesIO(z.read(n)))
                inner.filename = (z.filename, n)
                scan(inner)
    jars = glob.glob(os.path.join(SC, 'srv/pack/mods/*.jar')) + [os.path.join(SC, 'agent_rural/client/client.jar')]
    for j in jars:
        with zipfile.ZipFile(j) as z:
            scan(z)
    return out


def state_ok(index, state):
    """Property names and values appear in the block's blockstate file (waterlogged etc. may be absent)."""
    name, props = parse(state)
    src, member = index[name]
    if isinstance(src, tuple):
        z = zipfile.ZipFile(io.BytesIO(zipfile.ZipFile(src[0]).read(src[1])))
    else:
        z = zipfile.ZipFile(src)
    d = json.loads(z.read(member))
    seen = {}
    for key in d.get('variants', {}):
        for kv in key.split(','):
            if '=' in kv:
                k, v = kv.split('=')
                seen.setdefault(k, set()).add(v)

    def when(w):
        for k, v in w.items():
            if k in ('OR', 'AND'):
                for x in v:
                    when(x)
            else:
                seen.setdefault(k, set()).update(str(v).lower().split('|'))
    for m in d.get('multipart', []):
        when(m.get('when', {}))
    bad = [f'{k}={v}' for k, v in props.items() if k in seen and v not in seen[k]
           and not (v in ('false', 'none', 'true'))]
    return bad


FLAT = ('refueled:', '_carpet', 'minecraft:grass', 'minecraft:fern', 'minecraft:dead_bush', 'minecraft:tall_grass', 'minecraft:air')
SOIL = {mc(n) for n in ('grass_block', 'dirt', 'coarse_dirt', 'moss_block', 'mud', 'podzol')}


def flat(state):
    n = parse(state)[0]
    return n == 'minecraft:air' or n.startswith('refueled:') or n.endswith('_carpet') \
        or n in (TUFT, FERN, BUSH, mc('tall_grass'))


def check():
    errs = []
    pal, parts = load()
    index = block_index()
    want = {f'road_{s}_{t}{v}' for s in sets() for t, v in PARTS}
    if set(parts) != want:
        errs.append(f'part set differs: {set(parts) ^ want}')
    used = set()
    for c, opts in pal.items():
        if len(c) != 1 or sum(w for w, _ in opts) != 128:
            errs.append(f'palette {c!r}: bad entry')
        for _, b in opts:
            n = parse(b)[0]
            used.add(b)
            if n not in index:
                errs.append(f'unknown id {n}')
            elif state_ok(index, b):
                errs.append(f'bad state {b}: {state_ok(index, b)}')
            if n.endswith(('sand', 'gravel', '_powder', 'anvil')) or n.endswith('suspicious_sand'):
                errs.append(f'gravity block {n}')
    if pal.get(' ') != [(128, 'minecraft:air')]:
        errs.append("' ' is not air")
    cross = {}                                    # set -> (profile, part)
    for name, d in parts.items():
        sname, typ = next((s, name[len(s) + 6:].removesuffix('_2')) for s in sorted(sets(), key=len, reverse=True)
                          if name.startswith(f'road_{s}_'))
        sl = d['slices']
        if d['xsize'] != 16 or d['zsize'] != 16 or d['refpalette'] != f'{NS}:road_palette' \
                or any(len(s) != 16 or any(len(r) != 16 for r in s) for s in sl):
            errs.append(f'{name}: bad size or palette ref')
            continue
        if any(c not in pal for s in sl for r in s for c in r):
            errs.append(f'{name}: undefined character')
            continue

        def states(x, y, z):
            return [b for _, b in pal[sl[y][z][x]]] if y < len(sl) else [mc('air')]
        if any(mc('air') in states(x, 0, z) for x in range(16) for z in range(16)):
            errs.append(f'{name}: slice 0 not full')
        for x in range(16):
            for z in range(16):
                for y in range(1, len(sl)):
                    b = states(x, y, z)[0]
                    n, pr = parse(b)
                    if n in (TUFT, FERN, BUSH, mc('tall_grass')):
                        if pr.get('half') == 'upper':
                            if parse(states(x, y - 1, z)[0]) != (mc('tall_grass'), {'half': 'lower'}):
                                errs.append(f'{name}: lone upper grass {x},{y},{z}')
                        else:
                            if not all(parse(u)[0] in SOIL for u in states(x, y - 1, z)):
                                errs.append(f'{name}: plant not on soil {x},{y},{z}')
                            if pr.get('half') == 'lower' and parse(states(x, y + 1, z)[0]) != (n, {'half': 'upper'}):
                                errs.append(f'{name}: half a double plant {x},{y},{z}')
                    if n.endswith('_leaves') and pr.get('persistent') != 'true':
                        errs.append(f'{name}: leaves not persistent')
        mouth = []
        for side in CONN[typ]:
            n_ = TURNS[side]
            edge = []
            for t in range(1):
                for z in range(16):
                    x, zz = rot_xz(t, z, n_)
                    col = []
                    for y in (0, 1, 2):
                        col.append(tuple(rot_state(b, -n_) for b in states(x, y, zz)))
                    edge.append(tuple(col))
            # markings hug one edge of their cell, so mirror twins compare equal
            ref = cross.setdefault(sname, (edge, name))
            if edge != ref[0]:
                errs.append(f'{name}: border {side} differs from {ref[1]}')
            for z in range(5, 11):
                if not (flat(edge[z][1][0]) and flat(edge[z][2][0])):
                    errs.append(f'{name}: carriageway blocked at {side} column {z}')
                mouth.append(rot_xz(0, z, n_))
            # straight 3 wide path from the edge to the middle
            for t in range(9):
                for z in (6, 7, 8):
                    x, zz = rot_xz(t, z, n_)
                    if not (flat(states(x, 1, zz)[0]) and flat(states(x, 2, zz)[0])):
                        errs.append(f'{name}: path blocked from {side} at {x},{zz}')
        for x in range(16):
            for z in range(16):
                b1 = states(x, 1, z)[0]
                kerb = parse(b1)[0] == 'minecraft:smooth_sandstone_slab' and 'city_middle_east' == sname
                if not flat(b1) and not kerb and any(max(abs(x - a), abs(z - b)) < 4 for a, b in mouth):
                    errs.append(f'{name}: object too close to a mouth {x},{z}')

        def walk(x, z):
            a, b = states(x, 1, z)[0], states(x, 2, z)[0]
            return (flat(a) or parse(a)[1].get('type') == 'bottom' and a.split('[')[0].endswith('_slab')) and flat(b)
        if CONN[typ]:
            starts = [rot_xz(0, 7, TURNS[s]) for s in CONN[typ]]
            seen, q = {starts[0]}, deque([starts[0]])
            while q:
                x, z = q.popleft()
                for c in ((x + 1, z), (x - 1, z), (x, z + 1), (x, z - 1)):
                    if 0 <= c[0] < 16 and 0 <= c[1] < 16 and c not in seen and walk(*c):
                        seen.add(c)
                        q.append(c)
            if any(s not in seen for s in starts):
                errs.append(f'{name}: sides not connected')
    for e in errs[:40]:
        print('FAIL', e)
    print(f'{len(parts)} parts, {len(pal)} palette entries, {len(used)} states: {len(errs)} errors')
    return not errs


# ---------------------------------------------------------------- preview
def preview():
    from PIL import Image, ImageDraw
    col = json.load(open(os.path.join(SC, 'agent_culture_blocks/all.json')))['col']
    fixed = {'grass_block': '#6a9a42', 'moss_block': '#59702c', 'coarse_dirt': '#77553a', 'dirt': '#866043', 'mud': '#3c393d',
             'podzol': '#5c4020', 'grass': '#86b851', 'tall_grass': '#86b851', 'fern': '#5d8f3f', 'dead_bush': '#8a6a38',
             'packed_mud': '#8e6a4f', 'mud_brick': '#89684f', 'smooth_sandstone': '#dfd6aa', 'sandstone': '#d8cb9b',
             'cut_sandstone': '#d9ce9f', 'andesite': '#888889', 'stone': '#7d7d7d', 'tuff': '#6c6d66', 'cobblestone': '#727272',
             'mossy_cobblestone': '#6e765f', 'diorite': '#bdbdbd', 'calcite': '#dfe0dc', 'smooth_stone': '#9e9e9e',
             'cracked_stone_bricks': '#6e6d6e', 'brown_terracotta': '#4d3324', 'green_concrete': '#495b24',
             'green_terracotta': '#4c532a', 'spruce_leaves': '#35573a', 'birch_leaves': '#70924a', 'oak_leaves': '#4f7a2e',
             'azalea_leaves': '#5d7a2c', 'spruce_log': '#3b2712', 'stripped_spruce_log': '#73593a', 'oak_log': '#6d5532',
             'birch_log': '#d8d7d2', 'spruce': '#735531', 'mangrove': '#8a3630', 'jungle': '#a07351', 'nether_brick': '#2c161a',
             'polished_deepslate': '#48484a', 'stone_brick': '#7a797a', 'hay_block': '#b5961d', 'composter': '#6e4a26',
             'azalea_hedge': '#46702c', 'orange_carpet': '#e06d12', 'red_carpet': '#a02722', 'white_carpet': '#e9ecec', 'black_sandstone': '#262628'}

    def rgb(state):
        n = parse(state)[0]
        short = n.split(':')[1]
        c = fixed.get(short)
        for suf in ('_slab', '_wall', '_fence', '_trapdoor'):
            if not c and short.endswith(suf):
                c = fixed.get(short[:-len(suf)])
        c = c or col.get(n) or '#ff00ff'
        return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))

    pal, parts = load()
    W, D = 5, 4
    h = {(0, 0), (1, 0), (0, 1), (1, 1), (2, 1), (3, 1), (1, 3), (2, 3), (3, 3), (0, 3)}
    v = {(1, 0), (1, 1), (3, 0), (3, 1), (3, 2), (1, 2), (2, 0)}

    def pick(mask):
        for typ, sides in CONN.items():
            for n in range(4):
                if typ != 'full' and {list(TURNS)[(TURNS[s] + n) % 4] for s in sides} == mask:
                    return typ, n
    S, sheets = 6, []
    for sname in sets():
        rng = random.Random(sname)
        world, count = {}, {}
        for cz in range(D):
            for cx in range(W):
                mask = {d for d, on in zip('WENS', ((cx - 1, cz) in h, (cx, cz) in h, (cx, cz - 1) in v, (cx, cz) in v)) if on}
                typ, n = pick(mask)
                if (cx, cz) == (1, 1):
                    typ, n = 'full', 0
                count[typ] = count.get(typ, 0) + 1
                var = '_2' if typ in ('straight', 'all') and count[typ] % 2 == 0 else ''
                sl = parts[f'road_{sname}_{typ}{var}']['slices']
                for y, layer in enumerate(sl):
                    for z, row in enumerate(layer):
                        for x, c in enumerate(row):
                            if c != ' ':
                                a, b = rot_xz(x, z, n)
                                opts = pal[c]
                                st = rng.choices([o[1] for o in opts], [o[0] for o in opts])[0]
                                world[cx * 16 + a, y, cz * 16 + b] = rot_state(st, n)
        top = Image.new('RGB', (W * 16 * S, D * 16 * S + 40), (30, 30, 34))
        obl = Image.new('RGB', top.size, (30, 30, 34))
        dt, do = ImageDraw.Draw(top), ImageDraw.Draw(obl)

        def paint(dr, x, y, z, state, ox, oy, ht):
            n, pr = parse(state)
            c = rgb(state)
            j = ((x * 31 + z * 17 + y * 7) % 5 - 2) * 3
            c = tuple(max(0, min(255, i + j)) for i in c)
            px, py = ox + x * S, oy + z * ht
            if n.startswith('refueled:'):
                f = pr['facing']
                dash = 1 if n.endswith('separated') else 0
                r = {'north': (px + 4, py + dash, px + 4, py + ht - 1 - dash), 'south': (px + 1, py + dash, px + 1, py + ht - 1 - dash),
                     'east': (px + dash, py + ht - 2, px + S - 1 - dash, py + ht - 2), 'west': (px + dash, py + 1, px + S - 1 - dash, py + 1)}[f]
                dr.line(r, fill={'yellow': (214, 176, 50), 'white': (225, 225, 225)}[pr['color']])
            elif n in (TUFT, FERN, BUSH, mc('tall_grass')):
                for i, k in ((1, 1), (3, 3), (4, 1), (2, 4)):
                    dr.point((px + i, py + k * ht // S), fill=c)
            elif n.endswith(('_fence', '_wall')):
                dr.rectangle((px + 1, py + 1, px + S - 2, py + ht - 2), fill=c)
                for d, (a, b) in zip(CARD, ((0, -1), (1, 0), (0, 1), (-1, 0))):
                    if pr.get(d) in ('true', 'low'):
                        dr.line((px + 3, py + ht // 2, px + 3 + a * 3, py + ht // 2 + b * 3), fill=c, width=2)
            elif n.endswith('_trapdoor'):
                dr.rectangle((px, py, px + S - 1, py + ht - 1), outline=c)
            else:
                dr.rectangle((px, py, px + S - 1, py + ht - 1), fill=c)
        for (x, y, z), st in sorted(world.items(), key=lambda i: i[0][1]):
            paint(dt, x, y, z, st, 0, 40, S)
        BH = 5
        for (x, y, z), st in sorted(world.items(), key=lambda i: (i[0][2], i[0][1])):
            oy = 70 - y * BH
            n = parse(st)[0]
            if y and not n.startswith('refueled') and n not in (TUFT, FERN, BUSH, mc('tall_grass')):
                half = BH // 2 if n.endswith(('_slab', '_carpet')) else BH
                oy += BH - half
                thin = 2 if n.endswith(('_fence', '_wall')) else 0
                c = tuple(int(i * 0.6) for i in rgb(st))
                do.rectangle((x * S + thin, oy + z * 4 + 4, x * S + S - 1 - thin, oy + z * 4 + 3 + half), fill=c)
            elif y:
                oy += BH
            paint(do, x, y, z, st, 0, oy, 4)
        row = Image.new('RGB', (top.width * 2 + 10, top.height), (255, 255, 255))
        row.paste(top, (0, 0))
        row.paste(obl, (top.width + 10, 0))
        ImageDraw.Draw(row).text((6, 6), sname, fill=(255, 255, 255))
        sheets.append(row)
    out = Image.new('RGB', (sheets[0].width, sum(s.height + 8 for s in sheets)), (255, 255, 255))
    y = 0
    for s in sheets:
        out.paste(s, (0, y))
        y += s.height + 8
    out.save(os.path.join(O, 'preview.png'))


if __name__ == '__main__':
    if '--check' in sys.argv:
        sys.exit(0 if check() else 1)
    write()
    preview()
