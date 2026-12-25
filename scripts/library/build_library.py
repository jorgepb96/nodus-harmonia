"""Turns the checked candidates into the library that ships with the app.
    python3 -I build_library.py <corpus folder> <public/library>"""
import collections, hashlib, html, json, os, re, shutil, sys, unicodedata, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from composers import COMPOSERS, find, norm
from classics import CLASSICS
from popular import WORKS
SRC, OUT = sys.argv[1:3]
cands = json.load(open(f'{SRC}/candidates.json')); meta = json.load(open(f'{SRC}/meta.json')); ana = json.load(open(f'{SRC}/{sys.argv[3] if len(sys.argv) > 3 else "analysis.json"}'))
DIED = {n: d for n, b, d, _ in COMPOSERS}
drop = collections.Counter()

# --- What the files say about their own rights
RIGHTS = re.compile(r'<rights[^>]*>(.*?)</rights>', re.S); WORDS = re.compile(r'<(?:credit-words|words)[^>]*>(.*?)</(?:credit-words|words)>', re.S)
def rights_ok(path):
    """False when the score itself carries a notice that contradicts the public-domain mark."""
    try:
        z = zipfile.ZipFile(path); x = ''.join(z.read(n).decode('utf8', 'replace') for n in z.namelist() if n.endswith(('.xml', '.musicxml')) and 'META-INF' not in n)
    except Exception: return False
    t = ' | '.join(html.unescape(s) for s in RIGHTS.findall(x) + WORDS.findall(x)).lower()
    if GUARD.search(t): return False
    if re.search(r'all rights reserved|todos los derechos|tous droits|alle rechte|do not (copy|distribut)|not for (sale|commercial)|non.?commercial|by-nc|cc.?by|share.?alike', t): return False
    free = re.search(r'public domain|dominio publico|dominio público|cc0|creative commons zero|no copyright|copyright free|copyleft|domaine public', t)
    return bool(free or not re.search(r'©|\(c\) ?\d{4}|copyright', t))

# --- Checked by eye: titles that are something else than the work they were filed under.
def unmojibake(t):
    """UTF-8 read as Latin-1 somewhere on its way."""
    try: return t.encode('latin1').decode('utf8') if re.search('[\u00c2-\u00f4][\u0080-\u00bf]', t) else t
    except UnicodeError: return t
LATEX = {r"\'E": 'É', r"\'e": 'é', r'\"a': 'ä', r'\"o': 'ö', r'\"u': 'ü', r'\"A': 'Ä', r'\ss': 'ß', '{': '', '}': ''}
def fix_text(t):
    t = unmojibake(t)
    for a, b in LATEX.items(): t = t.replace(a, b)
    return re.sub(r'\s*,{2,}.*$', '', re.sub(r'[\u0600-\u06ff].*$', '', t)).strip() or t
DENY = re.compile(r"""motley|winston|guaraldi|kowalchyk|alan walker|symphony of destruction|aggravatin|distant worlds|himno atl|sous les draps|josu elberdin|labeaga|peio 0|summer rain|est[áa]s aqu|inspiration from|ellipsis|consecutive perfect|langbein|\btutorial|10 minutos|ticaem|harmonic exercises|nighthawks|sonata coda|\[id 1|salmo 22|stride stately|theme by bach|arrangement nach chopin|sonanta|update scherzo|j\. johnson|retro ?grad|retrograde|1st movement retro|inverted|inversion|upside|majorized|^primavera$|astoria lass|measured obsession|satisfaction|transported|short and sweet|tis women|masculinidad|handel with care|good man of cambridge|bithday lullaby|jacko|happy home|hey ho! my bonnie|kisses the|petites folies|follies|made it makes|burdens i bear|work it makes|song of the birds on wing|polonaise op.?3 - edits|shenandoah (falls|waltz)|yankee doodle dandy|barretts|bellerby|^rousseau:|peter cole|outlander|modern v|elberdin|not played|only part of|1 expozice|a part of:|designing woman|february flower|musescore|\bbmw\b|clockwork orange|sad christmas|swallowtail reel|follia sean|mwyn susanna|drunken sailor's hornpipe|beautiful brown eyes|alicem?$|warschauer|akmigone|blanca""", re.I)
MOVE = [('Johann Sebastian Bach:wtc846', r'bwv 9[23]\d|little prelude|bwv 564|toccata, adag'), ('Claude Debussy:clair', 'terrasse'), ('Frédéric Chopin:pre2820', 'opus 45'), ('Franz Liszt:conso3', r'consolations i\.'),
        ('Johann Sebastian Bach:min114', r'anh\.? ?116|major and g minor'), ('Wolfgang Amadeus Mozart:minf', r'\bk1d|\bk[45]\b'), ('Pyotr Ilyich Tchaikovsky:nutmarch', 'spanish dance|russian dance'), ('Ludwig van Beethoven:ming2', 'sonata'),
        ('Georg Friedrich Händel:hornp', 'minuet'), ('Gioachino Rossini:tell', 'green hills'), ('Sergei Rachmaninoff:prg', 'concerto'), ('Wolfgang Amadeus Mozart:minf', 'minuet$'), ('Wolfgang Amadeus Mozart:papageno', 'andante|fowler')]
GUARD = re.compile(r'kowalchyk|jarrod radnich|hal leonard|alfred (music|publishing)|bastien|faber piano|einaudi|yiruma|tiersen|disney|warner|sony/atv|emi music|universal music|ascap|\bbmi\b|used by permission|international copyright', re.I)

# --- Readable titles
JUNK = re.compile(r"\((?:[^()]*\b(?:piano|solo|easy|simplified|version|arr\w*|intermediate|beginner|fingered|fingering|edit\w*|original|slow|full|complete|hd|with notes?|letters?)\b[^()]*)\)|\[[^\]]*\]|\b(?:for |f[uü]r |pour |para )?(?:solo )?piano ?(?:solo|version|arrangement|arr\.?|transcription|sheet music)?\b(?! (?:sonata|concerto|trio))|\b(?:easy|simplified|very easy|beginner|intermediate|advanced)(?: piano)?(?: version)?\b|\bsheet music\b|\barr(?:anged)?\.? (?:by |for )?.*$|\btranscri(?:bed|ption).*$|\bJ[A-Z]{1,3}\.? ?\d+\.\d+.*$|\bAMR\.? ?\d+.*|\b[A-Z][a-z]+\.\d{3,4}\.?$", re.I)
def clean(title, composer):
    t = html.unescape(unicodedata.normalize('NFC', title)); t = re.sub(r'[_\u200b\U0001F000-\U0001FAFF\u2600-\u27ff]+', ' ', t)
    t = JUNK.sub(' ', t)
    if composer:
        last = re.escape(composer.split()[-1]); names = [re.escape(composer)] + [r"(?:[A-Z][\w.'’]*[ .-]*){0,4}" + last]
        plain = norm(composer).split()[-1]
        for n in names + [r"(?:[A-Z][\w.'’]*[ .-]*){0,4}" + plain.capitalize()]:
            t = re.sub(rf"(?:^\s*{n}(?:'s|s'|’s)?\s*(?:\(?\d{{4}}\s*-\s*\d{{4}}\)?)?\s*[:,–—-]*\s+)|(?:[\s,–—:-]*(?:\bby\b|\bde\b|\bvon\b|[-–—:,(])\s*{n}\)?\s*$)", ' ', t, flags=re.I)
    t = re.sub(r'\(\s*\)|\(?\b1[5-9]\d\d ?[-–] ?1[6-9]\d\d\)?', ' ', t); t = re.sub(r'\s+', ' ', t).strip(' -–—:,.;/|')
    t = re.sub(r'^(?:in|by|of) (?=[A-G]\b)', '', t)
    if t.isupper() and len(t) > 4: t = t.title()
    return t[:1].upper() + t[1:]

def tidy_credit(s):
    s = re.sub(r'\s+', ' ', html.unescape(s or '')).strip(); return s[:120]
VERSION_WORDS = [('easy', r'\beasy|facil|facile|simpl|beginner|principiante|leicht|einfach'), ('jazz', r'\bjazz|swing\b|boogie|ragtime version|blues'), ('fingered', r'finger'), ('var', r'variation|variacion')]

# Their own timing contradicts itself: some notes come before the ones they follow.
BROKEN = {'1f1da18fdc00d048', 'c2f72f64fd21ea8d'}
rows = []
for c in cands:
    f = os.path.basename(c['path']); a = ana.get(f)
    if not a: drop['no analysis'] += 1; continue
    if a.get('sha256', '')[:16] in BROKEN: drop['broken timing'] += 1; continue
    if a.get('error'): drop['engraver: ' + a['error'][:20]] += 1; continue
    s = meta[c['sid']]['data']['score']; title = fix_text(html.unescape(s.get('title') or c['title']))
    if DENY.search(title) or DENY.search(norm(title)): drop['not the work'] += 1; continue
    if any(c['work'] == k and re.search(p, norm(title)) for k, p in MOVE): c = {**c, 'work': '', 'cat': '', 'es': '', 'en': ''}
    if a['seconds'] < 8 or a['seconds'] > 1500 or a['notes'] < 24 or a['bars'] < 4 or a['notes'] / a['seconds'] > 45: drop['length'] += 1; continue
    if a['pages'] > 60: drop['too long'] += 1; continue
    if a['hands'] == 1 and a['levelL']: drop['left only'] += 1; continue
    if not rights_ok(f'{SRC}/x/{f}'): drop['rights notice'] += 1; continue
    u = s.get('user') or {}
    rows.append({**c, 'a': a, 'file': f, 'title': title, 'user': tidy_credit(fix_text(u.get('name') or '')), 'url': s.get('url') or f"https://musescore.com/score/{c['sid']}", 'year': s.get('date_created')})

def quality(r):
    import math
    q = math.log10(1 + r['fav']) + 0.35 * math.log10(1 + r['views']) + (r['rating'] - 4) * (0.5 if r['n_ratings'] >= 3 else 0)
    return q + (0.9 if r['a']['hands'] == 2 else 0) + (0.2 if r['a']['notes'] > 100 else 0)
rows.sort(key=lambda r: -quality(r))

def grams(t, n=6): return {t[i:i + n] for i in range(len(t) - n + 1)}
for r in rows: r['g'] = grams(r['a']['tune']); r['g0'] = grams(r['a']['tune'][:60], 5)
def near(a, b):
    if not a or not b: return 0
    return len(a & b) / min(len(a), len(b))

# --- 1. The same music twice is one score: keep the best.
seen, uniq = {}, []
for r in rows:
    if r['a']['print'] in seen: drop['same notes'] += 1; continue
    seen[r['a']['print']] = r; uniq.append(r)
rows = uniq
# --- 2. Works: named ones, then catalogue number, then title; the tune joins what the titles do not.
def key_of(r):
    if r['work']: return r['work']
    t = norm(clean(r['title'], r['composer'])); t = re.sub(r"[^a-z0-9]+", ' ', t).strip()
    t = re.sub(r'^(the|la|le|el|der|die|das|an|a) ', '', t)
    return f"{r['composer']}~{t}"
works = collections.OrderedDict()
for r in rows: works.setdefault(key_of(r), []).append(r)
byc = collections.defaultdict(list)
for k, v in works.items(): byc[v[0].get('composer', '')].append(k)
alias = {}
for comp, ks in byc.items():
    for i, k in enumerate(ks):
        if '~' not in k: continue
        best, bs = None, 0
        for j in (ks if len(ks) < 900 else ks[:i]):
            if j == k or j in alias: continue
            if '~' in j and ks.index(j) > i: continue
            s = max(min(near(a['g0'], b['g0']), 1) for a in works[k][:3] for b in works[j][:4])
            if s > bs: best, bs = j, s
        if bs >= 0.62 and best: alias[k] = best
for k, j in alias.items():
    while j in alias: j = alias[j]
    if j != k: works[j] += works.pop(k)
# --- 3. Inside a work: nearly the same notes, whatever the key, are still one version.
final = []
for k, v in works.items():
    v.sort(key=lambda r: -quality(r)); kept = []
    named = '~' not in k
    for r in v:
        full = r['a']['hands'] == 2; dup = False
        for o in kept:
            s = near(r['g'], o['g']); size = min(r['a']['notes'], o['a']['notes']) / max(r['a']['notes'], o['a']['notes'])
            if s > 0.9 and size > 0.86 and r['a']['hands'] == o['a']['hands']: dup = True
            # A bare melody adds nothing beside another bare melody of the same tune.
            if not full and o['a']['hands'] == 1 and s > 0.45: dup = True
        if dup: drop['near-duplicate'] += 1; continue
        melodies = sum(1 for o in kept if o['a']['hands'] == 1)
        if not full and (melodies >= (2 if named else 1)): drop['more melodies'] += 1; continue
        if len(kept) >= 7: drop['over seven versions'] += 1; continue
        kept.append(r)
    if kept: final.append((k, kept))

# --- What reading the whole list decided: out, the same as another, or under its right name.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from titles import EDIT, TUNES, FIX, tidy, spanish
LIFE = {r['composer']: (r['born'], r['died']) for r in rows if r.get('composer')}
by = {k: v for k, v in final}; order = [k for k, _ in final]; NAME = {}; later = []
for k in list(order):
    if '~' not in k: continue
    r0 = by[k][0]; comp = r0['composer']; t = clean(r0['title'], comp) or r0['title']; e = EDIT.get((t, comp.split()[-1]), t)
    # The table's titles win over whatever an accent or a space did to the key.
    if e is None or (all(r['a']['hands'] == 1 for r in by[k]) and t not in TUNES): drop['by hand'] += 1; order.remove(k); continue
    if isinstance(e, tuple): e, comp = e; [r.update(composer=comp, born=LIFE[comp][0], died=LIFE[comp][1]) for r in by[k]]
    if e == '=dup': drop['by hand'] += 1; order.remove(k); continue
    if e.startswith('='): later.append((k, e[1:])); continue
    NAME[k] = tidy(FIX.get(t, e), comp) or t
for k, to in later:
    if to.startswith('merge:'): to = next((o for o in order if o in NAME and re.sub(r'[^a-z0-9]+', '-', norm(by[o][0]['composer'].split()[-1] + ' ' + NAME[o])).strip('-') == to[6:]), None)
    order.remove(k)
    if to in by: by[to] = (by[to] + by[k])[:7]
    else: raise SystemExit(f'nothing to join {k} with: {to}')
# Two titles that read the same once tidied are one work.
same = {}
for k in list(order):
    if k not in NAME: continue
    q = (by[k][0]['composer'], re.sub(r'[^a-z0-9]+', '', norm(NAME[k])))
    if q in same and len(q[1]) > 12: by[same[q]] = (by[same[q]] + by[k])[:7]; order.remove(k); drop['joined by title'] += 1
    else: same.setdefault(q, k)
final = [(k, by[k]) for k in order]
# --- 4. A composer whose tunes are only melodies: a dozen is a sample, two hundred a flood.
lone = collections.Counter(); keep = []
final.sort(key=lambda kv: -quality(kv[1][0]))
for k, v in final:
    if '~' in k and all(r['a']['hands'] == 1 for r in v):
        lone[v[0]['composer']] += 1
        if lone[v[0]['composer']] > 10: drop['more tunes of one composer'] += 1; continue
    keep.append((k, v))
final = keep

# --- The catalogue
BYPOP = {'pop:' + w['id']: w for w in WORKS}; GENRES = ('classic', 'xmas', 'folk', 'kids', 'spiritual', 'anthem', 'world', 'ragtime')
CATNO = re.compile(r"\b(?:op(?:us)?\.? ?\d+[a-z]?(?:[ ,/-]*(?:no?|nr|n[ºo°])\.? ?\d+)?|bwv ?(?:anh\.? ?)?\d+[a-z]?|hwv ?\d+|kv?\.? ?\d+[a-z]?\b|rv ?\d+|hob\.? ?[xvi]*[:/. ]\d+|woo ?\d+|d\. ?\d{2,3})", re.I)
def slug(t): return re.sub(r'[^a-z0-9]+', '-', norm(t)).strip('-')[:48]
def facts(r):
    a = r['a']; return {x: a[x] for x in ('level', 'levelR', 'levelL', 'seconds', 'bars', 'notes', 'hands', 'key', 'bpm', 'beats', 'unit', 'techniques', 'low', 'high')}
def grown(r):
    """An upload whose own words say who arranged it."""
    m = re.search(r'\barr(?:anged|angement)?\.?\s*(?:by|de|por|:)?\s*([A-Z][\w.\'’-]+(?: [A-Z][\w.\'’-]+){0,3})', f"{r['title']} | {r['credit']} | {r['subtitle']}"); return m.group(1) if m else ''
os.makedirs(f'{OUT}/scores', exist_ok=True)
for f in os.listdir(f'{OUT}/scores'): os.remove(f'{OUT}/scores/{f}')
NAMES = {}
for r in rows:
    if r.get('es') and r['work']: NAMES.setdefault(r['work'], r)
used, out, qs = set(), [], [quality(v[0]) for _, v in final]; top = max(qs)
for k, v in final:
    r0 = v[0]; named = '~' not in k; pop = BYPOP.get(k); comp = r0.get('composer', '')
    if named:
        # A score moved here by hand carries no names of its own: any sibling has them.
        n0 = next((r for r in v if r.get('es')), None) or NAMES.get(k)
        if not n0: raise SystemExit(f'no names for {k}')
        es, en, cat = n0['es'], n0['en'], n0.get('cat') or ''
    else:
        en = NAME[k]; es = spanish(en); m = CATNO.search(' | '.join((r0['title'], r0['subtitle']))); cat = m.group(0) if m else ''
        if len(es) < 3 or re.fullmatch(r'[\W\d]+', es): drop['no title'] += 1; continue
    wid = slug(f"{comp.split()[-1] if comp else ''} {en if named else es}") or slug(k); n = 2
    while wid in used: wid = re.sub(r'-\d+$', '', wid) + f'-{n}'; n += 1
    used.add(wid)
    w = dict(id=wid, es=es, en=en, genre=(pop or {}).get('cat') or r0.get('genre') or 'classic', rank=round(quality(r0) / top, 3), versions=[])
    if w['genre'] not in GENRES: raise SystemExit(f"genre {w['genre']}")
    if comp: w |= dict(composer=comp, born=r0['born'], died=r0['died'])
    if pop:
        o = pop['origin']; w |= dict(originEs=o[0], originEn=o[-1])
    if cat and norm(cat) not in norm(es): w['cat'] = cat
    w['work'] = k if named else ''
    for r in v:
        src = open(f"{SRC}/x/{r['file']}", 'rb').read(); vid = r['a']['sha256'][:16]
        shutil.copyfile(f"{SRC}/x/{r['file']}", f'{OUT}/scores/{vid}.mxl')
        name = re.sub(r'\s*\bTHIS ONE\b!*|!{2,}', '', clean(r['title'], comp) or r['title']).strip()
        w['versions'].append(dict(id=vid, title=name[:90], by=r['user'] if r['user'] and norm(r['user']) != norm(r.get('composer') or '') else 'MuseScore', url=r['url'], license='CC0-1.0' if r['license'] == 'cc-zero' else 'PDM-1.0', arranger=grown(r), size=len(src), **facts(r)))
    w['incipit'] = r0['a']['incipit'][:28]
    out.append(w)
cat = dict(version=1, source='PDMX (Zenodo 15571083, CC BY 4.0)', works=out)
json.dump(cat, open(f'{OUT}/catalog.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(dict(drop)); print(len(out), 'works', sum(len(w['versions']) for w in out), 'scores', round(sum(v['size'] for w in out for v in w['versions']) / 1e6, 1), 'MB')
print(sorted(collections.Counter(w['versions'][0]['level'] for w in out).items()), collections.Counter(w['genre'] for w in out))
