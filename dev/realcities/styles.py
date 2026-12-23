#!/usr/bin/env python3
"""Writes the city styles of the zones (kubejs/data/injury_fusion/lostcities/citystyles/zone_*.json).
Usage: python3 styles.py <DCTweaks data/deceasedcraft/lostcities folder>
Each style takes its streets, colours and parks from one of the pack's districts and gets its own list of buildings:
{building family: weight}. A family stands for all four rotations."""
import json, os, sys

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../kubejs/data/injury_fusion/lostcities/citystyles')

OFFICES = ['office1a', 'office1b', 'office2a', 'office2b', 'office3a', 'office3b', 'office3c', 'office4', 'office5', 'officebank']
FLATS = ['apartmentsmalla', 'apartmentsmallabroken', 'apartmentsmallb', 'apartmentsmallbbroken', 'apartmentsmallc', 'apartmentsmallcbroken', 'apartmentsmalld']
HOUSES = ['residentiala', 'residentialb', 'residentialc', 'residentiald']

def each(names, weight):
    return {n: weight for n in names}

ZONES = {
    'core': ('highrise_office',
             {**each(OFFICES, 8), **each(['hotela', 'hotelb', 'hotelc', 'hoteld'], 5), 'policeoffice1': 5},
             {'officethefirst': 20, 'filmworkstower': 10, 'courtyardofficetower': 10, 'timbertower': 10, 'casino': 7, 'thering': 7,
              'oasiscondo': 7, 'verticalschool': 3, 'taigaresidence': 8, 'sunkenmonumentpark': 6, 'sunkenclub': 6, 'gallery': 5, 'policeapartment': 4}),
    'inner': ('highrise_residential',
              {**each(FLATS, 12), 'hotela': 3, 'policeoffice1': 2, 'premiumclothstore': 3},
              {'flatapartment': 20, 'flatlarge': 15, 'flatmedium': 15, 'apartmentmedium': 25, 'policeapartment': 6, 'hospital': 6, 'hospitaldamaged': 6,
               'gallery': 3, 'communitycenter': 4}),
    'shops': ('retail_district',
              {'clothstore': 10, 'premiumclothstore': 8, 'fastfood': 12, 'flowershop': 10, 'hardwarestorece': 6, 'hardwarestorecedamaged': 6,
               'hardwarestoreie': 10, 'restaurantsushi': 10, 'gasstation': 9},
              {'cafe': 20, 'convenientstore': 25, 'gasstation': 20, 'gunstore': 15, 'terraceplaza': 10}),
    'suburb': ('suburb_residential',
               each(HOUSES, 10),
               {'residentiale': 25, 'residentialf': 25, 'residentialsurvivor': 12, 'policestation': 8, 'polyclinic': 8, 'communitycenter': 8, 'terraceplaza': 2}),
    'edge': ('suburb_residential',
             {**each(HOUSES, 10), 'gasstation': 4},
             {'workshop': 30, 'residentiale': 15, 'residentialf': 15, 'residentialsurvivor': 10, 'gasstation': 10}),
}

def ids(family, multi):
    """All rotations of a building that exist as files"""
    out = []
    for turn in ('', '_90', '_180', '_270'):
        name = ('multi_%s/multi_%s%s' if multi else 'building_%s/building_%s%s') % (family, family, turn)
        flat = ('multi_%s%s' if multi else 'building_%s%s') % (family, turn)
        folder = 'multibuildings' if multi else 'buildings'
        for n in (name, flat):
            if os.path.exists(os.path.join(SRC, folder, n + '.json')):
                out.append('deceasedcraft:' + n)
                break
    if not out:
        sys.exit('no such building: ' + family)
    return out

def selector(weights, multi):
    out = []
    for family, weight in weights.items():
        found = ids(family, multi)
        out += [{'factor': round(weight / len(found), 4), 'value': i} for i in found]
    return out

os.makedirs(OUT, exist_ok=True)
for zone, (district, singles, multis) in ZONES.items():
    style = json.load(open(os.path.join(SRC, 'citystyles', district + '.json')))
    style['selectors']['buildings'] = selector(singles, False)
    style['selectors']['multibuildings'] = selector(multis, True)
    for name, chance, threshold in (('zone_' + zone, 0.0, 8), ('zone_' + zone + '_open', 1.0, 0)):
        style['parkblocks'] = {**style.get('parkblocks', {}), 'parkchance': chance, 'parkstreetthreshold': threshold}
        with open(os.path.join(OUT, name + '.json'), 'w', newline='\n') as f:
            json.dump(style, f, indent=1)
            f.write('\n')
print('wrote', len(ZONES) * 2, 'city styles')
