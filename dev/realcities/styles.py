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

OWNED = 'injury_fusion:'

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
    'rural': ('suburb_residential',
              {**each(['residentiala', 'residentialb'], 5), OWNED + 'farm_american_barn': 12, OWNED + 'farm_american_silo_shed': 8,
               OWNED + 'farm_american_farm_stand': 5, OWNED + 'rural_shed1': 2, OWNED + 'rural_shed2': 2, 'gasstation': 1},
              {OWNED + 'rural_farmhouse': 25, OWNED + 'rural_stable': 12, OWNED + 'rural_cabin1': 6, OWNED + 'rural_cabin2': 6, OWNED + 'rural_camp': 2,
               'residentialsurvivor': 6, 'gasstation': 10, 'cafe': 5, 'convenientstore': 4}),
}

# What differs in the other regions. A zone that is not here looks like the American one.
# "injury_fusion:" names are our own buildings (medina.py, farms.py, houses.py).
OWN = os.path.join(OUT, '..')
ROADS = {'zone_%s_%s' % (z, r): 'city_' + r for z in ('edge', 'suburb', 'inner', 'core', 'shops', 'old') for r in ('middle_east', 'nordic', 'east_asia', 'mediterranean')}
ROADS.update({'zone_rural_' + r: 'country_' + r for r in ('middle_east', 'nordic', 'east_asia', 'mediterranean')})
ROADS['zone_rural'] = 'country_american'
REGIONS = {
    'middle_east': {
        'rural': ('suburb_residential', each([OWNED + 'farm_middle_east_farmhouse', OWNED + 'farm_middle_east_dovecote_store'], 10), {'gasstation': 10, OWNED + 'medina_khan': 3}),
        'core': ('highrise_office',
                 {**each(OFFICES, 5), **each(['hotela', 'hotelb', 'hotelc', 'hoteld'], 10), 'policeoffice1': 5},
                 {'oasiscondo': 15, 'casino': 8, 'gallery': 8, 'verticalschool': 6, 'courtyardofficetower': 10, 'policeapartment': 6, 'terraceplaza': 8}),
        'shops': ('retail_district',
                  {'clothstore': 12, 'premiumclothstore': 6, 'fastfood': 8, 'hardwarestoreie': 10, 'gasstation': 8},
                  {'cafe': 25, 'convenientstore': 20, 'gasstation': 12, 'terraceplaza': 20}),
        'old': ('suburb_residential', each(HOUSES, 1), {'injury_fusion:medina_khan': 6, 'injury_fusion:medina_bathhouse': 4}),
    },
    'nordic': {
        'suburb': ('suburb_residential', {**each(HOUSES, 3), OWNED + 'house_nordic_red': 14, OWNED + 'house_nordic_yellow': 10, OWNED + 'house_nordic_white': 8},
                   {'flatlarge': 12, 'flatmedium': 12, 'residentiale': 6, 'residentialf': 6, 'policestation': 8, 'polyclinic': 8, 'communitycenter': 8}),
        'edge': ('suburb_residential', {**each(HOUSES, 3), OWNED + 'house_nordic_red': 14, OWNED + 'house_nordic_yellow': 10, OWNED + 'house_nordic_white': 8, 'gasstation': 3},
                 {'workshop': 30, 'gasstation': 8, 'residentiale': 5, 'residentialf': 5, 'residentialsurvivor': 6}),
        'rural': ('suburb_residential', {OWNED + 'farm_nordic_farmhouse': 12, OWNED + 'farm_nordic_log_barn': 10, OWNED + 'farm_soviet_collective_shed': 8}, {'gasstation': 8, OWNED + 'rural_cabin1': 5, OWNED + 'rural_cabin2': 5, OWNED + 'rural_stable': 3}),
        'core': ('highrise_office',
                 {**each(OFFICES, 8), **each(FLATS, 6), 'hotela': 3, 'policeoffice1': 5},
                 {'flatlarge': 15, 'flatmedium': 10, 'apartmentmedium': 10, 'gallery': 5, 'verticalschool': 8, 'policeapartment': 8, 'hospital': 5}),
        'inner': ('highrise_residential',
                  {**each(FLATS, 12), 'policeoffice1': 1},
                  {'flatapartment': 25, 'flatlarge': 30, 'flatmedium': 30, 'apartmentmedium': 10, 'hospital': 3, 'hospitaldamaged': 3, 'verticalschool': 3}),
    },
    'east_asia': {
        'suburb': ('suburb_residential', {**each(HOUSES, 3), OWNED + 'house_east_asia_white': 10, OWNED + 'house_east_asia_grey': 10, OWNED + 'house_east_asia_timber': 10},
                   {'convenientstore': 10, 'residentiale': 10, 'residentialf': 10, 'residentialsurvivor': 6, 'policestation': 8, 'polyclinic': 8, 'communitycenter': 8}),
        'edge': ('suburb_residential', {**each(HOUSES, 3), OWNED + 'house_east_asia_white': 10, OWNED + 'house_east_asia_grey': 10, OWNED + 'house_east_asia_timber': 10, 'gasstation': 3},
                 {'workshop': 30, 'convenientstore': 10, 'gasstation': 6, 'residentiale': 6, 'residentialf': 6, 'residentialsurvivor': 6}),
        'rural': ('suburb_residential', {OWNED + 'farm_east_asia_farmhouse': 14, OWNED + 'farm_east_asia_rice_store': 8}, {'gasstation': 8, 'convenientstore': 8}),
        'core': ('highrise_office',
                 {**each(OFFICES, 10), **each(['hotela', 'hotelb', 'hotelc', 'hoteld'], 6), 'restaurantsushi': 6, 'policeoffice1': 3},
                 {'timbertower': 20, 'officethefirst': 15, 'verticalschool': 10, 'gallery': 5, 'courtyardofficetower': 8, 'sunkenclub': 6}),
        'inner': ('highrise_residential',
                  {**each(FLATS, 12), 'restaurantsushi': 10, 'premiumclothstore': 5, 'flowershop': 4},
                  {'flatapartment': 15, 'flatmedium': 10, 'apartmentmedium': 25, 'convenientstore': 15, 'hospital': 4, 'policeapartment': 4}),
        'shops': ('retail_district',
                  {'clothstore': 10, 'premiumclothstore': 10, 'fastfood': 5, 'flowershop': 10, 'hardwarestoreie': 6, 'restaurantsushi': 35},
                  {'cafe': 15, 'convenientstore': 40, 'terraceplaza': 10, 'gasstation': 6}),
    },
    'mediterranean': {
        'suburb': ('suburb_residential', {**each(HOUSES, 3), OWNED + 'house_mediterranean_white': 10, OWNED + 'house_mediterranean_cream': 10, OWNED + 'house_mediterranean_ochre': 8, OWNED + 'house_mediterranean_rose': 5},
                   {'residentiale': 12, 'residentialf': 12, 'cafe': 8, 'residentialsurvivor': 6, 'policestation': 8, 'polyclinic': 8, 'communitycenter': 8}),
        'edge': ('suburb_residential', {**each(HOUSES, 3), OWNED + 'house_mediterranean_white': 10, OWNED + 'house_mediterranean_cream': 10, OWNED + 'house_mediterranean_ochre': 8, OWNED + 'house_mediterranean_rose': 5, 'gasstation': 3},
                 {'workshop': 25, 'gasstation': 8, 'residentiale': 8, 'residentialf': 8, 'residentialsurvivor': 6}),
        'rural': ('suburb_residential', {OWNED + 'farm_mediterranean_farmhouse': 14, OWNED + 'farm_mediterranean_press_stable': 9}, {'gasstation': 8, 'cafe': 6}),
        'core': ('highrise_residential',
                 {**each(FLATS, 8), **each(['hotela', 'hotelb', 'hotelc', 'hoteld'], 10), 'officebank': 8, 'policeoffice1': 4, 'premiumclothstore': 6},
                 {'apartmentmedium': 20, 'gallery': 10, 'oasiscondo': 10, 'communitycenter': 8, 'policeapartment': 6, 'cafe': 10}),
        'shops': ('retail_district',
                  {'clothstore': 12, 'premiumclothstore': 10, 'fastfood': 5, 'flowershop': 15, 'hardwarestoreie': 5, 'restaurantsushi': 3, 'gasstation': 5},
                  {'cafe': 40, 'convenientstore': 15, 'terraceplaza': 25, 'gasstation': 8}),
    },
}

def ids(family, multi):
    """All rotations of a building that exist as files"""
    out = []
    if family.startswith('injury_fusion:'):
        name = family.split(':')[1]
        for turn in ('', '_90', '_180', '_270'):
            if os.path.exists(os.path.join(OWN, 'multibuildings' if multi else 'buildings', name + turn + '.json')):
                out.append(family + turn)
        return out or sys.exit('no such building: ' + family)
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

def write(name, spec, both):
    """Writes the style for built-up chunks and, if both, the one for open chunks (parks)"""
    district, singles, multis = spec
    style = json.load(open(os.path.join(SRC, 'citystyles', district + '.json')))
    style['selectors']['buildings'] = selector(singles, False)
    style['selectors']['multibuildings'] = selector(multis, True)
    roads = ROADS.get(name)
    if roads and os.path.isdir(os.path.join(OWN, 'parts')) and any(n.startswith('road_' + roads) for n in os.listdir(os.path.join(OWN, 'parts'))):
        part = 'injury_fusion:road_' + roads + '_'
        style['streetblocks']['parts'] = {k: [part + k] + ([part + k + '_2'] if k in ('straight', 'all') else []) for k in ('full', 'straight', 'end', 'bend', 't', 'none', 'all')}
    for end, chance, threshold in (('', 0.0, 8), ('_open', 1.0, 0))[:2 if both else 1]:
        style['parkblocks'] = {**style.get('parkblocks', {}), 'parkchance': chance, 'parkstreetthreshold': threshold}
        with open(os.path.join(OUT, name + end + '.json'), 'w', newline='\n') as f:
            json.dump(style, f, indent=1)
            f.write('\n')

os.makedirs(OUT, exist_ok=True)
for zone, spec in ZONES.items():
    write('zone_' + zone, spec, True)
for region in ('middle_east', 'nordic', 'east_asia', 'mediterranean'):
    # Every zone gets a file of its own, because the streets differ
    for zone, spec in {**ZONES, **REGIONS[region]}.items():
        write('zone_%s_%s' % (zone, region), spec, zone != 'old')
print('wrote', len(os.listdir(OUT)), 'city styles')
