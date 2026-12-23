#!/usr/bin/env python3
"""Copies generated city data into the pack.
Usage: python3 install.py <output folder of medina.py, farms.py or roads.py>...
Each folder holds data/injury_fusion/lostcities/{parts,buildings,palettes,multibuildings}.

The characters of a building's palette replace those of the pack in the whole chunk, also where Lost Cities itself uses
them (v is the foundation, H the street and so on). So every character except the space gets a number from U+0100 on,
which the pack never uses.

Plants, carpets and other blocks that need something to stand on are replaced by stand-ins, and
realcities/plants.json says what the add-on turns them into (see Materials.java). So give all folders in one call."""
import json, os, re, sys

FRAGILE = re.compile(r'^minecraft:(grass|fern|tall_grass|large_fern|dead_bush|dandelion|cornflower|oxeye_daisy|lily_pad|bamboo|wheat|carrots|potatoes|beetroots|\w+_carpet|\w+_button)$'
                     r'|^farmersdelight:(cabbages|onions|rice|rice_panicles|tomatoes)$|^biomesoplenty:(barley|lavender)$|^vinery:\w+_grape_bush$|^refueled:side')
# Not the instrument: the game changes it. Note 0 without power is what a real note block looks like.

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../kubejs/data/injury_fusion/lostcities')
KINDS = ('palettes', 'parts', 'buildings', 'multibuildings')

def read(folder, kind):
    d = os.path.join(folder, 'data/injury_fusion/lostcities', kind)
    return {n: json.load(open(os.path.join(d, n), encoding='utf-8')) for n in sorted(os.listdir(d))} if os.path.isdir(d) else {}

def stand_in(i):
    if i < 25: return 'minecraft:note_block[instrument=harp,note=%d,powered=true]' % i
    if i < 40: return 'minecraft:target[power=%d]' % (i - 24)
    assert i < 64, 'too many kinds of plants'
    return 'minecraft:note_block[instrument=harp,note=%d,powered=false]' % (i - 39)

def blocks(palette):
    return [b for e in palette['palette'] for b in ([e] if 'block' in e else e.get('blocks', []))]

def main(folders):
    count = 0
    plants = sorted({b['block'] for f in folders for p in read(f, 'palettes').values() for b in blocks(p) if FRAGILE.match(b['block'].split('[')[0])})
    plants = {p: stand_in(i) for i, p in enumerate(plants)}
    with open(os.path.join(OUT, '../realcities/plants.json'), 'w', newline='\n') as f:
        json.dump({s: p for p, s in plants.items()}, f, indent=1)
        f.write('\n')
    for folder in folders:
        data = {k: read(folder, k) for k in KINDS}
        safe = {}
        for name, palette in data['palettes'].items():
            for b in blocks(palette):
                b['block'] = plants.get(b['block'], b['block'])
            chars = [e['char'] for e in palette['palette']]
            table = safe['injury_fusion:' + name[:-5]] = {c: ' ' if c == ' ' else chr(0x100 + i) for i, c in enumerate(chars)}
            for e in palette['palette']:
                e['char'] = table[e['char']]
        for kind in ('parts', 'buildings'):
            for name, asset in data[kind].items():
                if 'refpalette' not in asset:
                    continue
                table = safe.get(asset['refpalette'])
                if table is None:
                    sys.exit('%s: palette %s is not in the same folder' % (name, asset['refpalette']))
                if 'slices' in asset:
                    asset['slices'] = [[''.join(table[c] for c in row) for row in s] for s in asset['slices']]
                for key in ('filler', 'rubble'):
                    if key in asset:
                        asset[key] = table[asset[key]]
        for kind in KINDS:
            os.makedirs(os.path.join(OUT, kind), exist_ok=True)
            for name, asset in data[kind].items():
                with open(os.path.join(OUT, kind, name), 'w', encoding='utf-8', newline='\n') as f:
                    json.dump(asset, f, ensure_ascii=False, separators=(',', ':'))
                    f.write('\n')
                count += 1
    print('installed', count, 'files,', len(plants), 'kinds of plants')

main(sys.argv[1:])
