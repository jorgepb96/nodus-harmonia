"""Adds traditional tunes, and easy versions of the ones that had none, to the library that is already built.
Nothing that is there changes.
    python3 -I extend_library.py pick  <PDMX.csv> <picked.json>          then unpack those files of mxl.tar.gz in <folder>
    node analyse.mjs <picked.json> <folder> <measured.json>
    python3 -I extend_library.py add <picked.json> <measured.json> <folder> <public/library>"""
import collections, csv, hashlib, html, json, math, os, re, shutil, sys, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from composers import BAD, LATE, norm
from more_popular import MORE
from popular import WORKS
csv.field_size_limit(10**9)
# Instruments that sound as written: clarinets, saxophones, trumpets and horns are left out.
CONCERT = {0, 1, 2, 3, 4, 5, 6, 7, 16, 19, 20, 21, 22, 23, 24, 25, 40, 41, 42, 45, 46, 48, 49, 52, 53, 54, 68, 72, 73, 74, 75, 78, 79, 105, 109, 110}
# The tune is old but these words may not be.
WORDLESS = {'foggydew', 'carrick', 'wellerman2', 'mananitas', 'leavingliv', 'crawdad', 'onsmoky'}
NOISE = re.compile(r"\([^)]*\)|\[[^\]]*\]|\b(easy|easier|very|simple|simplified|beginners?|facil|piano|solo|arr\w*\b.*|arranged by.*|version|melody|traditional|trad|folk ?song|nursery rhyme|sea shanty|shanty|for (piano|flute|violin|recorder|beginners).*|in [a-g]( flat| sharp|#|b)?( major| minor)?|v?\d+(\.\d+)?)\b|[\"“”*_]")
def plain(t): return re.sub(r'\s+', ' ', re.sub(r'\s*[-–—:|/,.]+\s*$|^\s*[-–—:|/,.]+\s*', '', re.sub(r'\s+', ' ', NOISE.sub(' ', t)).strip())).strip()
def pick(src, out):
    rows = []
    for r in csv.DictReader(open(src)):
        if (r['license_conflict'] != 'False' or r['subset:all_valid'] != 'True' or r['has_paywall'] == 'True' or r['is_draft'] == 'True' or r['is_official'] == 'True'): continue
        if r['license'] not in ('publicdomain', 'cc-zero') or not 20 <= int(r['n_notes']) <= 2500: continue
        tr = [int(x) for x in r['tracks'].split('-')]
        if len(tr) > 2 or (len(tr) == 2 and set(tr) != {0}) or not set(tr) <= CONCERT: continue
        g = lambda k: '' if r[k] == 'NA' else r[k].strip()
        title = g('title') or g('song_name'); t = norm(html.unescape(title)); full = norm(' | '.join((title, g('song_name'), g('subtitle'), g('artist_name'), g('composer_name'))))
        if not t or len(t) > 90 or BAD.search(full) or LATE.search(full): continue
        nr, rating = int(r['n_ratings']), float(r['rating'])
        if nr >= 3 and rating < 3.5: continue
        p = plain(t); w = next((w for w in MORE if w['re'].match(p) or w['re'].match(t)), None); old = None if w else next((x for x in WORKS if x['cat'] != 'classic' and x['re'].search(t)), None)
        if not w and not old: continue
        # Beside a known work only something new for a beginner is wanted.
        if old and (re.search(r'variation|medley|fantas|jazz|duet|harmony|descant|alto|tenor|bass\b|2nd|second', full) or len(p) > 45 or int(r['n_notes']) > 260): continue
        if w and (w['id'] in WORDLESS and r['has_lyrics'] == 'True' or re.search(r'harmony|descant|\balto|\btenor|\bbass\b|2nd|second part|medley', full)): continue
        rows.append(dict(path=r['mxl'][2:], sid=os.path.basename(r['metadata'])[:-5], title=title, credit=g('composer_name'), subtitle=g('subtitle'), user=g('artist_name'), license=r['license'], fav=int(r['n_favorites']), views=int(r['n_views']), rating=rating, n_ratings=nr, tracks=tr, work='pop:' + (w or old)['id'], new=bool(w)))
    json.dump(rows, open(out, 'w'), ensure_ascii=False); print(len(rows), 'picked for', len({r['work'] for r in rows if r['new']}), 'new works and', len({r['work'] for r in rows if not r['new']}), 'old ones')
def quality(r): return math.log10(1 + r['fav']) + 0.35 * math.log10(1 + r['views']) + (r['rating'] - 4) * (0.5 if r['n_ratings'] >= 3 else 0) + (1.2 if r['a']['hands'] == 2 else 0)
def grams(t, n=6): return {t[i:i + n] for i in range(len(t) - n + 1)}
def near(a, b): return len(a & b) / min(len(a), len(b)) if a and b else 0
def unmojibake(t):
    try: return t.encode('cp1252').decode('utf8') if re.search('[\u00c2-\u00f4][\u0080-\u00bf]', t) else t
    except UnicodeError: return t
def slug(t): return re.sub(r'[^a-z0-9]+', '-', norm(t)).strip('-')[:48]
def add(picked, measured, src, lib, meta):
    # The checks on rights are the same as for the rest of the library.
    text = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build_library.py')).read(); i = text.index('RIGHTS = '); j = text.index('# --- Checked by eye'); k = text.index('GUARD = '); env = dict(re=re, html=html, zipfile=zipfile); exec(text[k:text.index('\n', k)] + '\n' + text[i:j], env)
    rows, ana, cat, meta = json.load(open(picked)), json.load(open(measured)), json.load(open(f'{lib}/catalog.json')), json.load(open(meta)); drop = collections.Counter(); by = {}
    have = {v['id'] for w in cat['works'] for v in w['versions']}; works = {w['work']: w for w in cat['works'] if w.get('work')}; prints = set()
    for r in rows:
        f = os.path.basename(r['path']); a = ana.get(f) or {}; r['file'] = f
        if a.get('error') or not a: drop['engraver'] += 1; continue
        if a['seconds'] < 8 or a['seconds'] > 420 or a['notes'] < 20 or a['bars'] < 4 or a['notes'] / a['seconds'] > 25 or a['pages'] > 14: drop['length'] += 1; continue
        if a['hands'] == 1 and a['levelL']: drop['left only'] += 1; continue
        if a['low'] < 36 or a['high'] > 98: drop['range'] += 1; continue
        if a['sha256'][:16] in have or a['print'] in prints: drop['same notes'] += 1; continue
        if b'<sign>TAB' in b''.join(zipfile.ZipFile(f'{src}/{f}').read(n) for n in zipfile.ZipFile(f'{src}/{f}').namelist()): drop['tablature'] += 1; continue
        if not env['rights_ok'](f'{src}/{f}'): drop['rights notice'] += 1; continue
        if not r['new'] and (r['work'] not in works or a['level'] > 2 or min(v['level'] for v in works[r['work']]['versions']) <= 2): drop['nothing new'] += 1; continue
        prints.add(a['print']); r['a'] = a; r['g'] = grams(a['tune']); by.setdefault(r['work'], []).append(r)
    names = {'pop:' + w['id']: w for w in MORE}; used = {w['id'] for w in cat['works']}; total = 0; report = []
    for k, v in by.items():
        v.sort(key=lambda r: -quality(r)); kept = []
        # Several people wrote down the same tune: what most of them agree on is the tune.
        if len(v) >= 3:
            agree = {id(r): sum(near(r['g'], o['g']) > 0.3 for o in v) for r in v}; top = max(agree.values())
            if top >= 3: v = [r for r in v if agree[id(r)] > 1]
        for r in v:
            if any(near(r['g'], o['g']) > 0.85 and r['a']['hands'] == o['a']['hands'] for o in kept): drop['near-duplicate'] += 1; continue
            if r['a']['hands'] == 1 and sum(o['a']['hands'] == 1 for o in kept) >= 1: drop['more melodies'] += 1; continue
            if len(kept) >= (4 if r['new'] else 1): break
            kept.append(r)
        out = []
        for r in kept:
            a, raw = r['a'], open(f"{src}/{r['file']}", 'rb').read(); vid = a['sha256'][:16]; s = (meta.get(r['sid']) or {}).get('data', {}).get('score', {}); shutil.copyfile(f"{src}/{r['file']}", f'{lib}/scores/{vid}.mxl'); total += 1
            m = re.search(r"\barr(?:anged|angement)?\.?\s*(?:by|de|por|:)?\s*([A-Z][\w.'’-]+(?: [A-Z][\w.'’-]+){0,3})", f"{r['title']} | {r['credit']} | {r['subtitle']}")
            out.append(dict(id=vid, title=unmojibake(html.unescape(r['title']))[:90], by=re.sub(r'\s+', ' ', (s.get('user') or {}).get('name') or '')[:120] or 'MuseScore', url=s.get('url') or f"https://musescore.com/score/{r['sid']}", license='CC0-1.0' if r['license'] == 'cc-zero' else 'PDM-1.0', arranger=m.group(1) if m else '', size=len(raw), **{x: a[x] for x in ('level', 'levelR', 'levelL', 'seconds', 'bars', 'notes', 'hands', 'key', 'bpm', 'beats', 'unit', 'techniques', 'low', 'high')}))
        if k in works: works[k]['versions'] += out; continue
        n = names[k]; wid = slug(n['en']); q = 2
        while wid in used: wid = f"{slug(n['en'])}-{q}"; q += 1
        used.add(wid); cat['works'].append(dict(id=wid, es=n['es'], en=n['en'], genre=n['cat'], rank=round(min(0.8, quality(kept[0]) / 7), 3), versions=out, originEs=n['origin'][0], originEn=n['origin'][-1], work=k, incipit=kept[0]['a']['incipit'][:28])); report.append(f"{n['en']} [{', '.join(str(o['level']) + ('' if o['hands'] == 2 else 'm') for o in out)}] {len(v)}")
    cat['works'].sort(key=lambda w: -w['rank'])
    json.dump(cat, open(f'{lib}/catalog.json', 'w'), ensure_ascii=False, separators=(',', ':')); print(dict(drop)); print(len(report), 'new works,', total, 'new scores'); print('\n'.join(report))
{'pick': pick, 'add': add}[sys.argv[1]](*sys.argv[2:])
