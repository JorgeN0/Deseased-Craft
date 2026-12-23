#!/usr/bin/env python3
"""Lost Cities 7.4.11 data for an old Middle Eastern / North African town quarter.

medina.py            write data/ and preview.png (preview needs Pillow)
medina.py --check    validate the files on disk, exit 1 on failure

Coordinates: x west->east (index in a slice string), z north->south (string index
in a slice), y = slice. Slice 0 = city ground level = street surface block.
"""
import json, os, random, shutil, sys
from collections import deque

O = os.path.dirname(os.path.abspath(__file__))
SC = os.path.dirname(O)
NS = 'injury_fusion'
LC = os.path.join(O, 'data', NS, 'lostcities')
H = 24                      # 4 parts of 6 slices
MASKS, VARS = range(1, 16), 'abc'
N, E, S, W = 1, 2, 4, 8
DIRS = {'north': (0, -1), 'east': (1, 0), 'south': (0, 1), 'west': (-1, 0)}
OPP = {'north': 'south', 'south': 'north', 'east': 'west', 'west': 'east'}
EASY = 'easymobs'
L = 'deceasedcraft:building_residentiala/'
LOOT = [L + 'ground/oak_crate', L + 'floor1/lootr_chest']

# ---------------------------------------------------------------- palette
PAL, CH = {}, {}            # key -> char, char -> entry
_chars = iter([c for c in map(chr, range(33, 127)) if c not in '"\\'] +
              [chr(c) for c in range(0xA1, 0x17F) if c != 0xAD])


def P(spec, **extra):
    """Character for a block state (or weighted [(weight, state)], weights sum 128)."""
    if spec == 'minecraft:air' and not extra:
        return ' '
    key = json.dumps([spec, extra], sort_keys=True)
    if key not in PAL:
        c = next(_chars)
        e = {'char': c}
        if isinstance(spec, list):
            e['blocks'] = [{'random': w, 'block': b} for w, b in spec]
        else:
            e['block'] = spec
        e.update(extra)
        PAL[key], CH[c] = c, e
    return PAL[key]


CH[' '] = {'char': ' ', 'block': 'minecraft:air'}


def mc(n):
    return 'minecraft:' + n


def worn(main, other, w=12):
    return P([(128 - w, main), (w, other)])


WALLS = [worn(mc('packed_mud'), mc('mud_bricks')),
         worn(mc('mud_bricks'), mc('packed_mud'), 18),
         worn(mc('smooth_sandstone'), mc('sandstone'), 16),
         worn(mc('white_terracotta'), mc('packed_mud'), 7),
         worn(mc('terracotta'), mc('packed_mud'), 9),
         worn(mc('orange_terracotta'), mc('terracotta'), 14),
         worn('embellishcraft:sandstone_large_bricks', mc('smooth_sandstone'), 10)]
TRIMS = [P(mc('cut_sandstone')), P('quark:carved_mud_bricks'), P(mc('mud_bricks'))]
ROOFS = [worn(mc('packed_mud'), mc('brown_terracotta'), 14), worn(mc('mud_bricks'), mc('packed_mud'), 20),
         worn(mc('smooth_sandstone'), mc('sandstone'), 20)]
PAVE = P([(84, mc('packed_mud')), (26, mc('mud_bricks')), (12, mc('cut_sandstone')), (6, mc('coarse_dirt'))])
EARTH = P(mc('packed_mud'))
FLOOR0 = [P(mc('cut_sandstone')), P(mc('mud_bricks'))]
PLANKS = [P(mc(w + '_planks')) for w in ('jungle', 'acacia', 'dark_oak')]
LATTICE = P('quark:mud_brick_lattice')
PANE = P('buildersdelight:jungle_glass_pane_1')
LOG = P(mc('stripped_dark_oak_log[axis=y]'))
FENCE = P(mc('jungle_fence'))
DFENCE = P(mc('dark_oak_fence'))
MWALL = [P(mc('mud_brick_wall')), P(mc('sandstone_wall'))]
LEAVES = P(mc('jungle_leaves[persistent=true,distance=1]'))
CAULDRON = P(mc('cauldron'))
BARREL = P(mc('barrel[facing=up,open=false]'))
TABLE = P(mc('crafting_table'))
BOOKS = P(mc('bookshelf'))
POTS = [P(mc(n)) for n in ('potted_cactus', 'potted_dead_bush', 'flower_pot', 'potted_fern')]
RUGS = [P(mc(c + '_carpet')) for c in ('red', 'orange', 'brown', 'white', 'yellow', 'cyan')]
CLOTH = [P(mc(c + '_carpet')) for c in ('red', 'orange', 'white', 'yellow', 'blue', 'green')]
SPAWN = P(mc('spawner'), mob=EASY)
AWNINGS = ['redeco:brown_awning', 'redeco:orange_awning']


def door(wood, half, facing, opened):
    return P(mc(f'{wood}_door[half={half},facing={facing},hinge=left,open={str(opened).lower()},powered=false]'))


def ladder(facing):
    return P(mc(f'ladder[facing={facing},waterlogged=false]'))


def slab(base, half='bottom'):
    return P(f'{base}_slab[type={half},waterlogged=false]')


def stair(base, facing, half='bottom'):
    return P(f'{base}_stairs[facing={facing},half={half},shape=straight,waterlogged=false]')


def chest(facing, floor):
    return P(f'lootr:lootr_chest[type=single,facing={facing},waterlogged=false]', loot=LOOT[min(floor, 1)])


def state_of(c):
    e = CH[c]
    return e['block'] if 'block' in e else e['blocks'][0]['block']


# ---------------------------------------------------------------- voxels and walking
def kind(c):
    """0 passable, 1 ladder, 2 solid floor-like, 3 solid but too tall/small to stand on."""
    if c == ' ':
        return 0
    n = state_of(c).split('[')[0]
    if n.endswith(('_door', '_carpet')):
        return 0
    if n.endswith('ladder'):
        return 1
    if n.endswith(('_fence', '_wall', '_pane', 'awning', '_trapdoor', '_button')) or 'potted' in n or n.endswith('flower_pot'):
        return 3
    return 2


class Grid:
    def __init__(self, w, d):
        self.w, self.d = w, d
        self.v = [[[' '] * w for _ in range(d)] for _ in range(H)]

    def get(self, x, y, z):
        if 0 <= x < self.w and 0 <= z < self.d and 0 <= y < H:
            return self.v[y][z][x]
        return ' '

    def set(self, x, y, z, c):
        if 0 <= x < self.w and 0 <= z < self.d and 0 <= y < H:
            self.v[y][z][x] = c

    def inside(self, x, z):
        return 0 <= x < self.w and 0 <= z < self.d


def passable(g, x, y, z):
    return kind(g.get(x, y, z)) < 2


def standable(g, x, y, z):
    """Player feet at y: 2 high, supported by a block or on a ladder."""
    if not (passable(g, x, y, z) and passable(g, x, y + 1, z)):
        return False
    return kind(g.get(x, y, z)) == 1 or kind(g.get(x, y - 1, z)) in (1, 2)


def flood(g, starts):
    seen = set(p for p in starts if standable(g, *p))
    q = deque(seen)
    while q:
        x, y, z = q.popleft()
        nxt = []
        for dx, dz in DIRS.values():
            a, b = x + dx, z + dz
            if not g.inside(a, b):
                continue
            nxt.append((a, y, b))
            if passable(g, x, y + 2, z):
                nxt.append((a, y + 1, b))           # step / jump up one
            if passable(g, a, y + 1, b):
                nxt.append((a, y - 1, b))           # down one
        if kind(g.get(x, y, z)) == 1:
            nxt.append((x, y + 1, z))
        if kind(g.get(x, y - 1, z)) == 1:
            nxt.append((x, y - 1, z))
        for p in nxt:
            if p not in seen and standable(g, *p):
                seen.add(p)
                q.append(p)
    return seen


# ---------------------------------------------------------------- town tiles
def lane_cells(mask):
    single = bin(mask).count('1') == 1
    lo, hi = (5, 10) if single else (6, 9)          # dead end widens into a small court
    s = {(x, z) for x in range(lo, hi + 1) for z in range(lo, hi + 1)}
    for x in range(6, 10):
        for t in range(0, 7):
            if mask & N: s.add((x, t))
            if mask & S: s.add((x, 15 - t))
            if mask & W: s.add((t, x))
            if mask & E: s.add((15 - t, x))
    return s


def partition(mask, lane, rng):
    """Free cells -> 2..4 houses. Quadrants joined through closed sides."""
    quad = {'NW': 0, 'NE': 1, 'SE': 2, 'SW': 3}
    strips = {N: (0, 1, 0), E: (1, 2, 1), S: (3, 2, 0), W: (0, 3, 1)}  # (low quad, high quad, axis)
    closed = [b for b in strips if not mask & b]
    parent = list(range(4))

    def find(i):
        while parent[i] != i:
            i = parent[i]
        return i
    mode, merges = {}, 0
    rng.shuffle(closed)
    for b in closed:
        opts = ['split', 'split', 'low', 'high'] + (['merge'] * 3 if merges < 2 else [])
        mode[b] = rng.choice(opts)
        if mode[b] == 'merge':
            a, c = find(strips[b][0]), find(strips[b][1])
            if a != c:
                parent[c] = a
                merges += 1
    owner = {}
    for x in range(16):
        for z in range(16):
            if (x, z) in lane:
                continue
            ew = 0 if x <= 5 else 1 if x >= 10 else None
            ns = 0 if z <= 5 else 1 if z >= 10 else None
            if ew is not None and ns is not None:
                q = [[quad['NW'], quad['NE']], [quad['SW'], quad['SE']]][ns][ew]
            else:
                if ew is None and ns is None:        # center rim next to a court
                    ns, ew = (0 if z < 8 else 1), (0 if x < 8 else 1)
                    q = [[0, 1], [3, 2]][ns][ew]
                    owner[x, z] = find(q)
                    continue
                if ew is None:
                    b, t = (N, x) if ns == 0 else (S, x)
                else:
                    b, t = (W, z) if ew == 0 else (E, z)
                lo, hi, _ = strips[b]
                m = mode.get(b)
                if m is None:                        # beside an arm: stays with its quadrant
                    q = lo if t < 8 else hi
                else:
                    q = lo if m in ('low', 'merge') or (m == 'split' and t < 8) else hi
            owner[x, z] = find(q)
    houses = {}
    for p, q in owner.items():
        houses.setdefault(q, set()).add(p)
    return [houses[k] for k in sorted(houses)]


def connected(cells):
    if not cells:
        return True
    q, seen = [next(iter(cells))], set()
    while q:
        x, z = q.pop()
        if (x, z) in seen or (x, z) not in cells:
            continue
        seen.add((x, z))
        q += [(x + 1, z), (x - 1, z), (x, z + 1), (x, z - 1)]
    return len(seen) == len(cells)


def add(p, d, k=1):
    return (p[0] + DIRS[d][0] * k, p[1] + DIRS[d][1] * k)


class Fail(Exception):
    pass


def tile(mask, var, seed):
    rng = random.Random(f'medina-{mask}-{var}-{seed}')
    g = Grid(16, 16)
    lane = lane_cells(mask)
    market = var == 'c'
    regions = partition(mask, lane, rng)
    if not 2 <= len(regions) <= 4 or not all(connected(r) for r in regions):
        raise Fail('partition')
    for x in range(16):
        for z in range(16):
            g.set(x, 0, z, PAVE if (x, z) in lane else EARTH)

    walls = rng.sample(WALLS, 3)
    storeys = [rng.choice([1, 2, 2, 2, 3]) for _ in regions]
    if max(storeys) < 2:
        storeys[0] = 2
    houses = []
    for i, cells in enumerate(regions):
        inner = {(x, z) for x, z in cells
                 if all((x + a, z + b) in cells for a in (-1, 0, 1) for b in (-1, 0, 1))}
        if len(inner) < 8 or not connected(inner):
            raise Fail('tiny house')
        levels = [0]
        for _ in range(storeys[i]):
            levels.append(levels[-1] + rng.choice([4, 4, 5]))
        houses.append(dict(cells=cells, inner=inner, levels=levels, wall=walls[i % 3], trim=rng.choice(TRIMS),
                           roof=rng.choice(ROOFS), planks=rng.choice(PLANKS), wood=rng.choice(['jungle', 'spruce', 'dark_oak']),
                           court=set(), keep=set(), band=rng.random() < 0.35, terrace=set()))

    # inner courtyard: biggest house (and sometimes a second)
    order = sorted(houses, key=lambda h: -len(h['inner']))
    for n, h in enumerate(order[:2]):
        if n and (len(h['inner']) < 24 or rng.random() < 0.5):
            continue
        inner = h['inner']
        size = 3 if len(inner) >= 36 else 2
        opts = []
        for x, z in sorted(inner):
            c = {(x + a, z + b) for a in range(size) for b in range(size)}
            if c <= inner and connected(inner - c) and len(inner - c) >= 8:
                opts.append(c)
        if opts:
            h['court'] = rng.choice(opts)
    if not any(h['court'] for h in houses):
        raise Fail('no court')

    # shells
    for h in houses:
        cells, inner, lv, wm = h['cells'], h['inner'], h['levels'], h['wall']
        roof = lv[-1]
        for x, z in cells - inner:
            for y in range(1, roof + 1):
                g.set(x, y, z, wm)
            for y in (lv[1:] if h['band'] else lv[-1:]):
                g.set(x, y, z, h['trim'])
        for x, z in inner:
            g.set(x, 0, z, PAVE if (x, z) in h['court'] else FLOOR0[h['wall'] < walls[0]])
            if (x, z) in h['court']:
                continue
            for y in lv[1:-1]:
                g.set(x, y, z, h['planks'])
            g.set(x, roof, z, h['roof'])
        # parapet
        style = rng.choice(['full', 'merlon', 'wall', 'full'])
        rim = set(cells - inner)
        for x, z in inner - h['court']:
            if any((x + a, z + b) in h['court'] for a, b in DIRS.values()):
                rim.add((x, z))                       # rail around the court on the roof
                g.set(x, roof + 1, z, FENCE)
        for x, z in sorted(cells - inner):
            c = MWALL[h['wall'] in walls[1:2]] if style == 'wall' else wm
            g.set(x, roof + 1, z, c)
            corner = sum((x + a, z + b) in cells for a, b in DIRS.values()) <= 2
            if style == 'merlon' and (x + z) % 2 == 0 or style != 'wall' and corner:
                g.set(x, roof + 2, z, wm if style != 'merlon' else slab(mc('mud_brick')))
        h['rim'] = rim

    # doors (lane side), ladders
    for h in houses:
        cells, inner = h['cells'], h['inner']
        lanewall = []
        for p in sorted(cells - inner):
            if 0 in p or 15 in p:
                continue
            for d in DIRS:
                if add(p, d) in lane and add(p, OPP[d]) in inner:
                    lanewall.append((p, d))
        if not lanewall:
            raise Fail('no door spot')
        p, d = rng.choice(lanewall)
        h['lanewall'], h['door'] = lanewall, (p, d)
        opened = rng.random() < 0.6
        g.set(p[0], 1, p[1], door(h['wood'], 'lower', OPP[d], opened))
        g.set(p[0], 2, p[1], door(h['wood'], 'upper', OPP[d], opened))
        g.set(p[0], 3, p[1], LOG)
        h['keep'].add(add(p, OPP[d]))
        spots = []
        for q in sorted(inner - h['court'] - h['keep']):
            for d2 in DIRS:
                w = add(q, d2)
                if w in cells - inner and w != p and any(add(q, k) in inner - h['court'] for k in DIRS):
                    spots.append((q, d2))
        if not spots:
            raise Fail('no ladder spot')
        q, d2 = rng.choice(spots)
        h['ladder'] = q
        h['keep'].add(q)
        for y in range(1, h['levels'][-1] + 1):
            g.set(q[0], y, q[1], ladder(OPP[d2]))

    # windows, stalls, awnings, shutters
    awn = rng.choice(AWNINGS)
    for h in houses:
        lv = h['levels']
        dp = h['door'][0]
        for p, d in h['lanewall']:
            if abs(p[0] - dp[0]) + abs(p[1] - dp[1]) < 2:
                continue
            x, z = p
            out = add(p, d)
            if market and add(p, OPP[d]) not in h['keep']:
                if rng.random() < 0.7:
                    for y in (1, 2):
                        g.set(x, y, z, ' ')
                    g.set(x, 1, z, rng.choice([BARREL, slab(mc('jungle'), 'top'), slab(mc('dark_oak'), 'top')]))
                    g.set(x, 3, z, LOG)
                    g.set(out[0], 4, out[1], P(f'{awn}[facing={d}]'))
            elif rng.random() < 0.2:
                g.set(x, 3 if rng.random() < 0.5 else 2, z, LATTICE)
        for k in range(1, len(lv) - 1):
            f = lv[k]
            for p, d in h['lanewall']:
                if (p[0] + p[1]) % 2 == 0 and rng.random() < 0.75:
                    w = LATTICE if rng.random() < 0.65 else PANE
                    g.set(p[0], f + 2, p[1], w)
                    out = add(p, d)
                    if rng.random() < 0.22:
                        g.set(out[0], f + 2, out[1], P(mc(f'jungle_trapdoor[facing={d},half=bottom,open=true,powered=false,waterlogged=false]')))
                    elif rng.random() < 0.2:
                        g.set(out[0], f + 1, out[1], slab(mc('dark_oak'), 'top'))
        # windows onto the court
        for x, z in sorted(h['court']):
            for d in DIRS:
                w = add((x, z), d)
                if w in h['cells'] - h['inner'] and (w[0] + w[1]) % 2 == 0 and not (0 in w or 15 in w):
                    for k in range(1, len(lv) - 1):
                        g.set(w[0], lv[k] + 2, w[1], LATTICE)
        # beam ends under the roof
        for p, d in h['lanewall']:
            out = add(p, d)
            y = lv[-1] - 1
            if (p[0] + p[1]) % 2 == 1 and y > 3 and g.get(out[0], y, out[1]) == ' ' and h['wall'] in walls[:2]:
                g.set(out[0], y, out[1], P(mc(f'dark_oak_button[face=wall,facing={d},powered=false]')))

    feats = []
    bridged = set()
    # room over the lane
    if rng.random() < 0.55:
        arms = [b for b in (N, E, S, W) if mask & b]
        rng.shuffle(arms)
        for b in arms:
            if bridge(g, rng, houses, b, bridged):
                feats.append('bridge')
                break
    # balcony or oriel
    for h in rng.sample(houses, len(houses)):
        if len(h['levels']) > 2 and balcony(g, rng, h, lane, bridged):
            feats.append('balcony')
            if rng.random() < 0.6:
                break
    # cloth over the lane
    for _ in range(rng.choice([2, 3] if market else [0, 1, 1])):
        cloth(g, rng, mask, rng.choice(CLOTH), bridged)

    # set-back top storeys leave roof terraces
    for h in houses:
        if len(h['levels']) > 2 and not (h.get('bridge') or h.get('balcony')) and rng.random() < 0.8:
            if terrace(g, rng, h, lane):
                feats.append('terrace')

    # courtyard decoration
    for h in houses:
        if not h['court']:
            continue
        cs = sorted(h['court'])
        a = cs[0]
        if rng.random() < 0.5:
            g.set(a[0], 1, a[1], CAULDRON)
            b = cs[-1]
            g.set(b[0], 1, b[1], rng.choice(POTS[:2]))
        else:
            g.set(a[0], 1, a[1], FENCE)
            g.set(a[0], 2, a[1], FENCE)
            g.set(a[0], 3, a[1], FENCE)
            for dx, dz in [(0, 0)] + list(DIRS.values()):
                if (a[0] + dx, a[1] + dz) in h['court']:
                    g.set(a[0] + dx, 3 if (dx or dz) else 4, a[1] + dz, LEAVES)

    # wind tower
    if rng.random() < 0.6:
        for h in sorted(houses, key=lambda h: -h['levels'][-1]):
            if wind_tower(g, rng, h):
                feats.append('tower')
                break

    starts = [(x, 1, z) for x, z in lane]
    targets = room_cells(houses)

    def ok():
        seen = flood(g, starts)
        return all(t in seen for t in targets if standable(g, *t))
    if not ok():
        raise Fail('unreachable')

    def place(h, level, c, wallonly=True):
        y = h['levels'][level] + 1
        spots = [q for q in sorted(h['inner'] - h['court'] - h['keep'])
                 if g.get(q[0], y, q[1]) == ' ' and kind(g.get(q[0], y - 1, q[1])) == 2
                 and not (level == len(h['levels']) - 2 and q in h['terrace'])
                 and (not wallonly or any(add(q, d) in h['cells'] - h['inner'] for d in DIRS))]
        rng.shuffle(spots)
        for q in spots:
            code = c(q) if callable(c) else c
            g.set(q[0], y, q[1], code)
            if ok():
                return q
            g.set(q[0], y, q[1], ' ')
        return None

    def facing_in(h, q):
        return next((OPP[d] for d in DIRS if add(q, d) in h['cells'] - h['inner']), 'north')

    # spawners, chests, furniture
    nsp = rng.choice([1, 2, 2])
    for h in rng.sample(houses, len(houses)):
        if nsp and place(h, rng.randrange(min(2, len(h['levels']) - 1)), SPAWN):
            nsp -= 1
    for h in houses:
        h['chests'] = 0
        if rng.random() < 0.65:
            level = rng.randrange(len(h['levels']) - 1)
            h['chests'] = int(bool(place(h, level, lambda q, h=h, l=level: chest(facing_in(h, q), l))))
        items = rng.choice([2, 3, 3, 4])
        done = 0
        for _ in range(12):
            if done >= items:
                break
            level = rng.randrange(len(h['levels']) - 1)
            what = rng.choice(['barrel', 'table', 'bed', 'pot', 'books'])
            if what == 'bed':
                rug = rng.choice(RUGS)
                q = place(h, level, rug)
                if q:
                    y = h['levels'][level] + 1
                    for d in DIRS:
                        r = add(q, d)
                        if r in h['inner'] - h['court'] - h['keep'] and g.get(r[0], y, r[1]) == ' ':
                            g.set(r[0], y, r[1], rug)
                            break
            else:
                q = place(h, level, {'barrel': BARREL, 'table': TABLE, 'books': BOOKS,
                                     'pot': rng.choice(POTS)}[what])
            done += bool(q)
        if done < 2:
            raise Fail('furniture')
    # roofs: low domes, pergolas, things left lying
    for h in houses:
        r = rng.random()
        if r < 0.3 and roof_piece(g, rng, h, 'dome', ok):
            feats.append('dome')
        elif r < 0.6 and roof_piece(g, rng, h, 'pergola', ok):
            feats.append('pergola')
        y = h['levels'][-1] + 1
        spots = [q for q in sorted(h['inner'] - h['court'] - h['terrace']) if g.get(q[0], y, q[1]) == ' '
                 and kind(g.get(q[0], y - 1, q[1])) == 2]
        for q in rng.sample(spots, min(len(spots), rng.choice([0, 1, 2]))):
            g.set(q[0], y, q[1], rng.choice(RUGS + POTS[:2] + [BARREL]))
            if not ok():
                g.set(q[0], y, q[1], ' ')
    # a little wear: a few parapet blocks missing
    for _ in range(rng.choice([1, 2, 3])):
        h = rng.choice(houses)
        x, z = rng.choice(sorted(h['cells'] - h['inner']))
        y = h['levels'][-1]
        y = y + 2 if g.get(x, y + 2, z) != ' ' else y + 1
        if x not in (0, 15) and z not in (0, 15):
            g.set(x, y, z, ' ')
    if not ok():
        raise Fail('unreachable after wear')
    return g, dict(mask=mask, lane=lane, houses=houses, starts=starts, targets=targets, feats=feats)


def room_cells(houses):
    out = []
    for h in houses:
        for k, f in enumerate(h['levels']):
            cells = h['inner'] - h['court']
            if k == len(h['levels']) - 1:
                cells = cells - h.get('covered', set())
            out += [(x, f + 1, z) for x, z in sorted(cells)]
        out += h.get('extra', [])
    return out


def arm_frame(b):
    """(along, across) -> (x, z) for the arm toward side b; along=0 is the chunk edge."""
    return {N: lambda a, c: (c, a), S: lambda a, c: (c, 15 - a),
            W: lambda a, c: (a, c), E: lambda a, c: (15 - a, c)}[b]


def bridge(g, rng, houses, b, bridged):
    at = arm_frame(b)
    for a0 in rng.sample([1, 2], 2):
        rows = range(a0, a0 + 4)
        for side, other in rng.sample([(5, 10), (10, 5)], 2):
            inward = 4 if side == 5 else 11
            for h in houses:
                if len(h['levels']) < 3:
                    continue
                f, top = h['levels'][1], h['levels'][2]
                doors = [a for a in rows[1:3] if at(a, side) in h['cells'] - h['inner']
                         and at(a, inward) in h['inner'] - h['court'] - h['keep']]
                if not doors or any(at(a, other) not in set().union(*[o['cells'] for o in houses]) for a in rows):
                    continue
                far = 9 if side == 5 else 6
                for a in rows:
                    for c in range(6, 10):
                        x, z = at(a, c)
                        for y in range(f - 0, f + 1):
                            g.set(x, y, z, h['planks'])
                        for y in range(f + 1, top):
                            g.set(x, y, z, h['wall'] if a in (rows[0], rows[-1]) or c == far else ' ')
                        g.set(x, top, z, h['roof'])
                        if a in (rows[0], rows[-1]):
                            g.set(x, top + 1, z, h['wall'])
                            if c in (7, 8):
                                g.set(x, f + 2, z, LATTICE)
                            if f >= 5 and c in (6, 9):
                                facing = {6: 'west', 9: 'east'}[c] if b in (N, S) else {6: 'north', 9: 'south'}[c]
                                g.set(x, f - 1, z, stair(mc('mud_brick'), facing, 'top'))
                        else:
                            g.set(x, top + 1, z, ' ')
                a = rng.choice(doors)
                x, z = at(a, side)
                for y in (f + 1, f + 2):
                    g.set(x, y, z, ' ')
                h['keep'].add(at(a, inward))
                h['bridge'] = True
                h['extra'] = h.get('extra', []) + [(at(a2, c)[0], f + 1, at(a2, c)[1]) for a2 in rows[1:3] for c in range(6, 10) if c != far]
                bridged.update((b, a) for a in rows)
                return True
    return False


def balcony(g, rng, h, lane, bridged):
    lv = h['levels']
    f = lv[1]
    opts = []
    for p, d in h['lanewall']:
        q = add(p, d, -1)
        side = 'east' if d in ('north', 'south') else 'south'
        p2 = add(p, side)
        if (p2, d) in h['lanewall'] and q in h['inner'] - h['court'] - h['keep']:
            cells = [add(p, d), add(p2, d)]
            if all(g.get(x, y, z) == ' ' for x, z in cells for y in range(f - 1, f + 4)):
                opts.append((p, p2, q, cells))
    if not opts:
        return False
    p, p2, q, cells = rng.choice(opts)
    h['balcony'] = True
    oriel = rng.random() < 0.5
    for x, z in cells:
        g.set(x, f, z, slab(mc('dark_oak'), 'top'))
        if oriel:
            g.set(x, f + 1, z, h['planks'])
            g.set(x, f + 2, z, LATTICE)
            g.set(x, f + 3, z, slab(mc('jungle')))
        else:
            g.set(x, f + 1, z, FENCE)
    if not oriel:                                    # opening onto the balcony
        g.set(p[0], f + 1, p[1], ' ')
        g.set(p[0], f + 2, p[1], ' ')
        h['keep'].add(q)
        h['extra'] = h.get('extra', [])
    return True


def cloth(g, rng, mask, colour, bridged):
    arms = [b for b in (N, E, S, W) if mask & b]
    b = rng.choice(arms)
    at = arm_frame(b)
    a0 = rng.randrange(0, 5)
    y = rng.choice([4, 4, 5])
    for a in (a0, a0 + 1):
        if (b, a) in bridged:
            continue
        cells = [at(a, c) for c in range(6, 10)]
        if all(g.get(x, k, z) == ' ' for x, z in cells for k in (y, y + 1)):
            for x, z in cells:
                g.set(x, y, z, FENCE)
                g.set(x, y + 1, z, colour)


def terrace(g, rng, h, lane):
    cells, lv = h['cells'], h['levels']
    low, top = lv[-2], lv[-1]
    xs, zs = [x for x, _ in cells], [z for _, z in cells]
    opts = []
    for axis in (0, 1):
        v = xs if axis == 0 else zs
        for cut in range(min(v) + 3, max(v) - 1):
            for sign in (1, -1):
                t = {p for p in cells if (p[axis] - cut) * sign > 0}
                rest = cells - t
                room = {p for p in rest & h['inner'] if not any(add(p, d) in t for d in DIRS)}
                if h['ladder'] in room and len(room) >= 4 and connected(room) and 8 <= len(t) <= len(cells) * .6:
                    opts.append((t, room))
    if not opts:
        return False
    t, room = rng.choice(opts)
    wall = {p for p in cells - t if any(add(p, d) in t for d in DIRS)}
    openings = [p for p in sorted(wall & h['inner'] - h['court'] - {h['ladder']})
                if any(add(p, d) in room for d in DIRS) and any(add(p, d) in t & h['inner'] - h['court'] for d in DIRS)]
    if not openings:
        return False
    for x, z in t:
        for y in range(low + 1, H):
            g.set(x, y, z, ' ')
        if (x, z) not in h['court']:
            g.set(x, low, z, h['roof'])
        for d in DIRS:                                   # shutters and beam ends that lost their wall
            a, b = add((x, z), d)
            if (a, b) in lane:
                for y in range(low + 1, top + 1):
                    g.set(a, y, b, ' ')
    for x, z in t & h['rim']:
        g.set(x, low + 1, z, h['wall'])
    for x, z in wall:
        if (x, z) not in h['court']:
            for y in range(low + 1, top + 1):
                g.set(x, y, z, h['wall'])
            g.set(x, top + 1, z, h['wall'])
    x, z = rng.choice(openings)
    g.set(x, low + 1, z, ' ')
    g.set(x, low + 2, z, ' ')
    h['terrace'] = t | wall
    return True


def roof_piece(g, rng, h, what, ok):
    y = h['levels'][-1] + 1
    free = h['cells'] - h['court'] - h['terrace']
    n = 4 if what == 'dome' else 3
    opts = []
    for x, z in sorted(free):
        c = [(x + a, z + b) for a in range(n) for b in range(n)]
        if all(p in free for p in c) and h['ladder'] not in c and \
                all(g.get(a, k, b) == ' ' or (a, b) not in h['inner'] and k < y + 2 for a, b in c for k in range(y, min(H, y + 4))):
            opts.append(c)
    if not opts or y + 3 >= H:
        return False
    c = rng.choice(opts)
    saved = [(a, k, b, g.get(a, k, b)) for a, b in c for k in range(y, y + 3)]
    x0, z0 = c[0]
    x1, z1 = c[-1]
    if what == 'dome':
        base = rng.choice([mc('mud_brick'), mc('smooth_sandstone'), mc('mud_brick')])
        for x, z in c:
            face = 'south' if z == z0 else 'north' if z == z1 else 'east' if x == x0 else 'west' if x == x1 else None
            g.set(x, y, z, stair(base, face) if face else h['wall'])
            if not face:
                g.set(x, y + 1, z, slab(base))
    else:
        for x, z in c:
            if x != x0 + 1 and z != z0 + 1:
                g.set(x, y, z, DFENCE)
                g.set(x, y + 1, z, DFENCE)
            g.set(x, y + 2, z, slab(mc('jungle')))
    if ok():
        return True
    for a, k, b, old in saved:
        g.set(a, k, b, old)
    return False


def wind_tower(g, rng, h):
    roof = h['levels'][-1]
    free = h['cells'] - h['court'] - h['terrace']
    opts = []
    for x, z in sorted(free):
        c = [(x + a, z + b) for a in range(3) for b in range(3)]
        if all(p in free for p in c) and h['ladder'] not in c and \
                any(add(h['ladder'], d) not in c and add(h['ladder'], d) in h['inner'] - h['court'] for d in DIRS):
            if all(g.get(px, y, pz) == ' ' for px, pz in c for y in range(roof + 3, min(H, roof + 7))):
                opts.append(c)
    if not opts or roof + 7 > H:
        return False
    c = rng.choice(opts)
    x0, z0 = c[0]
    tall = rng.choice([5, 6])
    tall = min(tall, H - roof - 2)
    for x, z in c:
        corner = x != x0 + 1 and z != z0 + 1
        mid = (x, z) == (x0 + 1, z0 + 1)
        for k in range(1, tall):
            y = roof + k
            if mid:
                g.set(x, y, z, ' ')
            elif corner or k < 2 or k == tall - 1:
                g.set(x, y, z, h['wall'])
            else:
                g.set(x, y, z, DFENCE)
        g.set(x, roof + tall, z, slab(mc('mud_brick')))
    h['covered'] = set(c)
    return True


# ---------------------------------------------------------------- khan (2x2) and bathhouse (2x1)
def box(g, x0, x1, y0, y1, z0, z1, c):
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            for z in range(z0, z1 + 1):
                g.set(x, y, z, c)


def khan():
    rng = random.Random('khan')
    g = Grid(32, 32)
    wall, wall2, trim, roof = WALLS[2], WALLS[0], TRIMS[0], ROOFS[1]
    box(g, 0, 31, 0, 0, 0, 31, PAVE)
    for x in range(32):
        for z in range(32):
            d = min(x, z, 31 - x, 31 - z)         # ring depth: 0 wall, 1-4 rooms, 5 front, 6-7 arcade
            if d <= 7:
                g.set(x, 5, z, PLANKS[0] if 1 <= d <= 5 else trim)
                g.set(x, 10, z, roof)
            if d == 0:
                box(g, x, x, 1, 10, z, z, wall)
                g.set(x, 5, z, trim)
                g.set(x, 11, z, wall)
                if (x + z) % 3 == 0:
                    g.set(x, 12, z, slab(mc('smooth_sandstone')))
            elif d == 5:
                box(g, x, x, 1, 4, z, z, wall2)
                box(g, x, x, 6, 9, z, z, wall2)
    # rooms: partitions, doors, windows
    for side in range(4):
        def at(a, d, side=side):
            return [(a, d), (31 - d, a), (31 - a, 31 - d), (d, 31 - a)][side]
        cuts = [5, 10, 21, 26]
        for a in cuts:
            for d in range(1, 5):
                x, z = at(a, d)
                box(g, x, x, 1, 4, z, z, wall2)
                box(g, x, x, 6, 9, z, z, wall2)
        for a in (8, 13, 18, 23):
            x, z = at(a, 5)
            facing = ['north', 'east', 'south', 'west'][side]
            for f in (0, 5):
                if side == 2 and f == 0 and 13 <= a <= 18:
                    continue
                g.set(x, f + 1, z, door('spruce' if f else 'jungle', 'lower', facing, True))
                g.set(x, f + 2, z, door('spruce' if f else 'jungle', 'upper', facing, True))
                g.set(*[at(a + 1, 5)[0], f + 2, at(a + 1, 5)[1]], LATTICE)
        for a in (9, 13, 18, 22):                  # outside windows upstairs
            x, z = at(a, 0)
            g.set(x, 7, z, LATTICE)
        # openings between end rooms so corners are reached
        for a in (cuts[0], cuts[-1]):
            x, z = at(a, 2)
            for f in (0, 5):
                box(g, x, x, f + 1, f + 2, z, z, ' ')
        for a in (10, 21):
            x, z = at(a, 3)
            box(g, x, x, 6, 7, z, z, ' ')
            box(g, x, x, 1, 2, z, z, ' ')
    # arcade: pillars at the court edge with arches, gallery rail above
    for side in range(4):
        def at(a, d, side=side):
            return [(a, d), (31 - d, a), (31 - a, 31 - d), (d, 31 - a)][side]
        along = ['east', 'south', 'west', 'north'][side]
        for a in range(7, 25):
            x, z = at(a, 7)
            gate = side == 2 and 14 <= 31 - a <= 17
            if (a - 7) % 4 == 0 or a == 24:
                box(g, x, x, 1, 4, z, z, wall)
                box(g, x, x, 6, 9, z, z, wall)
                continue
            if (a - 7) % 4 in (1, 3):
                face = OPP[along] if (a - 7) % 4 == 1 else along
                g.set(x, 4, z, stair(mc('smooth_sandstone'), face, 'top'))
                g.set(x, 9, z, stair(mc('smooth_sandstone'), face, 'top'))
            if not gate:
                g.set(x, 6, z, FENCE)
        for a in range(7, 25):
            x, z = at(a, 7)
            g.set(x, 11, z, MWALL[1])
    # gate: south middle
    box(g, 14, 17, 1, 4, 24, 31, ' ')
    box(g, 13, 13, 1, 4, 26, 31, wall2)
    box(g, 18, 18, 1, 4, 26, 31, wall2)
    box(g, 14, 17, 5, 5, 26, 31, PLANKS[0])
    box(g, 13, 18, 6, 12, 31, 31, wall)
    box(g, 14, 17, 7, 9, 31, 31, wall)
    for x in (15, 16):
        g.set(x, 8, 31, LATTICE)
    g.set(14, 4, 31, stair(mc('mud_brick'), 'west', 'top'))
    g.set(17, 4, 31, stair(mc('mud_brick'), 'east', 'top'))
    for x in (13, 18):
        box(g, x, x, 1, 12, 31, 31, trim)
        g.set(x, 13, 31, slab(mc('mud_brick')))
    # stairs court -> gallery (along the arcade-less court edge) and gallery -> roof
    for i in range(5):                              # west: rises north to the gallery
        z = 20 - i
        for x in (8, 9):
            box(g, x, x, 1, i + 1, z, z, wall2)
            g.set(x, i + 1, z, stair(mc('mud_brick'), 'north'))
    box(g, 8, 9, 5, 5, 14, 15, PLANKS[0])
    box(g, 8, 9, 1, 4, 14, 14, wall2)
    for z in (14, 15):
        g.set(7, 6, z, ' ')                         # gap in the gallery rail
    for i in range(5):                              # north gallery: rises east to the roof
        x = 9 + i
        g.set(x, 6 + i, 6, stair(mc('jungle'), 'east'))
        for y in range(7 + i, 12):
            g.set(x, y, 6, ' ')
        g.set(x, 10, 6, ' ') if i < 4 else None
    # court: well and palm
    box(g, 14, 17, 1, 1, 14, 17, P(mc('cut_sandstone')))
    box(g, 15, 16, 1, 1, 15, 16, ' ')
    for (x, z) in ((15, 15), (16, 16)):
        g.set(x, 1, z, CAULDRON)
    for (x, z) in ((20, 11), (11, 21), (20, 21)):
        box(g, x, x, 1, 5, z, z, P(mc('stripped_jungle_log[axis=y]')))
        for a in range(-2, 3):
            for b in range(-2, 3):
                if abs(a) + abs(b) <= 2:
                    g.set(x + a, 6 if abs(a) + abs(b) else 7, z + b, LEAVES)
        g.set(x, 6, z, LEAVES)
    for x, z, f in ((2, 2, 0), (29, 2, 5), (29, 27, 0), (2, 27, 5), (29, 15, 0), (15, 2, 5), (2, 13, 0), (20, 29, 5)):
        g.set(x, f + 1, z, chest('east' if x < 16 else 'west', 1 if f else 0))
    for x, z in ((3, 8), (28, 8), (8, 28), (24, 3)):
        g.set(x, 1, z, SPAWN)
    for _ in range(40):
        side = rng.randrange(4)
        a, d, f = rng.randrange(6, 26), rng.choice([1, 2]), rng.choice([0, 5])
        x, z = [(a, d), (31 - d, a), (31 - a, 31 - d), (d, 31 - a)][side]
        if g.get(x, f + 1, z) == ' ' and not (13 <= x <= 18 and z > 24) and a not in (10, 21):
            g.set(x, f + 1, z, rng.choice([BARREL, BARREL, TABLE, rng.choice(POTS), rng.choice(RUGS)]))
            seen = flood(g, [(x2, 1, 31) for x2 in range(14, 18)])
            if not all(t in seen for t in ((x2, f + 1, z2) for x2 in range(32) for z2 in range(32)
                                           if 1 <= min(x2, z2, 31 - x2, 31 - z2) <= 4) if standable(g, *t)):
                g.set(x, f + 1, z, ' ')
    starts = [(x, 1, 31) for x in range(14, 18)]
    targets = []
    for x in range(32):
        for z in range(32):
            d = min(x, z, 31 - x, 31 - z)
            if 1 <= d <= 4 or d == 6:
                targets += [(x, 1, z), (x, 6, z), (x, 11, z)]
    return g, dict(starts=starts, targets=targets)


def dome(g, x0, x1, z0, z1, y, base):
    """Open the roof under a flat dome of stair rings capped with slabs."""
    k = 0
    while x1 - x0 >= 2 and z1 - z0 >= 2 and k < 3:
        for x in range(x0, x1 + 1):
            for z in range(z0, z1 + 1):
                face = 'south' if z == z0 else 'north' if z == z1 else 'east' if x == x0 else 'west' if x == x1 else None
                if face:
                    g.set(x, y + k, z, stair(base, face))
                else:
                    g.set(x, y + k, z, ' ')
                    if k == 0:
                        g.set(x, y - 1, z, ' ')
        x0, x1, z0, z1, k = x0 + 1, x1 - 1, z0 + 1, z1 - 1, k + 1
    box(g, x0, x1, y + k, y + k, z0, z1, slab(base))
    g.set((x0 + x1) // 2, y + k, (z0 + z1) // 2, PANE if k < 3 else LATTICE)


def bathhouse():
    g = Grid(32, 16)
    wall, trim, roof = WALLS[3], TRIMS[1], ROOFS[2]
    box(g, 0, 31, 0, 0, 0, 15, P(mc('cut_sandstone')))
    box(g, 0, 31, 1, 6, 0, 15, wall)
    box(g, 0, 31, 1, 1, 0, 15, WALLS[1])
    box(g, 0, 31, 6, 6, 0, 15, roof)
    halls = [(2, 10, 2, 13), (13, 22, 2, 9), (25, 29, 2, 13), (13, 22, 12, 13)]
    for x0, x1, z0, z1 in halls:
        box(g, x0, x1, 1, 5, z0, z1, ' ')
    box(g, 11, 12, 1, 3, 7, 8, ' ')            # changing hall -> warm hall
    box(g, 23, 24, 1, 3, 5, 6, ' ')            # warm hall -> hot room
    box(g, 16, 19, 1, 3, 10, 11, ' ')          # warm hall -> furnace corridor
    for x0, x1, z0, z1 in ((2, 10, 2, 13), (13, 22, 2, 9), (25, 29, 4, 11)):
        dome(g, x0 if x1 - x0 < 6 else x0 + 1, x1 if x1 - x0 < 6 else x1 - 1, z0 + 1, z1 - 1 if z1 - z0 < 9 else z1 - 2,
             7, mc('mud_brick') if x0 != 13 else mc('smooth_sandstone'))
    # entrance, south side of the changing hall
    for x in (5, 6, 7):
        box(g, x, x, 1, 3, 14, 15, ' ')
    g.set(5, 3, 15, stair(mc('mud_brick'), 'west', 'top'))
    g.set(7, 3, 15, stair(mc('mud_brick'), 'east', 'top'))
    box(g, 4, 4, 1, 7, 15, 15, trim)
    box(g, 8, 8, 1, 7, 15, 15, trim)
    box(g, 5, 7, 4, 5, 15, 15, trim)
    g.set(6, 5, 15, LATTICE)
    for x in range(32):
        for z in (0, 15):
            g.set(x, 7, z, wall)
        if x % 4 == 2 and x > 10:
            g.set(x, 4, 0, LATTICE)
            g.set(x, 4, 15, LATTICE)
    for z in range(16):
        for x in (0, 31):
            g.set(x, 7, z, wall)
    # fittings
    box(g, 16, 19, 1, 1, 5, 6, slab(mc('smooth_sandstone')))
    for x, z in ((13, 2), (22, 2), (13, 9), (22, 9), (25, 2), (29, 2), (25, 13), (29, 13)):
        g.set(x, 1, z, CAULDRON)
    for x, z in ((2, 3), (2, 5), (2, 9), (2, 11), (10, 3), (10, 11)):
        g.set(x, 1, z, stair(mc('jungle'), 'west' if x == 2 else 'east'))
        g.set(x, 1, z + 1, RUGS[0])
    for x, z in ((13, 12), (14, 12), (22, 13)):
        g.set(x, 1, z, BARREL)
    g.set(2, 1, 2, chest('east', 0))
    g.set(29, 1, 7, chest('west', 1))
    g.set(22, 1, 12, SPAWN)
    g.set(27, 1, 12, SPAWN)
    for y in range(1, 7):                      # ladder to the roof, furnace corridor
        g.set(20, y, 12, ladder('south'))
        g.set(20, y, 11, wall)
    starts = [(6, 1, 15)]
    targets = [(x, 1, z) for x0, x1, z0, z1 in halls for x in range(x0, x1 + 1) for z in range(z0, z1 + 1)]
    targets += [(x, 7, z) for x, z in ((1, 1), (12, 8), (24, 8), (30, 14), (16, 13))]
    return g, dict(starts=starts, targets=targets)


# ---------------------------------------------------------------- build and write
def build_all():
    out = {}
    for m in MASKS:
        for v in VARS:
            err = {}
            for seed in range(4000):
                try:
                    g, meta = tile(m, v, seed)
                    break
                except Fail as e:
                    err[str(e)] = err.get(str(e), 0) + 1
            else:
                raise SystemExit(f'no layout for {m}{v}: {err}')
            out[f'medina_{m}_{v}'] = (g, meta)
    multis = {'medina_khan': (khan(), 2, 2), 'medina_bathhouse': (bathhouse(), 2, 1)}
    return out, multis


def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))


def write_building(name, g, ox, oz):
    refs = []
    for i in range(4):
        rows = [[''.join(g.v[y][z][ox:ox + 16]) for z in range(oz, oz + 16)] for y in range(i * 6, i * 6 + 6)]
        part = f'{name}_{i}'
        if all(r == ' ' * 16 for s in rows for r in s):
            part, rows = 'medina_empty', [[' ' * 16] * 16] * 6
        dump(f'{LC}/parts/{part}.json', {'xsize': 16, 'zsize': 16, 'refpalette': f'{NS}:medina', 'slices': rows})
        refs.append({'floor': i, 'part': f'{NS}:{part}'})
    dump(f'{LC}/buildings/{name}.json', {
        'refpalette': f'{NS}:medina', 'filler': EARTH, 'allowDoors': False, 'allowFillers': False,
        'overrideFloors': True, 'minfloors': 3, 'maxfloors': 3, 'mincellars': 0, 'maxcellars': 0, 'parts': refs})


def write(tiles, multis):
    shutil.rmtree(f'{O}/data', ignore_errors=True)
    for name, (g, _) in tiles.items():
        write_building(name, g, 0, 0)
    for name, ((g, _), dx, dz) in multis.items():
        grid = []
        for x in range(dx):
            col = []
            for z in range(dz):
                write_building(f'{name}_{x}_{z}', g, x * 16, z * 16)
                col.append(f'{NS}:{name}_{x}_{z}')
            grid.append(col)
        dump(f'{LC}/multibuildings/{name}.json', {'dimx': dx, 'dimz': dz, 'buildings': grid})
    dump(f'{LC}/palettes/medina.json', {'palette': list(CH.values())})


# ---------------------------------------------------------------- check
def check(tiles, multis):
    bad = []

    def need(cond, msg):
        if not cond:
            bad.append(msg)

    def load(kind_, name):
        with open(f'{LC}/{kind_}/{name.split(":")[-1]}.json', encoding='utf-8') as f:
            return json.load(f)
    known = set(json.load(open(f'{SC}/agent_culture_blocks/all.json'))['blocks']) | {'minecraft:air'}
    pal = load('palettes', 'medina')['palette']
    chars = {e['char']: e for e in pal}
    need(len(chars) == len(pal), 'duplicate palette char')
    for e in pal:
        need(len(e['char']) == 1 and ord(e['char']) < 0x10000, f'bad char {e}')
        ids = [e['block']] if 'block' in e else [b['block'] for b in e['blocks']]
        if 'blocks' in e:
            need(sum(b['random'] for b in e['blocks']) == 128, f'weights != 128 for {e["char"]}')
        for i in ids:
            need(i.split('[')[0] in known, f'unknown block {i}')
        if ids[0].startswith('minecraft:spawner'):
            need(e.get('mob') == EASY, 'spawner without mob')
        if 'chest' in ids[0]:
            need(e.get('loot') in LOOT, 'chest without loot')
    # palette must agree with the generator, which supplies the walking rules
    need(all(chars.get(c) == e for c, e in CH.items()), 'palette on disk differs from generator')
    if bad:
        return bad

    def read(name):
        b = load('buildings', name)
        need(b['refpalette'] == f'{NS}:medina' and b['filler'] in chars, f'{name}: palette/filler')
        need(b['minfloors'] == b['maxfloors'] == 3 and b['overrideFloors'], f'{name}: floors')
        need([p['floor'] for p in b['parts']] == [0, 1, 2, 3], f'{name}: part list')
        g = Grid(16, 16)
        for i, ref in enumerate(b['parts']):
            p = load('parts', ref['part'])
            need(p['xsize'] == p['zsize'] == 16 and len(p['slices']) == 6, f'{ref["part"]}: size')
            for y, s in enumerate(p['slices']):
                need(len(s) == 16 and all(len(r) == 16 for r in s), f'{ref["part"]}: slice shape')
                for z, r in enumerate(s):
                    for x, c in enumerate(r):
                        need(c in chars, f'{ref["part"]}: undefined char {c!r}')
                        g.set(x, i * 6 + y, z, c if c in chars else ' ')
        return g

    def name_of(c):
        return state_of(c).split('[')[0]

    def doors(name, g):
        for y in range(H):
            for z in range(g.d):
                for x in range(g.w):
                    s = state_of(g.get(x, y, z))
                    if '_door[' in s:
                        if 'half=lower' in s:
                            need(state_of(g.get(x, y + 1, z)) == s.replace('half=lower', 'half=upper'), f'{name}: door top missing {x},{y},{z}')
                            need(kind(g.get(x, y - 1, z)) == 2, f'{name}: door floating {x},{y},{z}')
                        else:
                            need(state_of(g.get(x, y - 1, z)) == s.replace('half=upper', 'half=lower'), f'{name}: door bottom missing {x},{y},{z}')
                    if 'ladder[' in s:
                        d = OPP[s.split('facing=')[1].split(',')[0]]
                        need(kind(g.get(x + DIRS[d][0], y, z + DIRS[d][1])) == 2, f'{name}: ladder unsupported {x},{y},{z}')
                    if '_carpet' in s:
                        need(g.get(x, y - 1, z) != ' ', f'{name}: carpet floating {x},{y},{z}')

    def count(g, block):
        return sum(name_of(c) == block for s in g.v for r in s for c in r)

    def reach(name, g, meta):
        seen = flood(g, meta['starts'])
        miss = [t for t in meta['targets'] if standable(g, *t) and t not in seen]
        need(not miss, f'{name}: {len(miss)} unreachable cells e.g. {miss[:4]}')

    stats = []
    for name, (_, meta) in tiles.items():
        g = read(name)
        mask = meta['mask']
        lane = lane_cells(mask)
        for x, z in lane:
            need(kind(g.get(x, 0, z)) == 2 and all(passable(g, x, y, z) for y in (1, 2, 3)), f'{name}: lane blocked or wrong height at {x},{z}')
        for i in range(16):
            for side, bit, (x, z) in (('N', N, (i, 0)), ('S', S, (i, 15)), ('W', W, (0, i)), ('E', E, (15, i))):
                if mask & bit and 6 <= i <= 9:
                    need(all(passable(g, x, y, z) for y in (1, 2, 3)), f'{name}: {side} not open at {i}')
                else:
                    need(all(not passable(g, x, y, z) for y in (1, 2, 3)), f'{name}: {side} not closed at {i}')
                need(kind(g.get(x, 0, z)) == 2, f'{name}: hole at edge')
        doors(name, g)
        reach(name, g, meta)
        hs = meta['houses']
        need(2 <= len(hs) <= 4, f'{name}: {len(hs)} houses')
        seen = flood(g, meta['starts'])
        for n, h in enumerate(hs):
            for f in h['levels']:
                need(any((x, f + 1, z) in seen for x, z in h['inner']), f'{name}: house {n} level {f} not reached')
            x, z = h['door'][0]
            need('_door[' in state_of(g.get(x, 1, z)), f'{name}: house {n} has no door')
        need(any(h['court'] for h in hs), f'{name}: no courtyard')
        ns, nc = count(g, 'minecraft:spawner'), count(g, 'lootr:lootr_chest')
        need(1 <= ns <= 2, f'{name}: {ns} spawners')
        need(nc <= len(hs) and nc == sum(h['chests'] for h in hs), f'{name}: {nc} chests')
        stats.append((name, ns, nc, len(hs), meta['feats']))

    for name, ((_, meta), dx, dz) in multis.items():
        m = load('multibuildings', name)
        need((m['dimx'], m['dimz']) == (dx, dz) and len(m['buildings']) == dx and all(len(c) == dz for c in m['buildings']), f'{name}: dims')
        g = Grid(dx * 16, dz * 16)
        for x in range(dx):
            for z in range(dz):
                t = read(m['buildings'][x][z])
                for y in range(H):
                    for k in range(16):
                        g.v[y][z * 16 + k][x * 16:x * 16 + 16] = t.v[y][k]
        doors(name, g)
        reach(name, g, meta)
        stats.append((name, count(g, 'minecraft:spawner'), count(g, 'lootr:lootr_chest'), None, []))

    size = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(f'{O}/data') for f in fs)
    need(size < 6_000_000, f'data is {size} bytes')
    nfiles = {d: len(os.listdir(f'{LC}/{d}')) for d in ('parts', 'buildings', 'palettes', 'multibuildings')}
    t = [s for s in stats if s[3] is not None]
    print('files', nfiles, 'bytes', size, 'palette entries', len(pal))
    print('tiles', len(t), 'spawners', sorted({s[1] for s in t}), 'chests', sorted({s[2] for s in t}),
          'houses', sorted({s[3] for s in t}), 'bridges', sum('bridge' in s[4] for s in t),
          'balconies', sum('balcony' in s[4] for s in t), 'terraces', sum(s[4].count('terrace') for s in t),
          'domes', sum(s[4].count('dome') for s in t), 'pergolas', sum(s[4].count('pergola') for s in t), 'wind towers', sum('tower' in s[4] for s in t))
    for s in stats:
        if s[3] is None:
            print(f'{s[0]}: spawners {s[1]}, chests {s[2]}')
    if '-v' in sys.argv:
        for s in t:
            print(f'{s[0]}: spawners {s[1]} chests {s[2]} houses {s[3]} {s[4]}')
    return bad


# ---------------------------------------------------------------- preview
COL = {'packed_mud': '8e6a50', 'mud_bricks': '89674f', 'smooth_sandstone': 'dfd3a5', 'sandstone': 'd8cb9b',
       'cut_sandstone': 'd9cc9c', 'white_terracotta': 'd1b1a1', 'terracotta': '985e43', 'orange_terracotta': 'a25325',
       'brown_terracotta': '4d3323', 'coarse_dirt': '77553b', 'jungle': 'a07350', 'acacia': 'a85a32', 'dark_oak': '42301a',
       'spruce': '735531', 'leaves': '4a7a2a', 'cauldron': '49494b', 'barrel': '86643a', 'crafting': '8a5a32',
       'bookshelf': '9a7a4a', 'spawner': '223344', 'chest': 'b88a20', 'potted': '3f6b30', 'flower_pot': '7a4030',
       'red_carpet': 'a12722', 'orange_carpet': 'e07615', 'white_carpet': 'e8e8e8', 'yellow_carpet': 'f0bc28',
       'blue_carpet': '35399d', 'green_carpet': '546d1b', 'brown_carpet': '724728', 'cyan_carpet': '158991'}


def colour(c):
    n = state_of(c).split('[')[0]
    s = n.split(':')[1]
    hexa = None
    if s in COL:
        hexa = COL[s]
    elif not n.startswith('minecraft:'):
        global JARCOL
        hexa = JARCOL.get(n, '#888888')[1:] if JARCOL.get(n) else '888888'
    else:
        for k in sorted(COL, key=len, reverse=True):
            if k in s:
                hexa = COL[k]
                break
        if s.startswith(('mud_brick', 'sandstone')):
            hexa = COL['mud_bricks' if s.startswith('mud') else 'sandstone']
    hexa = hexa or '888888'
    return tuple(int(hexa[i:i + 2], 16) for i in (0, 2, 4))


def shape(c):
    """Box inside the cell (x0,x1,y0,y1,z0,z1) for drawing."""
    s = state_of(c)
    n = s.split('[')[0]
    if n.endswith('_carpet'): return (0, 1, 0, .15, 0, 1)
    if n.endswith('_slab'): return (0, 1, .5, 1, 0, 1) if 'type=top' in s else (0, 1, 0, .5, 0, 1)
    if n.endswith(('_fence', '_wall')): return (.25, .75, 0, 1, .25, .75)
    if n.endswith(('_button', 'ladder', '_trapdoor')): return (.35, .65, .3, .7, .35, .65)
    if n.endswith('awning'): return (0, 1, .4, .6, 0, 1)
    if 'pot' in n: return (.3, .7, 0, .6, .3, .7)
    if n.endswith('_stairs'): return (0, 1, 0, .7, 0, 1)
    return (0, 1, 0, 1, 0, 1)


def shade(col, k):
    return tuple(min(255, int(v * k)) for v in col)


def iso(g, unit=7, y_from=0):
    from PIL import Image, ImageDraw
    a, b, h = unit, unit * .55, unit * 1.05
    W_, D_ = g.w, g.d
    im = Image.new('RGB', (int((W_ + D_) * a) + 20, int((W_ + D_) * b + H * h) + 20), (176, 204, 228))
    dr = ImageDraw.Draw(im)

    def pt(x, y, z):                                # view from the south-east
        return (10 + (x - z + D_) * a, 10 + H * h + (x + z) * b - y * h)

    def full(x, y, z):
        c = g.get(x, y, z)
        return c != ' ' and shape(c) == (0, 1, 0, 1, 0, 1) and g.inside(x, z)
    rng = random.Random(1)
    for y in range(y_from, H):
        for s in range(W_ + D_ - 1):
            for x in range(max(0, s - D_ + 1), min(W_, s + 1)):
                z = s - x
                c = g.get(x, y, z)
                if c == ' ':
                    continue
                if full(x, y + 1, z) and full(x + 1, y, z) and full(x, y, z + 1):
                    continue
                x0, x1, y0, y1, z0, z1 = shape(c)
                col = shade(colour(c), rng.uniform(.95, 1.05))
                X0, X1, Y0, Y1, Z0, Z1 = x + x0, x + x1, y + y0, y + y1, z + z0, z + z1
                # soft shadow: darken what has something above it
                sh = .72 if any(g.get(x, k, z) != ' ' for k in range(y + 1, H)) else 1.0
                if not full(x, y + 1, z):
                    dr.polygon([pt(X0, Y1, Z0), pt(X1, Y1, Z0), pt(X1, Y1, Z1), pt(X0, Y1, Z1)], fill=shade(col, 1.12 * sh))
                if not full(x, y, z + 1):
                    dr.polygon([pt(X0, Y1, Z1), pt(X1, Y1, Z1), pt(X1, Y0, Z1), pt(X0, Y0, Z1)], fill=shade(col, .82))
                if not full(x + 1, y, z):
                    dr.polygon([pt(X1, Y1, Z0), pt(X1, Y1, Z1), pt(X1, Y0, Z1), pt(X1, Y0, Z0)], fill=shade(col, .62))
    return im


def topview(g, unit=6):
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (g.w * unit, g.d * unit))
    dr = ImageDraw.Draw(im)
    for x in range(g.w):
        for z in range(g.d):
            for y in range(H - 1, -1, -1):
                c = g.get(x, y, z)
                if c != ' ':
                    break
            k = .6 + .045 * y
            dr.rectangle([x * unit, z * unit, x * unit + unit - 1, z * unit + unit - 1], fill=shade(colour(c), k))
    return im


def side(g, unit=10):
    """Elevation from the south with the south 5 rows cut away."""
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (g.w * unit, H * unit), (176, 204, 228))
    dr = ImageDraw.Draw(im)
    for x in range(g.w):
        for y in range(H):
            for z in range(g.d - 1, -1, -1):
                c = g.get(x, y, z)
                if c != ' ':
                    x0, x1, y0, y1, _, _ = shape(c)
                    k = max(.35, 1 - (g.d - 1 - z) * .045)
                    dr.rectangle([(x + x0) * unit, (H - y - y1) * unit, (x + x1) * unit - 1, (H - y - y0) * unit - 1], fill=shade(colour(c), k))
                    if shape(c) == (0, 1, 0, 1, 0, 1):
                        break
    return im


def quarter(tiles, n=6, seed=5):
    rng = random.Random(seed)
    masks = [[0] * n for _ in range(n)]
    seen = {(0, 0)}
    stack = [(0, 0)]
    link = {N: (0, -1, S), E: (1, 0, W), S: (0, 1, N), W: (-1, 0, E)}

    def join(x, z, b):
        dx, dz, o = link[b]
        masks[x][z] |= b
        masks[x + dx][z + dz] |= o
    while stack:
        x, z = stack[-1]
        opts = [(b, x + d[0], z + d[1]) for b, d in link.items()
                if 0 <= x + d[0] < n and 0 <= z + d[1] < n and (x + d[0], z + d[1]) not in seen]
        if not opts:
            stack.pop()
            continue
        b, a, c = rng.choice(opts)
        join(x, z, b)
        seen.add((a, c))
        stack.append((a, c))
    for _ in range(7):
        x, z = rng.randrange(n - 1), rng.randrange(n - 1)
        join(x, z, rng.choice([E, S]))
    g = Grid(16 * n, 16 * n)
    for x in range(n):
        for z in range(n):
            t = tiles[f'medina_{masks[x][z]}_{rng.choice(VARS)}'][0]
            for y in range(H):
                for k in range(16):
                    g.v[y][z * 16 + k][x * 16:x * 16 + 16] = t.v[y][k]
    return g


def preview(tiles, multis):
    try:
        from PIL import Image, ImageDraw
    except ImportError:
        print('Pillow not installed: no preview')
        return
    global JARCOL
    JARCOL = json.load(open(f'{SC}/agent_culture_blocks/all.json'))['col']
    q = quarter(tiles)
    big = iso(q, 8)
    top = topview(q, 7)
    s1, s2 = side(tiles['medina_5_a'][0]), side(tiles['medina_15_c'][0])
    i1, i2 = iso(tiles['medina_7_c'][0], 11), iso(tiles['medina_1_b'][0], 11)
    k, b = iso(multis['medina_khan'][0][0], 9), iso(multis['medina_bathhouse'][0][0], 9)
    W_ = max(big.width, top.width + s1.width + s2.width + 30)
    y2 = big.height + 10
    y3 = y2 + max(top.height, i1.height) + 10
    out = Image.new('RGB', (W_, y3 + max(k.height, b.height)), (255, 255, 255))
    out.paste(big, ((W_ - big.width) // 2, 0))
    out.paste(top, (0, y2))
    out.paste(s1, (top.width + 15, y2))
    out.paste(s2, (top.width + s1.width + 30, y2))
    out.paste(i1, (top.width + 15, y2 + s1.height + 10))
    out.paste(i2, (top.width + i1.width + 30, y2 + s1.height + 10))
    y3 = max(y3, y2 + s1.height + i1.height + 20)
    full = Image.new('RGB', (W_, y3 + max(k.height, b.height)), (255, 255, 255))
    full.paste(out.crop((0, 0, W_, min(out.height, y3))), (0, 0))
    full.paste(k, (0, y3))
    full.paste(b, (k.width + 10, y3))
    full.save(f'{O}/preview.png')


JARCOL = {}

if __name__ == '__main__':
    tiles, multis = build_all()
    if '--check' in sys.argv:
        problems = check(tiles, multis)
        for p in problems[:40]:
            print('FAIL', p)
        print('CHECK', 'FAILED (%d)' % len(problems) if problems else 'OK')
        sys.exit(1 if problems else 0)
    write(tiles, multis)
    preview(tiles, multis)
    print('wrote', f'{O}/data', 'and', f'{O}/preview.png')
