"""Covers: portraits (Wikidata P18) and artworks from Wikimedia Commons, only public domain or CC0.
    python3 fetch_art.py <work folder>     then build_art.mjs turns them into covers"""
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from composers import COMPOSERS
UA = {'User-Agent': 'NodusHarmoniaBuild/0.1 (open-source piano app)'}
OUT = sys.argv[1]; os.makedirs(OUT + '/img', exist_ok=True)
FREE = re.compile(r'^(public domain|pd\b|pd-|cc0|no restrictions)', re.I)
LAST = [0.0]
def get(u, raw=False):
    """One request at a time, at least four seconds apart, waiting as long as the server asks."""
    for i in range(8):
        time.sleep(max(0, LAST[0] + 4 - time.time())); LAST[0] = time.time()
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60) as r:
                b = r.read()
            if raw: return b
            d = json.loads(b)
            if 'error' in d: err = RuntimeError(d['error'].get('code')); print('busy', err, flush=True); time.sleep(30 * (i + 1)); continue
            return d
        except urllib.error.HTTPError as e:
            err = e; print('wait', e.code, e.headers.get('Retry-After'), flush=True); time.sleep(min(300, int(e.headers.get('Retry-After') or 0) or 30 * (i + 1)))
        except Exception as e:
            err = e; time.sleep(5 * (i + 1))
    raise err
def api(host, **q): return get(f'https://{host}/w/api.php?' + urllib.parse.urlencode({**q, 'format': 'json', 'maxlag': 5}))
strip = lambda s: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', s or '')).strip()
def info(**q):
    out = []
    d = api('commons.wikimedia.org', action='query', prop='imageinfo', iiprop='url|extmetadata|size|mime', iiurlwidth=960, **q)
    for p in sorted(d.get('query', {}).get('pages', {}).values(), key=lambda p: p.get('index', 0)):
        if 'imageinfo' not in p: continue
        i = p['imageinfo'][0]; m = i['extmetadata']; v = lambda k: strip(m.get(k, {}).get('value', ''))
        out.append(dict(file=p['title'], page=i['descriptionurl'], thumb=i.get('thumburl'), w=i['width'], h=i['height'], mime=i['mime'],
            license=v('LicenseShortName'), artist=v('Artist')[:120], title=v('ObjectName')[:160], restrictions=v('Restrictions')))
    return out
ok = lambda x: x['thumb'] and FREE.search(x['license']) and x['mime'] in ('image/jpeg', 'image/png', 'image/tiff') and min(x['w'], x['h']) >= 380 and 0.45 < x['w'] / x['h'] < 2.4
res = json.load(open(OUT + '/art.json')) if os.path.exists(OUT + '/art.json') else {}
def save(key, x, uses):
    b = get(x['thumb'], raw=True); fn = re.sub(r'[^a-z0-9]+', '-', key.lower()) + '.img'
    open(f'{OUT}/img/{fn}', 'wb').write(b); res[key] = {**x, 'uses': uses, 'img': fn}; json.dump(res, open(OUT + '/art.json', 'w'), ensure_ascii=False, indent=1)
# All portraits in a single question to Wikidata: same name, same year of death.
todo = [(n, d) for n, b, d, _ in COMPOSERS if 'c-' + n not in res]
if todo:
    # The article's own picture: fifty titles per question.
    ALIAS = {'John Field': 'John Field (composer)', 'Tekla Bądarzewska': 'Tekla Bądarzewska-Baranowska', 'Scott Hayden': 'Scott Hayden (composer)', 'James Scott': 'James Scott (composer)',
             'Mikalojus Čiurlionis': 'Mikalojus Konstantinas Čiurlionis', 'Johann Friedrich Burgmüller': 'Friedrich Burgmüller', 'Franz Xaver Gruber': 'Franz Xaver Gruber', 'George Gershwin': 'George Gershwin',
             'Christian Petzold': 'Christian Petzold (composer)', 'Louis Köhler': 'Louis Köhler', 'Georg Friedrich Händel': 'George Frideric Handel', 'Johann Krieger': 'Johann Krieger', 'Nathaniel Dett': 'R. Nathaniel Dett'}
    want, back = {}, {}
    for k in range(0, len(todo), 50):
        t = [ALIAS.get(n, n) for n, _ in todo[k:k + 50]]
        d = api('en.wikipedia.org', action='query', titles='|'.join(t), redirects=1, prop='pageimages', piprop='name', pilimit=50, pilicense='free')['query']
        chain = {x['from']: x['to'] for x in d.get('normalized', []) + d.get('redirects', [])}
        pic = {p['title']: p.get('pageimage') for p in d['pages'].values()}
        for (n, _), q in zip(todo[k:k + 50], t):
            while q in chain: q = chain[q]
            want[n] = pic.get(q)
    print('no portrait:', [n for n, f in want.items() if not f], flush=True)
    files = [f for f in want.values() if f]; got = {}
    for k in range(0, len(files), 40):
        for x in info(titles='|'.join('File:' + f for f in files[k:k + 40])): got[x['file'].replace('_', ' ')] = x
    for n, f in want.items():
        x = got.get('File:' + f.replace('_', ' ')) if f else None
        if x and ok(x): save('c-' + n, x, ['composer:' + n])
        elif f: print('not free or small', n, x and (x['license'], x['mime'], x['w'], x['h']))
# Artworks: the picture of their own article. Nothing is searched for, so nothing arrives by accident.
rows = [l.strip().split('|') for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'art.txt')) if l.strip() and l[0] != '#']
titles = sorted({t for i, q, _ in rows if 'a-' + i not in res for t in re.split(r';(?! )', q)}); pic, got = {}, {}
for k in range(0, len(titles), 50):
    t = titles[k:k + 50]; d = api('en.wikipedia.org', action='query', titles='|'.join(t), redirects=1, prop='pageimages', piprop='name', pilimit=50, pilicense='free')['query']
    chain = {x['from']: x['to'] for x in d.get('normalized', []) + d.get('redirects', [])}; by = {p['title']: p.get('pageimage') for p in d['pages'].values()}
    for q in t:
        e = q
        while e in chain: e = chain[e]
        pic[q] = by.get(e)
files = sorted({f for f in pic.values() if f})
for k in range(0, len(files), 40):
    for x in info(titles='|'.join('File:' + f for f in files[k:k + 40])): got[x['file'].replace('_', ' ')] = x
for i, q, uses in rows:
    if 'a-' + i in res: continue
    x = next((got['File:' + pic[t].replace('_', ' ')] for t in re.split(r';(?! )', q) if pic.get(t) and ok(got.get('File:' + pic[t].replace('_', ' '), {'thumb': None}))), None)
    if not x: print('no art', i, [(t, pic.get(t)) for t in re.split(r';(?! )', q)], flush=True); continue
    try: save('a-' + i, x, uses.split(','))
    except Exception as ex: print('fail', i, ex, flush=True)
print('done', len(res))
