#!/usr/bin/env python3
"""Lost Cities 7.4.11 farmland data, namespace injury_fusion.

  python3 -I farms.py            write data/ and fronts.json
  python3 -I farms.py --check    write, then verify the written files (exit 1 on failure)
  python3 -I farms.py --preview  write, then draw preview/*.png (needs Pillow)
"""
import collections, glob, io, json, os, random, re, shutil, sys, zipfile

O = os.path.dirname(os.path.abspath(__file__))
S = os.path.dirname(O)
PACK = S + '/agent_biomes/dct/data/deceasedcraft/lostcities'
MODS = S + '/srv/pack/mods'
CLIENT = S + '/agent_rural/client/client.jar'
NS = 'injury_fusion'
OUT = O + '/data/' + NS + '/lostcities'
MC = 'minecraft:'
AIR = MC + 'air'
SIDES = {'N': 1, 'E': 2, 'S': 4, 'W': 8}
DIRS = {'north': (0, -1), 'east': (1, 0), 'south': (0, 1), 'west': (-1, 0)}
CW = {'north': 'east', 'east': 'south', 'south': 'west', 'west': 'north'}


# ---------------------------------------------------------------- block states
def parse(s):
    m = re.match(r'^([^\[]+)(?:\[(.*)\])?$', s)
    return m[1], dict(p.split('=') for p in m[2].split(',')) if m[2] else {}


DEFAULTS = {'waterlogged': 'false', 'powered': 'false', 'occupied': 'false', 'extend': 'false'}


def state(i, p):
    # Unknown property names crash LC's parser, so defaults are never written.
    p = {k: v for k, v in p.items() if DEFAULTS.get(k) != v and not (k == 'type' and v == 'single')}
    return i + ('[' + ','.join(f'{k}={v}' for k, v in p.items()) + ']' if p else '')


def bid(s):
    return s.split('[')[0]


def st(name, **p):
    return state(name if ':' in name else MC + name, {k: str(v).lower() for k, v in p.items()})


def leaves(name):
    return st(name, persistent=True, distance=7, waterlogged=False)


def stairs(name, facing, half='bottom', shape='straight'):
    return st(name, facing=facing, half=half, shape=shape, waterlogged=False)


def slab(name, t='bottom'):
    return st(name, type=t, waterlogged=False)


GRASS, DIRT, COARSE, PODZOL = st('grass_block', snowy=False), st('dirt'), st('coarse_dirt'), st('podzol', snowy=False)
PATH, FARM, WATER = st('dirt_path'), st('farmland', moisture=7), st('water', level=0)
TUFT, FERN, DEADBUSH = st('grass'), st('fern'), st('dead_bush')
BARLEY = 'biomesoplenty:barley'
LAVENDER = 'biomesoplenty:lavender'


def kind(s):
    """Shape class, used for connections, walking and drawing."""
    i = bid(s)
    n = i.split(':')[1]
    if i == AIR:
        return 'air'
    if n == 'water':
        return 'water'
    if n.endswith('_door'):
        return 'door'
    if n.endswith('_fence_gate'):
        return 'gate'
    if n.endswith('_trapdoor'):
        return 'trapdoor'
    if n.endswith('fence'):
        return 'fence'
    if n.endswith('_wall') and n != 'paper_wall':
        return 'wall'
    if n.endswith('_pane') or n in ('iron_bars', 'paper_wall', 'glass_pane') or re.search(r'glass_pane_\d$', n):
        return 'pane'
    if n.endswith('_hedge'):
        return 'hedge'
    if n.endswith('_stairs'):
        return 'stairs'
    if n.endswith('_slab'):
        return 'slab'
    if n.endswith('_carpet') or n == 'lily_pad':
        return 'carpet'
    if n in ('lantern', 'ladder'):
        return n
    if n.endswith(('_chair', '_table', '_bed', '_bench')) or n in ('lootr_chest', 'water_cauldron', 'cauldron', 'composter', 'grindstone'):
        return 'furniture'
    if n in ('grass', 'fern', 'tall_grass', 'large_fern', 'dead_bush', 'wheat', 'carrots', 'potatoes', 'beetroots', 'cabbages',
             'onions', 'oat_crop', 'rice', 'rice_panicles', 'barley', 'lavender', 'red_grape_bush', 'white_grape_bush', 'dandelion',
             'poppy', 'cornflower', 'oxeye_daisy', 'allium', 'sunflower', 'bamboo'):
        return 'plant'
    if n in ('farmland', 'dirt_path'):
        return 'low'
    return 'full'


def rot_state(s):
    i, p = parse(s)
    q = {}
    for k, v in p.items():
        if k in CW:
            q[CW[k]] = v
        elif k == 'facing':
            q[k] = CW.get(v, v)
        elif k == 'axis':
            q[k] = {'x': 'z', 'z': 'x'}.get(v, v)
        else:
            q[k] = v
    order = [k for k in p]
    return state(i, {k: q[k] for k in order})


# ---------------------------------------------------------------- canvas
class Canvas:
    def __init__(self, ground=GRASS):
        self.b = {}
        self.rooms = []  # (x1, z1, x2, z2, y): every standable cell must be reachable from the front
        self.open = set()  # chunk sides where fences/dikes run on into the neighbour
        for x in range(16):
            for z in range(16):
                self.b[x, 0, z] = ground

    def set(self, x, y, z, s):
        if 0 <= x < 16 and 0 <= z < 16 and y >= 0:
            if s is None or s == AIR:
                self.b.pop((x, y, z), None)
            else:
                self.b[x, y, z] = s

    def get(self, x, y, z):
        return self.b.get((x, y, z), AIR)

    def fill(self, x1, y1, z1, x2, y2, z2, s):
        for x in range(x1, x2 + 1):
            for y in range(y1, y2 + 1):
                for z in range(z1, z2 + 1):
                    self.set(x, y, z, s)

    def ring(self, x1, z1, x2, z2, y1, y2, s):
        for y in range(y1, y2 + 1):
            for x in range(x1, x2 + 1):
                self.set(x, y, z1, s)
                self.set(x, y, z2, s)
            for z in range(z1, z2 + 1):
                self.set(x1, y, z, s)
                self.set(x2, y, z, s)

    def rotated(self):
        c = Canvas()
        c.b = {(15 - z, y, x): rot_state(s) for (x, y, z), s in self.b.items()}
        c.rooms = [(15 - z2, x1, 15 - z1, x2, y) for x1, z1, x2, z2, y in self.rooms]
        c.open = {{'N': 'E', 'E': 'S', 'S': 'W', 'W': 'N'}[s] for s in self.open}
        return c

    def connect(self):
        """Worldgen places states as written, so fences, walls, panes and hedges need their sides here."""
        for (x, y, z), s in list(self.b.items()):
            k = kind(s)
            if k not in ('fence', 'wall', 'pane', 'hedge'):
                continue
            i, p = parse(s)
            on = {}
            for d, (dx, dz) in DIRS.items():
                nx, nz = x + dx, z + dz
                if not (0 <= nx < 16 and 0 <= nz < 16):
                    edge_side = ('W' if nx < 0 else 'E') if dx else ('N' if nz < 0 else 'S')
                    # a run along a chunk edge continues into the neighbour
                    on[d] = edge_side in self.open and ((dx and z in (0, 15)) or (dz and x in (0, 15)))
                else:
                    o = self.get(nx, y, nz)
                    ko = kind(o)
                    on[d] = ko == k or ko == 'full' and 'leaves' not in o or (k == 'wall' and ko in ('pane', 'gate')) \
                        or (k == 'pane' and ko == 'wall') or (k == 'fence' and ko == 'gate')
            if k == 'wall':
                straight = (on['north'] and on['south'] and not on['east'] and not on['west']) or \
                           (on['east'] and on['west'] and not on['north'] and not on['south'])
                above = self.get(x, y + 1, z) != AIR
                p = dict(up=str(not straight or above).lower(), **{d: 'low' if on[d] else 'none' for d in DIRS}, waterlogged='false')
            else:
                p = {d: str(on[d]).lower() for d in DIRS}
                if i.startswith('quark:') and k == 'hedge':
                    p['extend'] = 'false'
                if i != 'quark:paper_wall':
                    p['waterlogged'] = 'false'
            self.b[x, y, z] = state(i, p)


# ---------------------------------------------------------------- fields
def rng(*key):
    return random.Random('|'.join(map(str, key)))


def aged(r, crop, top):
    return st(crop, age=top if r.random() < 0.8 else top - 1)


def double(c, x, z, name, y=1):
    c.set(x, y, z, st(name, half='lower'))
    c.set(x, y + 1, z, st(name, half='upper'))


def tree(c, x, z, log, leaf, h, shape='round'):
    for y in range(1, h + 1):
        c.set(x, y, z, st(log, axis='y'))
    if shape == 'palm':
        c.set(x, h + 1, z, leaves(leaf))
        for dx, dz in DIRS.values():
            c.set(x + dx, h + 1, z + dz, leaves(leaf))
            c.set(x + 2 * dx, h + 1, z + 2 * dz, leaves(leaf))
            c.set(x + 2 * dx, h, z + 2 * dz, leaves(leaf))
        return
    layers = {'round': ((h - 1, 2), (h, 2), (h + 1, 1)), 'slim': ((h - 1, 1), (h, 1), (h + 1, 1)),
              'flat': ((h, 2), (h + 1, 1))}[shape]
    for y, rad in layers:
        for dx in range(-rad, rad + 1):
            for dz in range(-rad, rad + 1):
                if abs(dx) + abs(dz) < 2 * rad and c.get(x + dx, y, z + dz) == AIR:
                    c.set(x + dx, y, z + dz, leaves(leaf))
    c.set(x, h + 2 if shape == 'slim' else h + 1, z, leaves(leaf))


def tufts(c, r, chance, choices=(TUFT, TUFT, FERN)):
    for x in range(16):
        for z in range(16):
            if c.get(x, 0, z) == GRASS and c.get(x, 1, z) == AIR and r.random() < chance:
                c.set(x, 1, z, r.choice(choices))


def patches(c, r, n_grass=2, n_bare=1):
    """Abandonment: overgrown and bare spots, never on edge columns/rows and never removing water."""
    for n, over in ((n_grass, True), (n_bare, False)):
        for _ in range(n):
            px, pz, rad = r.randint(3, 12), r.randint(3, 12), r.choice((1.3, 1.8, 2.3))
            for x in range(1, 15):
                for z in range(1, 15):
                    if (x - px) ** 2 + (z - pz) ** 2 > rad * rad or c.get(x, 0, z) in (WATER, PATH):
                        continue
                    c.set(x, 1, z, None)
                    c.set(x, 2, z, None)
                    c.set(x, 0, z, GRASS if over else r.choice((COARSE, COARSE, st('rooted_dirt'))))
                    if over:
                        k = r.random()
                        if k < 0.25:
                            double(c, x, z, 'tall_grass')
                        elif k < 0.8:
                            c.set(x, 1, z, TUFT)


def rows_farm(c, r, crop, top, water_row=True, furrow=None):
    """East-west rows with period 8: path at z%8==0, water at 4, crop elsewhere."""
    for z in range(16):
        for x in range(16):
            m = z % 8
            if water_row and m == 4:
                c.set(x, 0, z, WATER)
            elif m == 0:
                c.set(x, 0, z, furrow or PATH)
            else:
                c.set(x, 0, z, FARM)
                c.set(x, 1, z, aged(r, crop(x, z) if callable(crop) else crop, top))


def f_wheat(c, r):
    rows_farm(c, r, 'wheat', 7, water_row=False, furrow=COARSE)
    patches(c, r, 3, 1)


def f_corn_stubble(c, r):
    for x in range(16):
        for z in range(16):
            c.set(x, 0, z, COARSE if z % 2 == 0 else st('rooted_dirt'))
            if z % 4 == 1 and r.random() < 0.55:
                c.set(x, 1, z, DEADBUSH)
            elif z % 4 == 3:
                if r.random() < 0.6:
                    double(c, x, z, 'large_fern' if r.random() < 0.3 else 'tall_grass')
                elif r.random() < 0.5:
                    c.set(x, 1, z, DEADBUSH)
    for x, z in r.sample(((4, 6), (11, 10), (7, 2), (3, 12)), r.randint(0, 1)):
        c.fill(x, 1, z, x + 1, 1, z, st('hay_block', axis='x'))
    patches(c, r, 2, 0)


def f_am_pasture(c, r):
    patches(c, r, 0, 3)
    tufts(c, r, 0.28)
    if r.random() < 0.35:
        for x in range(5, 10):
            for z in range(4, 7):
                c.set(x, 0, z, COARSE)
                c.set(x, 1, z, st('water_cauldron', level=3) if z == 5 and 6 <= x <= 8 else None)
    if r.random() < 0.4:
        c.fill(11, 1, 10, 12, 1, 11, st('hay_block', axis='x'))
        c.set(11, 2, 10, st('hay_block', axis='z'))


def f_fallow(c, r):
    for x in range(16):
        for z in range(16):
            c.set(x, 0, z, COARSE if z % 4 < 2 else (GRASS if r.random() < 0.7 else DIRT))
            k = r.random()
            if c.get(x, 0, z) == GRASS and k < 0.6:
                c.set(x, 1, z, r.choice((TUFT, TUFT, FERN, st('dandelion'), st('oxeye_daisy'))))
            elif k < 0.12:
                c.set(x, 1, z, DEADBUSH)
    patches(c, r, 2, 2)


def f_am_orchard(c, r):
    for x in range(16):
        c.set(x, 0, 7, COARSE)
        c.set(x, 0, 8, COARSE)
    for tx in (3, 11):
        for tz in (3, 11):
            tree(c, tx, tz, 'oak_log', 'flowering_azalea_leaves' if r.random() < 0.2 else 'oak_leaves', 3)
    tufts(c, r, 0.35)


def f_me_orchard(c, r):
    for x in range(16):
        for z in range(16):
            c.set(x, 0, z, COARSE if r.random() < 0.5 else GRASS)
        for z in (7, 15):
            c.set(x, 0, z, WATER)
        for z in (6, 8, 14, 0):
            c.set(x, 0, z, st('mud_bricks'))
    for tx, tz in ((3, 3), (11, 11)):
        tree(c, tx, tz, 'jungle_log', 'jungle_leaves', 5, 'palm')
    for tx, tz in ((11, 3), (3, 11)):
        tree(c, tx, tz, 'acacia_log', 'acacia_leaves', 3, 'flat')
    tufts(c, r, 0.2, (TUFT, DEADBUSH))


def f_me_vegetables(c, r):
    rows_farm(c, r, lambda x, z: 'farmersdelight:onions' if z % 8 < 4 else 'farmersdelight:cabbages', 7, furrow=st('packed_mud'))
    patches(c, r, 1, 3)


def f_barley(c, r):
    for x in range(16):
        for z in range(16):
            c.set(x, 0, z, st('rooted_dirt') if z % 4 == 0 else COARSE)
            if z % 4 and r.random() < 0.88:
                double(c, x, z, BARLEY)
    patches(c, r, 1, 3)


def f_stony(c, r):
    for x in range(16):
        for z in range(16):
            k = r.random()
            c.set(x, 0, z, COARSE if k < 0.45 else GRASS if k < 0.75 else st('rooted_dirt') if k < 0.9 else st('cobblestone'))
            if c.get(x, 0, z) == GRASS and r.random() < 0.3:
                c.set(x, 1, z, TUFT)
            elif c.get(x, 0, z) == COARSE and r.random() < 0.09:
                c.set(x, 1, z, DEADBUSH)
    for x, z in ((3, 4), (10, 3), (12, 12), (5, 11)):
        c.set(x, 1, z, st('cobblestone'))
        c.set(x + 1, 1, z, slab('cobblestone_slab'))
    if r.random() < 0.3:
        c.set(8, 0, 8, COARSE)
        c.set(8, 1, 8, st('water_cauldron', level=2))


def f_meadow(c, r):
    for x in range(16):
        for z in range(16):
            k = r.random()
            if k < 0.55:
                c.set(x, 1, z, TUFT)
            elif k < 0.63:
                c.set(x, 1, z, r.choice((st('dandelion'), st('oxeye_daisy'), st('cornflower'))))
    for x, z, ax in r.sample(((3, 3, 'x'), (10, 5, 'z'), (5, 11, 'z'), (12, 12, 'x'), (7, 8, 'x')), r.randint(1, 3)):
        for d in (0, 1):
            c.set(x + d * (ax == 'x'), 1, z + d * (ax == 'z'), st('hay_block', axis=ax))


def f_potatoes(c, r):
    for x in range(16):
        for z in range(16):
            if z % 2 == 0:
                c.set(x, 0, z, FARM)
                c.set(x, 1, z, aged(r, 'potatoes', 7))
            else:
                c.set(x, 0, z, COARSE)
    patches(c, r, 2, 2)


def f_nordic_pasture(c, r):
    for _ in range(14):
        x, z = r.randint(2, 13), r.randint(2, 13)
        c.set(x, 0, z, st('mossy_cobblestone'))
    for x, z in ((4, 9), (11, 4)):
        c.fill(x, 1, z, x + 1, 1, z + 1, st('mossy_cobblestone'))
        c.set(x, 2, z, slab('mossy_cobblestone_slab'))
    patches(c, r, 0, 2)
    tufts(c, r, 0.4)


def f_birch(c, r):
    for z in (3, 11):
        for x in (2, 6, 10, 14):
            tree(c, x, z, 'birch_log', 'birch_leaves', 5 + (x // 4) % 2, 'slim')
    tufts(c, r, 0.45, (TUFT, TUFT, FERN, st('oxeye_daisy')))


def f_rice(c, r):
    for x in range(16):
        for z in range(16):
            c.set(x, 0, z, DIRT)
            if z % 2 and r.random() < 0.93:
                c.set(x, 1, z, st('farmersdelight:rice', age=3, supporting=True))
                c.set(x, 2, z, st('farmersdelight:rice_panicles', age=3))
            else:
                c.set(x, 1, z, WATER)
                if r.random() < 0.06:
                    c.set(x, 2, z, st('lily_pad'))
    for _ in range(3):  # silted-up clumps gone to grass
        px, pz = r.randint(3, 11), r.randint(3, 11)
        for x in range(px, px + 2):
            for z in range(pz, pz + 2):
                c.set(x, 1, z, GRASS)
                c.set(x, 2, z, TUFT if r.random() < 0.7 else None)


def f_tea(c, r):
    for x in range(16):
        for z in range(16):
            c.set(x, 0, z, PODZOL if z % 4 in (1, 2) else COARSE)
            if z % 4 in (1, 2):
                c.set(x, 1, z, leaves('azalea_leaves'))
    patches(c, r, 2, 1)


def f_ea_vegetables(c, r):
    rows_farm(c, r, lambda x, z: 'farmersdelight:cabbages' if z % 8 in (1, 2, 3) else 'carrots', 7)
    for z in (1, 2, 3):  # bamboo cane frame
        c.set(5, 0, z, COARSE)
        c.set(5, 1, z, st('bamboo_fence'))
    patches(c, r, 2, 1)


def f_bamboo(c, r):
    for x in range(16):
        for z in range(16):
            c.set(x, 0, z, PODZOL if r.random() < 0.7 else COARSE)
            if z % 8 in (0, 7):
                continue
            k = r.random()
            if k < 0.3:
                h = r.randint(3, 7)
                for y in range(1, h + 1):
                    c.set(x, y, z, st('bamboo', age=0, stage=1,
                                      leaves='large' if y == h else 'small' if y == h - 1 else 'none'))
            elif k < 0.38:
                c.set(x, 1, z, FERN)


def f_vineyard(c, r):
    for x in range(16):
        for z in range(16):
            c.set(x, 0, z, COARSE if z % 4 != 3 else GRASS)
            if z % 4 == 1:
                if x in (4, 11):
                    c.set(x, 1, z, st('oak_fence'))
                    c.set(x, 2, z, st('oak_fence'))
                else:
                    c.set(x, 1, z, st('vinery:%s_grape_bush' % ('red' if z % 8 == 1 else 'white'), age=3))
            elif z % 4 == 3 and r.random() < 0.3:
                c.set(x, 1, z, TUFT)
    patches(c, r, 2, 1)


def f_olive(c, r):
    for x in range(16):
        for z in range(16):
            c.set(x, 0, z, COARSE if r.random() < 0.65 else GRASS)
    for tx, tz in ((3, 3), (11, 4), (4, 11), (12, 12)):
        tree(c, tx, tz, 'oak_log', 'azalea_leaves', 2, 'flat')
    tufts(c, r, 0.25, (TUFT, DEADBUSH))


def f_med_wheat(c, r):
    for x in range(16):
        for z in range(16):
            c.set(x, 0, z, COARSE if z % 8 == 0 else FARM)
            if z % 8:
                c.set(x, 1, z, aged(r, 'wheat', 7))
    patches(c, r, 1, 3)
    for x, z in ((5, 5), (10, 11)):
        c.set(x, 0, z, COARSE)
        c.set(x, 1, z, st('hay_block', axis='y'))


def f_lavender(c, r):
    for x in range(16):
        for z in range(16):
            c.set(x, 0, z, COARSE if z % 4 in (1, 2) else st('rooted_dirt'))
            if z % 4 in (1, 2) and r.random() < 0.95:
                c.set(x, 1, z, st(LAVENDER))
    patches(c, r, 1, 2)


def hedge(n):
    return st('quark:%s_hedge' % n)


# region: (crop: (base, boundary))  boundary = blocks stacked from y=1, ground below them
def B(ground, *stack):
    return ground, stack


FIELDS = {
    'american': {
        'wheat': (f_wheat, B(GRASS, st('oak_fence'))),
        'corn_stubble': (f_corn_stubble, B(GRASS, st('spruce_fence'))),
        'pasture': (f_am_pasture, B(GRASS, st('oak_fence'))),
        'fallow': (f_fallow, B(GRASS, hedge('oak'))),
        'orchard': (f_am_orchard, B(GRASS, st('cfm:white_picket_fence'))),
    },
    'middle_east': {
        'orchard': (f_me_orchard, B(COARSE, st('mud_bricks'), st('mud_brick_wall'))),
        'vegetables': (f_me_vegetables, B(COARSE, st('mud_brick_wall'))),
        'barley': (f_barley, B(COARSE, st('sandstone_wall'))),
        'pasture': (f_stony, B(COARSE, st('cobblestone_wall'))),
    },
    'nordic': {
        'meadow': (f_meadow, B(GRASS, st('spruce_fence'))),
        'potatoes': (f_potatoes, B(COARSE, st('cobblestone_wall'))),
        'pasture': (f_nordic_pasture, B(GRASS, st('mossy_cobblestone_wall'))),
        'birch': (f_birch, B(GRASS, st('spruce_fence'))),
    },
    'east_asia': {
        'rice': (f_rice, B(DIRT, GRASS)),  # dike; the crossing is the bare, lower-looking coarse dirt
        'tea': (f_tea, B(COARSE, st('bamboo_fence'))),
        'vegetables': (f_ea_vegetables, B(COARSE, hedge('jungle'))),
        'bamboo': (f_bamboo, B(COARSE, st('bamboo_fence'))),
    },
    'mediterranean': {
        'vineyard': (f_vineyard, B(COARSE, st('cobblestone_wall'))),
        'olive': (f_olive, B(COARSE, st('diorite_wall'))),
        'wheat': (f_med_wheat, B(COARSE, st('cobblestone_wall'))),
        'lavender': (f_lavender, B(COARSE, st('diorite_wall'))),
    },
}
GAP = (7, 8, 9)


def edge(side, i):
    return {'N': (i, 0), 'S': (i, 15), 'W': (0, i), 'E': (15, i)}[side]


def field(region, crop, mask):
    base, (ground, stack) = FIELDS[region][crop]
    c = Canvas()
    base(c, rng(region, crop, mask))  # interiors differ per mask so big fields do not repeat
    r = rng(region, crop, 'edge')
    sides = [s for s in 'NESW' if mask & SIDES[s]]
    for s in sides:
        for i in range(16):
            x, z = edge(s, i)
            for y in range(1, 9):
                c.set(x, y, z, None)
            c.set(x, 0, z, ground)
    for s in sides:
        for i in range(16):
            x, z = edge(s, i)
            corner = any((x, z) in [edge(o, j) for j in range(16)] for o in sides if o != s)
            if i in GAP and not corner:
                if crop == 'rice':  # water must stay in: a bare step over the dike
                    c.set(x, 1, z, COARSE)
                continue
            for y, block in enumerate(stack, 1):
                c.set(x, y, z, block)
            if crop == 'rice' and r.random() < 0.6:
                c.set(x, 2, z, TUFT)
    c.open = set('NESW') - set(sides)
    c.connect()
    return c


# ---------------------------------------------------------------- buildings
def lot(r, ground=GRASS, tuft=0.18):
    c = Canvas(ground)
    for x in range(16):
        for z in range(16):
            if ground != GRASS and r.random() < 0.15:
                c.set(x, 0, z, COARSE)
    return c


def drive(c, x1, x2, z2, s=PATH):
    for x in range(x1, x2 + 1):
        for z in range(0, z2 + 1):
            c.set(x, 0, z, s)
            c.set(x, 1, z, None)


def shell(c, x1, z1, x2, z2, h, wall, floor, corner=None):
    c.fill(x1, 0, z1, x2, 0, z2, floor)
    c.fill(x1, 1, z1, x2, h, z2, None)
    c.ring(x1, z1, x2, z2, 1, h, wall)
    if corner:
        for x in (x1, x2):
            for z in (z1, z2):
                c.fill(x, 1, z, x, h, z, corner)


def door(c, x, z, facing, name, hinge='left', y=1):
    extra = dict(design=0) if name == 'redeco:paper_door' else {}
    for half, yy in (('lower', y), ('upper', y + 1)):
        c.set(x, yy, z, st(name, facing=facing, half=half, hinge=hinge, open=False, powered=False, **extra))


def win(c, pane, cells, y1=2, y2=2):
    for x, z in cells:
        for y in range(y1, y2 + 1):
            c.set(x, y, z, st(pane))


def gable(c, x1, z1, x2, z2, y, prof, mat, stair, end, axis='x'):
    """Pitched roof. axis = ridge direction. prof[i] = height of the i-th course in from the eave (overhang = 0).
    stair None -> slab roof, prof then counts half blocks."""
    a1, a2, b1, b2 = (x1, x2, z1, z2) if axis == 'x' else (z1, z2, x1, x2)
    put = (lambda a, yy, b, s: c.set(a, yy, b, s)) if axis == 'x' else (lambda a, yy, b, s: c.set(b, yy, a, s))
    up, down = ('south', 'north') if axis == 'x' else ('east', 'west')
    n, s = b1 - 1, b2 + 1
    i = 0
    while n <= s:
        h = prof[i]
        yy = y + (h // 2 if stair is None else h)
        for a in range(a1 - 1, a2 + 2):
            if not (0 <= (a if axis == 'x' else a) < 16):
                continue
            for b, f in ((n, up), (s, down)):
                if stair is None:
                    put(a, yy, b, slab(mat, 'top' if h % 2 else 'bottom'))
                elif n == s:
                    put(a, yy, b, slab(mat))
                else:
                    put(a, yy, b, stairs(stair, f))
                    prev = y + prof[i - 1] if i else yy
                    for k in range(prev + 1, yy):  # steep pitch: close the step
                        put(a, k, b, end if a in (a1, a2) else put_full(mat))
        for b in range(n + 1, s):
            top = yy if stair is not None else y + (h + 1) // 2
            for k in range(y, top + 1 if stair is None else top + 1):
                for a in (a1, a2):
                    if (b >= b1 and b <= b2) and (c.get(*((a, k, b) if axis == 'x' else (b, k, a))) == AIR):
                        put(a, k, b, end)
        n += 1
        s -= 1
        i += 1


def put_full(slabname):
    """Full block matching a roof slab."""
    return {'embellishcraft:slate_rooftiles_slab': 'embellishcraft:slate_rooftiles',
            'embellishcraft:terracotta_rooftiles_slab': 'embellishcraft:terracotta_rooftiles',
            'embellishcraft:concrete_paving_slab': 'embellishcraft:concrete_paving',
            'quark:shingles_slab': 'quark:shingles', 'quark:thatch_slab': 'quark:thatch',
            MC + 'spruce_slab': MC + 'spruce_planks', MC + 'dark_oak_slab': MC + 'dark_oak_planks'}[
        slabname if ':' in slabname else MC + slabname]


def hip(c, x1, z1, x2, z2, y, mat, stair, over=1):
    x1, z1, x2, z2 = x1 - over, z1 - over, x2 + over, z2 + over
    while x1 <= x2 and z1 <= z2:
        if x2 - x1 < 2 or z2 - z1 < 2:
            c.fill(x1, y, z1, x2, y, z2, slab(mat))
            return
        for x in range(x1 + 1, x2):
            c.set(x, y, z1, stairs(stair, 'south'))
            c.set(x, y, z2, stairs(stair, 'north'))
        for z in range(z1 + 1, z2):
            c.set(x1, y, z, stairs(stair, 'east'))
            c.set(x2, y, z, stairs(stair, 'west'))
        c.set(x1, y, z1, stairs(stair, 'south', shape='outer_left'))
        c.set(x2, y, z1, stairs(stair, 'south', shape='outer_right'))
        c.set(x1, y, z2, stairs(stair, 'north', shape='outer_right'))
        c.set(x2, y, z2, stairs(stair, 'north', shape='outer_left'))
        x1, z1, x2, z2, y = x1 + 1, z1 + 1, x2 - 1, z2 - 1, y + 1


LOOT = 'deceasedcraft:building_residentiala/floor1/lootr_chest'


def chest(c, x, y, z, facing):
    c.set(x, y, z, st('lootr:lootr_chest', facing=facing, type='single', waterlogged=False))


def bed(c, x, y, z, facing):
    dx, dz = DIRS[facing]
    c.set(x, y, z, st('white_bed', facing=facing, part='foot', occupied=False))
    c.set(x + dx, y, z + dz, st('white_bed', facing=facing, part='head', occupied=False))


def chair(c, x, y, z, facing, wood='oak'):
    c.set(x, y, z, st('cfm:%s_chair' % wood, facing=facing))


def table(c, x, y, z, wood='oak'):
    c.set(x, y, z, st('cfm:%s_table' % wood, north=False, east=False, south=False, west=False))


def veg(c, r, x1, z1, x2, z2, crop='carrots', top=7):
    for x in range(x1, x2 + 1):
        for z in range(z1, z2 + 1):
            c.set(x, 0, z, FARM)
            c.set(x, 1, z, aged(r, crop, top))


def hay(c, x, y, z, axis='x'):
    c.set(x, y, z, st('hay_block', axis=axis))


def b_barn(r):
    c = lot(r)
    red, white = st('red_terracotta'), st('quartz_block')
    drive(c, 7, 8, 3, COARSE)
    shell(c, 3, 4, 12, 13, 4, red, st('spruce_planks'), white)
    c.fill(6, 1, 4, 9, 4, 4, white)
    door(c, 7, 4, 'south', MC + 'spruce_door', 'right')
    door(c, 8, 4, 'south', MC + 'spruce_door', 'left')
    win(c, MC + 'glass_pane', [(4, 4), (11, 4), (3, 7), (3, 10), (12, 7), (12, 10), (7, 13), (8, 13)])
    # gambrel: steep lower courses, shallow top, gable towards the street
    gable(c, 3, 4, 12, 13, 4, [0, 2, 4, 5, 6, 6], 'embellishcraft:slate_rooftiles_slab',
          'embellishcraft:slate_rooftiles_stairs', red, axis='z')
    win(c, MC + 'glass_pane', [(7, 4), (8, 4)], 6, 6)
    for z in (7, 10):
        c.fill(4, 1, z, 5, 1, z, st('oak_fence'))
    c.fill(10, 1, 9, 10, 1, 12, st('oak_fence'))
    c.set(10, 1, 11, None)
    for x, y, z in ((4, 1, 12), (5, 1, 12), (4, 2, 12), (4, 1, 11), (11, 1, 12), (11, 1, 5), (11, 2, 5)):
        hay(c, x, y, z)
    chest(c, 4, 1, 8, 'east')
    c.fill(1, 1, 7, 2, 2, 8, st('hay_block', axis='z'))
    c.set(14, 1, 6, st('water_cauldron', level=3))
    for z in [2, 3, 4] + list(range(8, 15)):
        c.set(14, 1, z, st('oak_fence'))
    for x in range(1, 14):
        c.set(x, 1, 15, st('oak_fence'))
    tufts(c, r, 0.2)
    c.rooms = [(4, 5, 11, 12, 1)]
    return c


def b_silo(r):
    c = lot(r)
    drive(c, 10, 11, 5, COARSE)
    wall = st('light_gray_concrete')
    cells = {(x, z) for x in range(1, 8) for z in range(6, 13) if (x - 4) ** 2 + (z - 9) ** 2 <= 9}
    ring = {(x, z) for x, z in cells if any((x + dx, z + dz) not in cells for dx, dz in DIRS.values())}
    for x, z in cells:
        c.set(x, 0, z, st('smooth_stone'))
        c.set(x, 11, z, st('smooth_stone'))
    for x, z in ring:
        for y in range(1, 11):
            c.set(x, y, z, st('white_concrete') if y in (4, 8) else wall)
    for x, z in cells - ring:
        c.set(x, 12, z, slab('smooth_stone_slab'))
    door(c, 4, 6, 'south', MC + 'spruce_door')
    drive(c, 4, 4, 5, COARSE)
    hay(c, 5, 1, 9)
    hay(c, 5, 1, 10)
    shell(c, 8, 6, 14, 13, 3, st('spruce_planks'), st('coarse_dirt'), st('stripped_spruce_log', axis='y'))
    door(c, 10, 6, 'south', MC + 'spruce_door', 'right')
    door(c, 11, 6, 'south', MC + 'spruce_door', 'left')
    win(c, MC + 'glass_pane', [(9, 6), (13, 6), (14, 9), (14, 10), (8, 11)])
    gable(c, 8, 6, 14, 13, 3, list(range(12)), 'embellishcraft:slate_rooftiles_slab',
          None, st('spruce_planks'), axis='z')
    chest(c, 13, 1, 12, 'north')
    c.set(9, 1, 12, st('composter', level=0))
    c.set(9, 1, 11, st('grindstone', face='floor', facing='east'))
    hay(c, 13, 1, 8)
    hay(c, 13, 2, 8)
    for x in range(8, 15):
        c.set(x, 1, 15, st('oak_fence'))
    tufts(c, r, 0.2)
    c.rooms = [(9, 7, 13, 12, 1), (3, 8, 5, 10, 1)]
    return c


def b_stand(r):
    c = lot(r)
    drive(c, 1, 2, 9, COARSE)
    drive(c, 3, 12, 2, COARSE)
    post = st('oak_fence')
    c.fill(4, 0, 3, 11, 0, 5, st('spruce_planks'))
    for x in (4, 11):
        for z in (3, 5):
            c.fill(x, 1, z, x, 3, z, post)
    for x in range(5, 11):
        c.set(x, 1, 3, slab('spruce_slab', 'top'))
    for x, crate in ((5, 'carrot'), (6, 'potato'), (9, 'cabbage'), (10, 'onion')):
        c.set(x, 2, 3, st('farmersdelight:%s_crate' % crate))
    for x in range(3, 13):
        stripe = 'red_wool' if x % 2 else 'white_wool'
        c.fill(x, 4, 3, x, 4, 5, st(stripe))
        c.set(x, 3, 2, slab('spruce_slab', 'top'))
    c.set(5, 1, 5, st('pumpkin'))
    c.set(10, 1, 5, st('melon'))
    shell(c, 4, 9, 10, 14, 3, st('oak_planks'), st('spruce_planks'), st('stripped_oak_log', axis='y'))
    drive(c, 3, 3, 9, COARSE)
    for x in range(3, 8):
        c.set(x, 0, 7, COARSE)
        c.set(x, 0, 8, COARSE)
    door(c, 7, 9, 'south', MC + 'oak_door')
    win(c, MC + 'glass_pane', [(5, 9), (9, 9), (4, 12), (10, 12)])
    gable(c, 4, 9, 10, 14, 3, list(range(12)), 'quark:shingles_slab', None, st('oak_planks'), axis='z')
    chest(c, 9, 1, 13, 'north')
    c.set(5, 1, 13, st('farmersdelight:carrot_crate'))
    c.set(5, 2, 13, st('farmersdelight:potato_crate'))
    hay(c, 5, 1, 12)
    veg(c, r, 12, 7, 14, 14, 'carrots')
    for z in range(7, 15):
        c.set(13, 0, z, WATER)
        c.set(13, 1, z, None)
    c.set(13, 0, 15, COARSE)
    tufts(c, r, 0.2)
    c.rooms = [(5, 10, 9, 13, 1)]
    return c


def b_me_house(r):
    c = lot(r, st('coarse_dirt'))
    wall, trim = st('smooth_sandstone'), st('cut_sandstone')
    mud = st('mud_bricks')
    c.ring(1, 1, 14, 14, 1, 2, mud)
    c.ring(1, 1, 14, 14, 3, 3, st('mud_brick_wall'))
    drive(c, 7, 8, 7, st('packed_mud'))
    c.fill(7, 1, 1, 8, 3, 1, None)
    for x in (6, 9):
        c.fill(x, 1, 1, x, 4, 1, trim)
    c.fill(7, 4, 1, 8, 4, 1, trim)
    c.fill(2, 0, 3, 13, 0, 7, st('packed_mud'))
    shell(c, 2, 8, 13, 13, 4, wall, st('smooth_sandstone'), trim)
    c.fill(2, 4, 8, 13, 4, 13, st('mud_bricks'))
    c.ring(2, 8, 13, 13, 5, 5, slab('mud_brick_slab'))
    c.fill(8, 1, 9, 8, 3, 12, wall)
    door(c, 8, 10, 'east', MC + 'jungle_door')
    door(c, 5, 8, 'south', MC + 'jungle_door')
    door(c, 11, 8, 'south', MC + 'jungle_door')
    win(c, 'quark:mud_brick_lattice', [(3, 8), (7, 8), (9, 8), (12, 8), (2, 10), (2, 11), (13, 10), (13, 11)])
    table(c, 4, 1, 11, 'jungle')
    chair(c, 3, 1, 11, 'east', 'jungle')
    chair(c, 5, 1, 11, 'west', 'jungle')
    c.fill(3, 1, 12, 6, 1, 12, st('red_carpet'))
    bed(c, 10, 1, 11, 'south')
    bed(c, 12, 1, 11, 'south')
    chest(c, 9, 1, 12, 'north')
    # court: palm, water jar, bench, pots
    tree(c, 4, 4, 'jungle_log', 'jungle_leaves', 5, 'palm')
    c.set(12, 1, 3, st('water_cauldron', level=3))
    c.set(12, 1, 4, st('cauldron'))
    for x in (10, 11):
        chair(c, x, 1, 6, 'north', 'jungle')
    veg(c, r, 10, 3, 10, 4, 'farmersdelight:onions')
    for z in (2, 3, 4, 5):
        c.set(9, 0, z, WATER)
    c.set(9, 0, 6, st('mud_bricks'))
    c.rooms = [(3, 9, 7, 12, 1), (9, 9, 12, 12, 1)]
    return c


def b_me_store(r):
    c = lot(r, st('coarse_dirt'))
    wall, trim = st('mud_bricks'), st('stripped_spruce_log', axis='x')
    drive(c, 5, 6, 4, st('packed_mud'))
    shell(c, 2, 5, 9, 13, 4, wall, st('packed_mud'))
    c.fill(2, 4, 5, 9, 4, 13, wall)
    c.ring(2, 5, 9, 13, 5, 5, st('mud_brick_wall'))
    for x in (3, 5, 8):
        c.set(x, 4, 4, trim.replace('axis=x', 'axis=z'))
    door(c, 5, 5, 'south', MC + 'spruce_door')
    win(c, 'quark:mud_brick_lattice', [(3, 5), (8, 5), (2, 9), (9, 9)])
    for z in (7, 9, 11):
        c.set(3, 1, z, st('farmersdelight:rice_bag'))
        hay(c, 8, 1, z, 'z')
    c.set(3, 2, 11, st('farmersdelight:rice_bag'))
    chest(c, 5, 1, 12, 'north')
    # dovecote tower with a wind-catcher head
    shell(c, 11, 8, 14, 11, 10, st('smooth_sandstone'), st('packed_mud'))
    for y in (6, 8):
        for x, z in ((12, 8), (13, 8), (12, 11), (13, 11), (11, 9), (11, 10), (14, 9), (14, 10)):
            if (x + z + y // 2) % 2:
                c.set(x, y, z, st('spruce_trapdoor', facing={8: 'north', 11: 'south'}.get(z, 'west' if x == 11 else 'east'),
                                  half='bottom', open=True, powered=False, waterlogged=False))
        c.ring(11, 8, 14, 11, y - 1, y - 1, st('cut_sandstone'))
    c.fill(11, 11, 8, 14, 11, 11, slab('mud_brick_slab'))
    for x in (11, 14):
        for z in (8, 11):
            c.fill(x, 11, z, x, 13, z, st('mud_brick_wall'))
    c.fill(12, 11, 9, 13, 13, 10, None)
    c.fill(11, 14, 8, 14, 14, 11, slab('mud_brick_slab'))
    door(c, 12, 8, 'south', MC + 'spruce_door')
    drive(c, 12, 12, 7, st('packed_mud'))
    c.set(12, 1, 2, st('water_cauldron', level=3))
    for x, z in ((2, 2), (13, 2), (1, 11)):
        c.set(x, 1, z, DEADBUSH)
    c.rooms = [(3, 6, 8, 12, 1), (12, 9, 13, 10, 1)]
    return c


def b_no_house(r):
    c = lot(r)
    red, white = st('mangrove_planks'), st('white_concrete')
    drive(c, 7, 7, 4)
    shell(c, 3, 6, 12, 12, 3, red, st('spruce_planks'), white)
    gable(c, 3, 6, 12, 12, 3, [0, 1, 2, 3, 4, 5, 6], 'embellishcraft:slate_rooftiles_slab',
          'embellishcraft:slate_rooftiles_stairs', red)
    door(c, 7, 6, 'south', MC + 'mangrove_door')
    for x in (6, 8):
        c.fill(x, 1, 6, x, 3, 6, white)
    win(c, MC + 'glass_pane', [(4, 6), (5, 6), (10, 6), (11, 6), (4, 12), (10, 12), (3, 9), (12, 9)])
    win(c, MC + 'glass_pane', [(3, 9), (12, 9)], 5, 5)
    for x in (6, 8):  # porch
        c.fill(x, 1, 4, x, 2, 4, st('cfm:white_picket_fence'))
    c.fill(6, 0, 4, 8, 0, 5, st('spruce_planks'))
    c.fill(6, 3, 4, 8, 3, 4, slab('spruce_slab'))
    c.fill(8, 1, 7, 8, 3, 11, white)
    c.fill(8, 1, 9, 8, 2, 9, None)
    table(c, 5, 1, 10, 'spruce')
    chair(c, 4, 1, 10, 'east', 'spruce')
    chair(c, 6, 1, 10, 'west', 'spruce')
    c.set(4, 1, 7, st('furnace', facing='east', lit=False))
    bed(c, 10, 1, 10, 'south')
    chest(c, 11, 1, 7, 'west')
    c.fill(9, 1, 7, 10, 1, 8, st('red_carpet'))
    for x in range(1, 15):
        if x != 7:
            c.set(x, 1, 1, st('cfm:white_picket_fence'))
    for x, z in ((2, 14), (13, 14)):
        tree(c, x, z, 'birch_log', 'birch_leaves', 5, 'slim')
    c.fill(13, 1, 7, 14, 1, 9, st('spruce_log', axis='x'))
    c.fill(13, 2, 8, 14, 2, 8, st('spruce_log', axis='x'))
    tufts(c, r, 0.2)
    c.rooms = [(4, 7, 7, 11, 1), (9, 7, 11, 11, 1)]
    return c


def b_no_barn(r):
    c = lot(r)
    drive(c, 7, 8, 4, COARSE)
    lx, lz = st('spruce_log', axis='x'), st('spruce_log', axis='z')
    shell(c, 3, 5, 12, 13, 4, lx, st('coarse_dirt'))
    for x in (3, 12):
        c.fill(x, 1, 6, x, 4, 12, lz)
        for z in (5, 13):
            c.fill(x, 1, z, x, 4, z, st('stripped_spruce_log', axis='y'))
    door(c, 7, 5, 'south', MC + 'spruce_door', 'right')
    door(c, 8, 5, 'south', MC + 'spruce_door', 'left')
    gable(c, 3, 5, 12, 13, 4, [0, 1, 2, 3, 4, 5, 6], MC + 'dark_oak_slab', MC + 'dark_oak_stairs',
          st('spruce_planks'), axis='z')
    for z in (8, 11):
        c.fill(4, 1, z, 5, 1, z, st('spruce_fence'))
        c.fill(10, 1, z, 11, 1, z, st('spruce_fence'))
    for x, y, z in ((4, 1, 12), (4, 2, 12), (5, 1, 12), (11, 1, 12), (10, 1, 12), (11, 2, 12), (11, 1, 6)):
        hay(c, x, y, z)
    chest(c, 4, 1, 6, 'east')
    c.fill(1, 1, 6, 1, 1, 11, st('stripped_spruce_log', axis='z'))
    c.set(14, 1, 8, st('water_cauldron', level=3))
    tufts(c, r, 0.3)
    c.rooms = [(4, 6, 11, 12, 1)]
    return c


def b_so_shed(r):
    c = lot(r)
    conc, brick = st('apocalypsenow:concrete_bricks'), st('bricks')
    c.fill(0, 0, 0, 15, 0, 3, st('light_gray_concrete'))
    shell(c, 1, 4, 14, 12, 3, conc, st('smooth_stone'))
    c.ring(1, 4, 14, 12, 1, 1, brick)
    for x in (1, 4, 11, 14):
        for z in (4, 12):
            c.fill(x, 1, z, x, 3, z, brick)
    door(c, 7, 4, 'south', MC + 'spruce_door', 'right')
    door(c, 8, 4, 'south', MC + 'spruce_door', 'left')
    door(c, 14, 8, 'west', MC + 'spruce_door')
    c.fill(6, 3, 4, 9, 3, 4, brick)
    win(c, MC + 'iron_bars', [(x, z) for x in (2, 3, 5, 10, 12, 13) for z in (4, 12)])
    c.fill(1, 4, 4, 14, 4, 12, slab('embellishcraft:concrete_paving_slab'))
    c.ring(1, 4, 14, 12, 4, 4, conc)
    c.fill(3, 4, 8, 12, 4, 8, st('glass'))
    for x in (3, 8, 12):
        c.fill(x, 4, 6, x, 5, 6, brick)
    for x in (3, 5, 10, 12):
        c.fill(x, 1, 9, x, 1, 11, st('iron_bars'))
    c.fill(2, 1, 9, 5, 1, 9, st('iron_bars'))
    c.fill(10, 1, 9, 13, 1, 9, st('iron_bars'))
    for x in (2, 4, 11, 13):
        c.set(x, 1, 9, None)
    for x, y in ((2, 1), (3, 1), (2, 2)):
        hay(c, x, y, 5)
    chest(c, 13, 1, 5, 'west')
    c.set(13, 1, 6, st('grindstone', face='floor', facing='west'))
    for x in range(1, 15):
        c.set(x, 1, 15, st('iron_bars'))
    c.fill(2, 1, 14, 4, 1, 14, st('bricks'))
    c.set(3, 2, 14, slab('smooth_stone_slab'))
    tufts(c, r, 0.35)
    c.rooms = [(2, 5, 13, 11, 1)]
    return c


def b_ea_house(r):
    c = lot(r)
    plaster, timber = st('calcite'), st('stripped_dark_oak_log', axis='y')
    drive(c, 7, 8, 3, st('mossy_cobblestone'))
    c.fill(2, 0, 4, 13, 0, 5, st('dark_oak_planks'))
    shell(c, 3, 6, 12, 12, 3, plaster, st('spruce_planks'), timber)
    for x in (3, 6, 9, 12):
        for z in (6, 12):
            c.fill(x, 1, z, x, 3, z, timber)
    for z in (9,):
        for x in (3, 12):
            c.fill(x, 1, z, x, 3, z, timber)
    c.ring(3, 6, 12, 12, 3, 3, st('dark_oak_planks'))
    door(c, 7, 6, 'south', 'redeco:paper_door', 'right')
    door(c, 8, 6, 'south', 'redeco:paper_door', 'left')
    win(c, 'redeco:paper_pane', [(4, 6), (5, 6), (10, 6), (11, 6), (4, 12), (5, 12), (10, 12), (11, 12),
                                 (3, 7), (3, 8), (3, 10), (12, 7), (12, 8), (12, 10)])
    for x in (2, 6, 9, 13):
        c.fill(x, 1, 4, x, 3, 4, st('dark_oak_fence'))
    hip(c, 3, 5, 12, 12, 4, 'embellishcraft:slate_rooftiles_slab', 'embellishcraft:slate_rooftiles_stairs', 1)
    c.fill(9, 1, 7, 9, 3, 11, st('quark:paper_wall'))
    c.fill(9, 1, 9, 9, 2, 9, None)
    c.set(9, 3, 9, timber.replace('axis=y', 'axis=z'))
    table(c, 5, 1, 9, 'dark_oak')
    c.fill(4, 1, 11, 6, 1, 11, st('red_carpet'))
    chair(c, 4, 1, 9, 'east', 'dark_oak')
    bed(c, 11, 1, 10, 'south')
    chest(c, 10, 1, 7, 'south')
    for x in range(0, 16):
        if x not in (6, 7, 8, 9):
            c.set(x, 1, 1, st('bamboo_fence'))
    for x in (1, 14):
        for y in range(1, 6):
            c.set(x, y, 14, st('bamboo', age=0, stage=1, leaves='large' if y == 5 else 'small' if y == 4 else 'none'))
    veg(c, r, 3, 14, 12, 14, 'farmersdelight:cabbages')
    tufts(c, r, 0.2)
    c.rooms = [(4, 7, 8, 11, 1), (10, 7, 11, 11, 1)]
    return c


def b_ea_store(r):
    c = lot(r)
    drive(c, 7, 8, 3)
    wood, post = st('dark_oak_planks'), st('stripped_spruce_log', axis='y')
    for x in (4, 8, 11):
        for z in (6, 9, 12):
            c.set(x, 1, z, post)
    c.fill(4, 2, 6, 11, 2, 12, st('spruce_planks'))
    c.ring(4, 6, 11, 12, 3, 5, wood)
    for x in (4, 11):
        for z in (6, 12):
            c.fill(x, 3, z, x, 5, z, st('stripped_dark_oak_log', axis='y'))
    for z, y in ((4, 1), (5, 2)):
        for x in (7, 8):
            c.set(x, y, z, stairs('spruce_stairs', 'south'))
    door(c, 7, 6, 'south', MC + 'dark_oak_door', 'right', 3)
    door(c, 8, 6, 'south', MC + 'dark_oak_door', 'left', 3)
    win(c, MC + 'dark_oak_fence', [(4, 9), (11, 9)], 4, 4)
    hip(c, 4, 6, 11, 12, 6, 'quark:thatch_slab', 'quark:thatch_stairs', 1)
    for x, y, z in ((5, 3, 11), (6, 3, 11), (5, 4, 11), (10, 3, 11), (10, 3, 10), (10, 4, 11), (5, 3, 8)):
        c.set(x, y, z, st('farmersdelight:rice_bag') if y == 3 else st('farmersdelight:rice_bale', facing='up'))
    chest(c, 10, 3, 7, 'west')
    c.fill(13, 1, 7, 14, 1, 9, st('farmersdelight:straw_bale', axis='z'))
    c.set(2, 1, 8, st('water_cauldron', level=3))
    c.set(2, 1, 10, st('composter', level=0))
    tufts(c, r, 0.35)
    c.rooms = [(5, 7, 10, 11, 3)]
    return c


def b_med_house(r):
    c = lot(r, st('coarse_dirt'))
    stone, plaster = st('stone_bricks'), st('biomesoplenty:smooth_white_sandstone')
    drive(c, 7, 8, 4, st('cobblestone'))
    shell(c, 3, 5, 12, 12, 3, stone, st('smooth_stone'))
    c.fill(3, 4, 5, 12, 4, 12, st('oak_planks'))
    c.ring(3, 5, 12, 12, 4, 7, plaster)
    for x in (3, 12):
        for z in (5, 12):
            c.fill(x, 1, z, x, 7, z, st('biomesoplenty:cut_white_sandstone'))
    door(c, 7, 5, 'south', MC + 'oak_door')
    pane = MC + 'glass_pane'
    for y in (2, 6):
        win(c, pane, [(5, 5), (10, 5), (3, 8), (12, 8), (6, 12), (9, 12)], y, y)
        for x, z in ((4, 4), (6, 4), (9, 4), (11, 4)):
            c.set(x, y, z, st('spruce_trapdoor', facing='north',
                              half='bottom', open=True, powered=False, waterlogged=False))
    hip(c, 3, 5, 12, 12, 8, 'embellishcraft:terracotta_rooftiles_slab', 'embellishcraft:terracotta_rooftiles_stairs', 1)
    for y, x in enumerate((4, 5, 6, 7), 1):  # stair along the back wall
        c.set(x, y, 11, stairs('oak_stairs', 'east'))
        if y > 1:
            c.fill(x, 1, 11, x, y - 1, 11, st('oak_planks'))
    c.fill(4, 4, 11, 6, 4, 11, None)
    table(c, 9, 1, 8)
    chair(c, 8, 1, 8, 'east')
    chair(c, 10, 1, 8, 'west')
    c.set(11, 1, 11, st('furnace', facing='north', lit=False))
    c.set(10, 1, 11, st('composter', level=0))
    bed(c, 10, 5, 6, 'east')
    bed(c, 10, 5, 10, 'east')
    chest(c, 4, 5, 6, 'east')
    c.fill(6, 5, 7, 8, 5, 8, st('red_carpet'))
    for x, z in ((1, 2), (14, 2)):
        for y in range(1, 6):
            c.set(x, y, z, leaves('spruce_leaves'))
        c.set(x, 6, z, leaves('spruce_leaves'))
        c.set(x, 0, z, DIRT)
        c.set(x, 1, z, st('spruce_log', axis='y'))
    c.fill(13, 1, 6, 13, 1, 11, st('diorite_wall'))
    for z in range(5, 13):
        c.set(2, 0, z, COARSE)
        c.set(2, 1, z, st(LAVENDER))
    c.ring(0, 0, 15, 15, 1, 1, st('cobblestone_wall'))
    c.fill(6, 1, 0, 9, 1, 0, None)
    c.rooms = [(4, 6, 11, 10, 1), (4, 6, 11, 10, 5)]
    return c


def b_med_press(r):
    c = lot(r, st('coarse_dirt'))
    stone = st('cobblestone')
    drive(c, 4, 5, 4, st('cobblestone'))
    drive(c, 10, 11, 4, st('packed_mud'))
    shell(c, 2, 5, 13, 13, 3, stone, st('packed_mud'), st('stone_bricks'))
    c.fill(8, 1, 6, 8, 3, 12, stone)
    c.fill(8, 1, 9, 8, 2, 9, None)
    door(c, 4, 5, 'south', MC + 'oak_door')
    c.fill(10, 1, 5, 11, 2, 5, None)
    c.fill(9, 3, 5, 12, 3, 5, st('spruce_log', axis='x'))
    win(c, MC + 'iron_bars', [(6, 5), (2, 9), (13, 9), (4, 13), (11, 13)])
    gable(c, 2, 5, 13, 13, 3, list(range(12)), 'embellishcraft:terracotta_rooftiles_slab', None, stone)
    # press room
    for x, z in ((4, 9), (5, 9), (4, 10), (5, 10)):
        c.set(x, 1, z, st('composter', level=0))
    c.set(3, 1, 12, st('cauldron'))
    c.set(4, 1, 12, st('grindstone', face='floor', facing='north'))
    for z in (7, 8):
        c.set(3, 1, z, st('farmersdelight:beetroot_crate'))
    chest(c, 6, 1, 12, 'north')
    # stable
    for z in (8, 11):
        c.fill(11, 1, z, 12, 1, z, st('oak_fence'))
    for x, y, z in ((12, 1, 12), (12, 2, 12), (11, 1, 12), (12, 1, 6)):
        hay(c, x, y, z)
    c.set(12, 1, 10, st('water_cauldron', level=2))
    for x, z in ((1, 1), (14, 1)):
        c.set(x, 1, z, st(LAVENDER))
        c.set(x, 0, z, COARSE)
    tree(c, 13, 2, 'oak_log', 'azalea_leaves', 2, 'flat')
    c.rooms = [(3, 6, 7, 12, 1), (9, 6, 12, 12, 1)]
    return c


BUILDINGS = {
    ('american', 'barn'): b_barn, ('american', 'silo_shed'): b_silo, ('american', 'farm_stand'): b_stand,
    ('middle_east', 'farmhouse'): b_me_house, ('middle_east', 'dovecote_store'): b_me_store,
    ('nordic', 'farmhouse'): b_no_house, ('nordic', 'log_barn'): b_no_barn, ('soviet', 'collective_shed'): b_so_shed,
    ('east_asia', 'farmhouse'): b_ea_house, ('east_asia', 'rice_store'): b_ea_store,
    ('mediterranean', 'farmhouse'): b_med_house, ('mediterranean', 'press_stable'): b_med_press,
}
ROTS = (('', 'N'), ('_90', 'E'), ('_180', 'S'), ('_270', 'W'))


def all_canvases():
    """id -> (canvas, type, front)"""
    out = {}
    for region, crops in FIELDS.items():
        for crop in crops:
            for mask in range(16):
                out[f'field_{region}_{crop}_{mask}'] = (field(region, crop, mask), 'field', None)
    for (region, name), fn in BUILDINGS.items():
        c = fn(rng(region, name))
        c.connect()
        for suffix, front in ROTS:
            out[f'farm_{region}_{name}{suffix}'] = (c, 'farm', front)
            c = c.rotated()
    return out


# ---------------------------------------------------------------- rural pieces (pack parts, referenced by id)
RURAL = {'rural_farmhouse': 'multi_farmhouse1', 'rural_stable': 'multi_cabin3', 'rural_cabin1': 'multi_cabin1',
         'rural_cabin2': 'multi_cabin2', 'rural_shed1': 'scattered_cabin_1', 'rural_shed2': 'scattered_cabin_2',
         'rural_camp': 'multi_campsite1'}


def load(path):
    with open(path) as f:
        return json.load(f)


def pack_file(kind_, ref):
    return f'{PACK}/{kind_}/{ref.split(":")[1]}.json'


def pack_layer0_air(ref):
    part = load(pack_file('parts', ref))
    pal = {e['char']: e.get('block') for e in load(pack_file('palettes', part['refpalette']))['palette']}
    return [(x, z) for z in range(part['zsize']) for x in range(part['xsize']) if pal.get(part['slices'][0][z][x]) == AIR]


def building_json(parts, parts2=None, floors=0, cellars=0, filler='G'):
    d = dict(filler=filler, rubber=' ', allowDoors=False, allowFillers=False, overrideFloors=True,
             minfloors=floors, maxfloors=floors, mincellars=cellars, maxcellars=cellars, parts=parts)
    if parts2:
        d['parts2'] = parts2
    return d


def rural(palette, parts_out):
    """Buildings that reuse the pack's parts one level down: its foundation becomes our cellar."""
    buildings, multis = {}, {}
    for name, src in RURAL.items():
        if src.startswith('multi'):
            m = load(f'{PACK}/multibuildings/{src}.json')
            grid = [[(ref, f'{name}_{ref.rsplit("_", 1)[1]}') for ref in row] for row in m['buildings']]
            multis[name] = dict(dimx=m['dimx'], dimz=m['dimz'], buildings=[[f'{NS}:{n}' for _, n in row] for row in grid])
            todo = [t for row in grid for t in row]
        else:
            todo = [(f'deceasedcraft:{src}/{src}', name)]
        for ref, out in todo:
            b = load(pack_file('buildings', ref))
            floors = b['minfloors'] - 2  # their ground+floor1(+top) = our cellar+floor 0(+1)
            refs = [p['part'] for p in b['parts']][:b['minfloors']]
            parts = [dict(part=p, floor=i - 1) for i, p in enumerate(refs)]
            parts2 = [dict(inpart=p['inpart'], part=p['part']) for p in b.get('parts2', [])]
            gaps = pack_layer0_air(refs[1])
            if gaps:  # positions their ground floor leaves to natural terrain: in a city it would be a hole
                slices = [['.' * 16 for _ in range(16)] for _ in range(6)]
                slices.append([''.join('G' if (x, z) in gaps else '.' for x in range(16)) for z in range(16)])
                parts_out[out + '_fill'] = dict(xsize=16, zsize=16, refpalette=f'{NS}:farms_fill', slices=slices)
                parts2.append(dict(inpart=refs[0], part=f'{NS}:{out}_fill'))
            buildings[out] = building_json(parts, parts2, floors, 1, b['filler'])
    return buildings, multis


# ---------------------------------------------------------------- output
CHARS = [chr(i) for i in list(range(33, 34)) + list(range(35, 92)) + list(range(93, 127)) + list(range(0xC0, 0x250))
         + list(range(0x391, 0x3A2)) + list(range(0x3B1, 0x3CA)) + list(range(0x410, 0x450))]


def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))


def generate():
    canvases = all_canvases()
    states = sorted({s for c, _, _ in canvases.values() for s in c.b.values()})
    char = dict(zip(states, CHARS))
    assert len(states) <= len(CHARS), 'palette too big'
    shutil.rmtree(O + '/data', ignore_errors=True)
    pal = [dict(char=' ', block=AIR)]
    for s in states:
        e = dict(char=char[s], block=s)
        if bid(s) == 'lootr:lootr_chest':
            e['loot'] = LOOT
        pal.append(e)
    dump(OUT + '/palettes/farms.json', dict(palette=pal))
    dump(OUT + '/palettes/farms_fill.json', dict(palette=[dict(char='.', block=AIR), dict(char='G', block=GRASS)]))
    parts, buildings = {}, {}
    for name, (c, _, _) in canvases.items():
        h = max(y for _, y, _ in c.b) + 1
        slices = [[''.join(char[c.b[x, y, z]] if (x, y, z) in c.b else ' ' for x in range(16)) for z in range(16)]
                  for y in range(h)]
        parts[name] = dict(xsize=16, zsize=16, refpalette=f'{NS}:farms', slices=slices)
        buildings[name] = building_json([dict(part=f'{NS}:{name}')])
    rb, multis = rural(pal, parts)
    buildings.update(rb)
    for folder, things in (('parts', parts), ('buildings', buildings), ('multibuildings', multis)):
        for name, obj in things.items():
            dump(f'{OUT}/{folder}/{name}.json', obj)
    dump(O + '/fronts.json', {n: f for n, (_, t, f) in canvases.items() if t == 'farm'})
    return canvases


# ---------------------------------------------------------------- checks
class Ids:
    def __init__(self):
        self.where = {}
        for jar in [CLIENT] + sorted(glob.glob(MODS + '/*.jar')):
            with zipfile.ZipFile(jar) as z:
                for n in z.namelist():
                    m = re.match(r'assets/([^/]+)/blockstates/(.+)\.json$', n)
                    if m:
                        self.where.setdefault(f'{m[1]}:{m[2]}', (jar, n))
        self.cache = {}

    def props(self, i):
        """property -> values in the variants of the blockstate file (multipart files only name some)."""
        if i not in self.cache:
            jar, n = self.where[i]
            with zipfile.ZipFile(jar) as z:
                d = json.loads(z.read(n))
            out = {}
            for key in d.get('variants', {}):
                for kv in key.split(','):
                    if '=' in kv:
                        k, v = kv.split('=')
                        out.setdefault(k, set()).add(v)

            def names(w):
                for k, v in w.items():
                    if k in ('OR', 'AND'):
                        for x in v:
                            names(x)
                    else:
                        out.setdefault(k, set())
            for part in d.get('multipart', []):
                names(part.get('when', {}))
            self.cache[i] = out
        return self.cache[i]


GRAVITY = re.compile(r'(sand|gravel|_concrete_powder|anvil|scaffolding|dragon_egg)$')
SOILS = {bid(s) for s in (GRASS, DIRT, COARSE, PODZOL, MC + 'rooted_dirt', MC + 'mud')}
FARM_ONLY = {'wheat', 'carrots', 'potatoes', 'beetroots', 'cabbages', 'onions', 'oat_crop'}
BLOCK_ENTITIES = re.compile(r'(chest|barrel|furnace|_bed|sign|feeding_trough|basket|shulker|hopper|spawner|campfire|banner)$')
FLOOR_PLANTS = {'grass', 'fern', 'tall_grass', 'large_fern', 'dandelion', 'poppy', 'cornflower', 'oxeye_daisy', 'allium',
                'lavender', 'barley'}


def read_part(name):
    part = load(f'{OUT}/parts/{name}.json')
    pal = {e['char']: e['block'] for e in load(f'{OUT}/palettes/{part["refpalette"].split(":")[1]}.json')['palette']}
    return part, pal


def standable(c, x, y, z):
    def clear(yy):
        return kind(c.get(x, yy, z)) in ('air', 'plant', 'door', 'carpet', 'ladder', 'water') or \
            'trapdoor' in c.get(x, yy, z) and 'open=true' in c.get(x, yy, z)
    under = kind(c.get(x, y - 1, z))
    return 0 <= x < 16 and 0 <= z < 16 and y > 0 and under in ('full', 'low', 'slab', 'stairs') and clear(y) and clear(y + 1)


def reach(c, front):
    edge_cells = [edge(front, i) for i in range(16)]
    todo = [(x, 1, z) for x, z in edge_cells if standable(c, x, 1, z)]
    seen = set(todo)
    while todo:
        x, y, z = todo.pop()
        for dx, dz in DIRS.values():
            for ny in (y + 1, y, y - 1, y - 2, y - 3):
                p = (x + dx, ny, z + dz)
                if p in seen or not standable(c, *p):
                    continue
                if ny > y and kind(c.get(x, y + 2, z)) not in ('air', 'plant'):
                    continue
                seen.add(p)
                todo.append(p)
    return seen


def soil_ok(c, x, y, z, s):
    n = bid(s).split(':')[1]
    below = c.get(x, y - 1, z)
    b = bid(below).split(':')[1]
    p = parse(s)[1]
    if p.get('half') == 'upper':
        return below == s.replace('half=upper', 'half=lower')
    if n in FARM_ONLY:
        return b == 'farmland'
    if n in FLOOR_PLANTS:
        return bid(below) in SOILS or b == 'farmland'
    if n in ('dead_bush', 'bamboo'):
        return bid(below) in SOILS or b == n
    if n.endswith('grape_bush'):
        return bid(below) in SOILS
    if n == 'rice':
        return bid(below) in SOILS
    if n == 'rice_panicles':
        return b == 'rice' and 'age=3' in below
    if n == 'lily_pad':
        return b == 'water'
    if n.endswith('_carpet'):
        return below != AIR
    return False


def check(canvases):
    errors = []

    def err(*a):
        errors.append(' '.join(map(str, a)))

    ids = Ids()
    loaded = {}
    pal_states = set()
    for f in glob.glob(OUT + '/palettes/*.json'):
        for e in load(f)['palette']:
            pal_states.add(e['block'])
    for s in sorted(pal_states):
        i, p = parse(s)
        if i == AIR:
            continue
        if i not in ids.where:
            err('unknown id', i)
            continue
        if GRAVITY.search(i):
            err('gravity block', i)
        known = ids.props(i)
        for k, v in p.items():
            if known.get(k) and v not in known[k]:
                err('bad property value', s, k)
            if not i.startswith(MC) and k not in known and not (i == 'lootr:lootr_chest' and k == 'facing'):
                err('property not named by the mod blockstate', s, k)
        if kind(s) in ('fence', 'pane', 'hedge') and i != 'quark:paper_wall' and not {'north', 'east', 'south', 'west'} <= set(p):
            err('unconnected state', s)
    for f in sorted(glob.glob(OUT + '/parts/*.json')):
        name = os.path.basename(f)[:-5]
        part, pal = read_part(name)
        if part['xsize'] != 16 or part['zsize'] != 16 or not part['slices']:
            err(name, 'size')
        c = Canvas()
        c.b = {}
        for y, layer in enumerate(part['slices']):
            if len(layer) != 16 or any(len(row) != 16 for row in layer):
                err(name, 'slice size', y)
            for z, row in enumerate(layer):
                for x, ch in enumerate(row):
                    if ch not in pal:
                        err(name, 'undefined char', repr(ch))
                    elif pal[ch] != AIR:
                        c.b[x, y, z] = pal[ch]
        loaded[name] = c

    for name, (mem, typ, front) in canvases.items():
        c = loaded[name]
        if any((x, 0, z) not in c.b for x in range(16) for z in range(16)):
            err(name, 'hole in ground layer')
        for (x, y, z), s in c.b.items():
            n = bid(s).split(':')[1]
            k = kind(s)
            if (k == 'plant' or k == 'carpet') and not soil_ok(c, x, y, z, s):
                err(name, 'unsupported', s, 'on', c.get(x, y - 1, z), (x, y, z))
            if parse(s)[1].get('half') == 'lower' and c.get(x, y + 1, z) != s.replace('half=lower', 'half=upper'):
                err(name, 'half block without top', s, (x, y, z))
            if parse(s)[1].get('half') == 'upper' and c.get(x, y - 1, z) != s.replace('half=upper', 'half=lower'):
                err(name, 'half block without bottom', s, (x, y, z))
            if n.endswith('leaves') and 'persistent=true' not in s:
                err(name, 'decaying leaves', s)
            if n == 'farmland':
                wet = any(bid(c.get(x + dx, y + dy, z + dz)) == bid(WATER) for dx in range(-4, 5)
                          for dz in range(-4, 5) for dy in (0, 1))
                if kind(c.get(x, y + 1, z)) != 'plant' or not (wet or 'moisture=7' in s):
                    err(name, 'farmland without crop or water', (x, y, z))
            if typ == 'field' and BLOCK_ENTITIES.search(n):
                err(name, 'block entity', s)
            if n in ('water', 'rice'):
                for dx, dy, dz in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, -1, 0)):
                    nx, ny, nz = x + dx, y + dy, z + dz
                    if ny < 0 or not (0 <= nx < 16 and 0 <= nz < 16):
                        continue
                    o = c.get(nx, ny, nz)
                    if not (kind(o) == 'full' or bid(o).endswith((':water', ':rice', ':farmland', ':mud_bricks'))):
                        err(name, 'water can spill', (x, y, z), 'into', o)
        if typ == 'farm':
            seen = reach(c, front)
            for x1, z1, x2, z2, y in mem.rooms:
                cells = [(x, y, z) for x in range(x1, x2 + 1) for z in range(z1, z2 + 1) if standable(c, x, y, z)]
                lost = [p for p in cells if p not in seen]
                if not cells or lost:
                    err(name, 'room unreachable', (x1, z1, x2, z2, y), lost[:4])
            if not mem.rooms:
                err(name, 'no rooms declared')
            if not any('_door' in s for s in c.b.values()):
                err(name, 'no door')

    # field boundaries and continuity
    for region, crops in FIELDS.items():
        for crop, (_, (ground, stack)) in crops.items():
            tiles = [loaded[f'field_{region}_{crop}_{m}'] for m in range(16)]
            marks = {bid(s) for s in stack}
            if crop == 'rice':
                marks = {bid(GRASS), bid(COARSE)}

            def on_edge(t, side, i):
                x, z = edge(side, i)
                return bid(t.get(x, 1, z)) in marks

            for m, t in enumerate(tiles):
                for side, bit in SIDES.items():
                    n = sum(on_edge(t, side, i) for i in range(1, 15))
                    gap = [i for i in range(1, 15) if not on_edge(t, side, i) or
                           (crop == 'rice' and bid(t.get(*(lambda x, z: (x, 1, z))(*edge(side, i)))) == bid(COARSE))]
                    if m & bit and not 2 <= len(gap) <= 4:
                        err(region, crop, m, side, 'boundary/gap wrong', gap)
                    corners = sum(1 for o, ob in SIDES.items() if m & ob and o != side and (o in 'WE') != (side in 'WE'))
                    if not m & bit and n > (corners if crop != 'rice' else corners + 4):
                        err(region, crop, m, side, 'boundary on open side', n)

            def cls(t, x, z):
                """what continues from tile to tile: water, tilled row, path, or other ground, and the crop."""
                g, above = t.get(x, 0, z), t.get(x, 1, z)
                gn = bid(g).split(':')[1]
                return (gn if gn in ('water', 'farmland', 'dirt_path', 'packed_mud') else 'ground',
                        bid(above) if gn == 'farmland' else 'water/rice' if bid(above).endswith((':water', ':rice')) else '')

            ref = [cls(tiles[0], 0, z) for z in range(16)]  # column 0 is never patched
            if any(ref[z] != ref[z % 8] for z in range(16)):
                err(region, crop, 'N-S rows do not repeat across the chunk border', ref)
            for a in range(16):
                for b in range(16):
                    if not a & SIDES['E'] and not b & SIDES['W']:
                        for z in range(1, 15):
                            if cls(tiles[a], 15, z) != cls(tiles[b], 0, z):
                                err(region, crop, 'E-W row break', a, b, z, cls(tiles[a], 15, z), cls(tiles[b], 0, z))
                                break
                    if not a & SIDES['S'] and not b & SIDES['N']:
                        for x in range(1, 15):
                            if cls(tiles[a], x, 15)[0] != ref[15][0] or cls(tiles[b], x, 0)[0] != ref[0][0]:
                                err(region, crop, 'N-S row break', a, b, x)
                                break

    # rural references
    for f in sorted(glob.glob(OUT + '/buildings/*.json')):
        b = load(f)
        name = os.path.basename(f)[:-5]
        refs = [p['part'] for p in b['parts']] + [p['part'] for p in b.get('parts2', [])] + \
               [p['inpart'] for p in b.get('parts2', [])]
        for ref in refs:
            path = f'{OUT}/parts/{ref.split(":")[1]}.json' if ref.startswith(NS) else pack_file('parts', ref)
            if not os.path.exists(path):
                err(name, 'missing part', ref)
        for cellars in range(b['mincellars'], -1, -1):  # LC drops cellars next to highways and rail
            for floor in range(-cellars, b['maxfloors'] + 1):
                if not [p for p in b['parts'] if p.get('floor', floor) == floor]:
                    err(name, 'no part for floor', floor)
    for f in glob.glob(OUT + '/multibuildings/*.json'):
        m = load(f)
        names = [n for row in m['buildings'] for n in row]
        shapes = set()
        for n in names:
            b = load(f'{OUT}/buildings/{n.split(":")[1]}.json')
            shapes.add((b['minfloors'], b['mincellars']))
        if len(names) != m['dimx'] * m['dimz'] or len(shapes) != 1:
            err(f, 'multibuilding shape', shapes)
    loot = {e['loot'] for e in load(OUT + '/palettes/farms.json')['palette'] if 'loot' in e}
    for ref in loot:
        if not os.path.exists(pack_file('conditions', ref)):
            err('missing condition', ref)
    size = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(O + '/data') for f in fs)
    if size > 5_000_000:
        err('too big', size)
    print(f'{len(loaded)} parts, {len(glob.glob(OUT + "/buildings/*.json"))} buildings, '
          f'{len(glob.glob(OUT + "/multibuildings/*.json"))} multibuildings, {len(pal_states)} states, {size} bytes')
    for e in errors[:40]:
        print('FAIL', e)
    print('check:', 'OK' if not errors else f'{len(errors)} errors')
    return not errors


if __name__ == '__main__':
    canvases = generate()
    if '--check' in sys.argv:
        sys.exit(0 if check(canvases) else 1)
    if '--preview' in sys.argv:
        sys.path.append(O)
        import preview
        preview.run(sys.modules[__name__], canvases)
