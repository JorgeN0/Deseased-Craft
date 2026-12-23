#!/usr/bin/env python3
"""Town houses for the regions: the farmhouses of farms.py in several colours, for the suburbs (styles.py).
The suburb houses of the pack have curved dark roofs, which look East Asian in every region.
Usage: python3 houses.py <output folder of farms.py> <new folder>, then give the new folder to install.py too."""
import json, os, sys

RU, BOP, EC = 'regions_unexplored:', 'biomesoplenty:', 'embellishcraft:'
YARD = {'minecraft:coarse_dirt': 'minecraft:grass_block'}
COLOURS = {
    'nordic': {
        'red': {'minecraft:mangrove_planks': RU + 'red_painted_planks'},
        'yellow': {'minecraft:mangrove_planks': RU + 'yellow_painted_planks', 'minecraft:mangrove_door': 'minecraft:spruce_door'},
        'white': {'minecraft:mangrove_planks': RU + 'white_painted_planks', 'minecraft:white_concrete': EC + 'dark_concrete_paving', 'minecraft:mangrove_door': 'minecraft:spruce_door'},
    },
    'east_asia': {
        'white': {},
        'grey': {EC + 'slate_rooftiles': EC + 'andesite_rooftiles', 'minecraft:calcite': EC + 'concrete_paving'},
        'timber': {'minecraft:calcite': 'minecraft:stripped_spruce_wood'},
    },
    'mediterranean': {
        'white': YARD,
        'cream': {**YARD, BOP + 'smooth_white_sandstone': 'minecraft:smooth_sandstone', BOP + 'cut_white_sandstone': 'minecraft:cut_sandstone'},
        'ochre': {**YARD, BOP + 'smooth_white_sandstone': BOP + 'orange_sandstone', BOP + 'cut_white_sandstone': BOP + 'orange_sandstone'},
        'rose': {**YARD, BOP + 'smooth_white_sandstone': EC + 'terracotta_bricks'},
    },
}

def swap(block, table):
    name, bracket, props = block.partition('[')
    for part in ('_stairs', '_slab', ''):
        if name.endswith(part) and name[:len(name) - len(part)] in table:
            name = table[name[:len(name) - len(part)]] + part
            break
    return name + bracket + props

def main(farms, out):
    source, target = (os.path.join(f, 'data/injury_fusion/lostcities') for f in (farms, out))
    load = lambda kind, name: json.load(open(os.path.join(source, kind, name + '.json'), encoding='utf-8'))
    def save(kind, name, asset):
        os.makedirs(os.path.join(target, kind), exist_ok=True)
        json.dump(asset, open(os.path.join(target, kind, name + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    fronts_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'resources/fronts.json')
    fronts = json.load(open(fronts_file))
    count = 0
    for region, colours in COLOURS.items():
        for colour, table in colours.items():
            name = 'house_%s_%s' % (region, colour)
            used = set()
            for turn in ('', '_90', '_180', '_270'):
                old = 'farm_%s_farmhouse%s' % (region, turn)
                part = load('parts', old)
                palette = part['refpalette'].split(':')[1]
                used.update(c for s in part['slices'] for row in s for c in row)
                save('parts', name + turn, {**part, 'refpalette': 'injury_fusion:' + name})
                building = json.loads(json.dumps(load('buildings', old)).replace(old + '"', name + turn + '"'))
                used.add(building['filler'])
                if 'refpalette' in building:
                    building['refpalette'] = 'injury_fusion:' + name
                save('buildings', name + turn, building)
                key = [k for k in fronts if k.split(':')[-1] == old]
                if len(key) != 1:
                    sys.exit('no front for ' + old)
                fronts[key[0].replace(old, name + turn)] = fronts[key[0]]
                count += 1
            entries = [e for e in load('palettes', palette)['palette'] if e['char'] in used]
            for e in entries:
                for b in ([e] if 'block' in e else e.get('blocks', [])):
                    b['block'] = swap(b['block'], table)
            if table and not any(t.split('[')[0] in json.dumps(entries) for t in table.values()):
                sys.exit(name + ': nothing was swapped')
            save('palettes', name, {'palette': entries})
    json.dump(fronts, open(fronts_file, 'w'), indent=1, sort_keys=True)
    open(fronts_file, 'a').write('\n')
    print(count, 'houses')

main(*sys.argv[1:3])
