#!/usr/bin/env python3
"""Writes the building lists of the zones as a table for Draw.java: style, multi, id, weight, width, depth, front.
Usage: python3 lots.py <DCTweaks data/deceasedcraft/lostcities folder> <fronts.json> > lots.tsv"""
import json, os, sys
src, fronts = sys.argv[1], json.load(open(sys.argv[2])) if os.path.exists(sys.argv[2]) else {}
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../kubejs/data/injury_fusion/lostcities/citystyles')
for n, zone in enumerate(['edge', 'suburb', 'inner', 'core', 'shops']):
    sel = json.load(open(os.path.join(here, 'zone_%s.json' % zone)))['selectors']
    for multi in (0, 1):
        for e in sel['multibuildings' if multi else 'buildings']:
            name = e['value'].split(':')[1]
            w = d = 1
            if multi:
                m = json.load(open(os.path.join(src, 'multibuildings', name + '.json')))
                w, d = m['dimx'], m['dimz']
            print(n, multi, name, e['factor'], w, d, 'NESW'.find(fronts.get(name) or '?'), sep='\t')
