import json, os, sys, urllib.request, concurrent.futures as cf

BASE = os.path.dirname(os.path.abspath(__file__))
UA = {'User-Agent': 'itomori-build'}

def api(path):
    req = urllib.request.Request('https://api.polyhaven.com/' + path, headers=UA)
    return json.load(urllib.request.urlopen(req, timeout=60))

def get(url, dest):
    if os.path.exists(dest) and os.path.getsize(dest) > 0:
        return 0
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=600) as r, open(dest + '.part', 'wb') as f:
                while True:
                    chunk = r.read(1 << 20)
                    if not chunk:
                        break
                    f.write(chunk)
            os.replace(dest + '.part', dest)
            return os.path.getsize(dest)
        except Exception as e:
            err = e
    print('FAILED', url, err, flush=True)
    return 0

def texture_jobs(aid, res):
    d = api('files/' + aid)
    jobs = []
    for key, short in (('Diffuse', 'diff'), ('nor_gl', 'nor'), ('arm', 'arm'), ('Rough', 'rough'), ('Displacement', 'disp')):
        e = d.get(key, {}).get(res, {}).get('jpg')
        if e:
            jobs.append((e['url'], os.path.join(BASE, 'textures', aid, short + '.jpg')))
    return jobs

def model_jobs(aid, res):
    d = api('files/' + aid)
    g = d['gltf'][res]['gltf']
    jobs = [(g['url'], os.path.join(BASE, 'models', aid, os.path.basename(g['url'])))]
    for rel, e in g.get('include', {}).items():
        jobs.append((e['url'], os.path.join(BASE, 'models', aid, rel)))
    return jobs

TEX_2K = ['forrest_ground_01', 'forest_ground_04', 'brown_mud_leaves_01', 'leafy_grass', 'aerial_grass_rock', 'rocky_terrain_02',
          'lichen_rock', 'mossy_rock', 'rock_face', 'river_small_rocks', 'coast_sand_rocks_02']
TEX_1K = ['grey_roof_01', 'roof_09', 'ceramic_roof_01', 'corrugated_iron_02', 'beige_wall_001', 'white_plaster_rough_01',
          'grey_plaster_02', 'japanese_wooden_wall', 'dark_wooden_planks', 'asphalt_02', 'gravel_road', 'brown_mud_02',
          'dry_mud_field_001', 'farm_furrows']
MODELS = ['jacaranda_tree', 'fir_sapling', 'pine_sapling_small', 'island_tree_02', 'shrub_02', 'modular_electricity_poles']

jobs = []
for a in TEX_2K:
    jobs += texture_jobs(a, '2k')
for a in TEX_1K:
    jobs += texture_jobs(a, '1k')
for a in MODELS:
    jobs += model_jobs(a, '1k')
print('jobs', len(jobs), flush=True)
total = 0
with cf.ThreadPoolExecutor(6) as ex:
    for n in ex.map(lambda j: get(*j), jobs):
        total += n
print('downloaded bytes', total, flush=True)
