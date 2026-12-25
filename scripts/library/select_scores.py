"""Pick piano candidates from the PDMX catalogue (see docs/repertoire.md).

    python3 -I select_scores.py PDMX.csv candidates.json
"""
import csv, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from composers import BAD, LATE, find, norm
from classics import CLASSICS
from popular import WORKS

csv.field_size_limit(10**9)
CAT = re.compile(r'\b(op(?:us)?\.? ?(?:posth\.?)?\d+[a-z]?|bwv ?(?:anh\.? ?)?\d+[a-z]?|hwv ?\d+|kv?\.? ?\d+|rv ?\d+|hob\.? ?x?v?i*[:/ ]\d+|woo ?\d+|d\.? ?\d{2,3}|s\.? ?\d{3}|z\.? ?\d{3}|l\.? ?\d{2,3})\b')
NUM = re.compile(r"\b(?:no?|nr|num|n[ºo°])?\.? ?#?(\d{1,3})\b")
# Family names that are also ordinary words: only trusted in the composer field.
WEAK = {'Daniel Gottlob Türk', 'Niels Gade', 'Jean-Jacques Rousseau', 'Tom Turpin', 'Theodor Oesten', 'Robert Burns',
        'John Newton', 'Lowell Mason', 'Sarah Flower Adams', 'Antonio Soler', 'Ernesto Nazareth', 'Charles Gounod',
        'Alessandro Marcello', 'Stephen Foster', 'Jeremiah Clarke', 'Gustav Lange', 'Johann Krieger', 'James Scott'}
HYMN = re.compile(r"\b(lord|jesus|god|saviou?r|holy|psalm|hymn|christ|praise|satb|ssa|ttbb|choir|coro\b|alto|soprano|tenor|bass(oon|line)?|violin|viola|cello|flute|oboe|clarinet|trumpet|horn|tuba|sax|accordion|guitar|harp|organ|vocal|marching|band|lead ?sheet|chords?|reh\.?|mov\.i|cmc|dmd|ama|\[\w{2,4}\]|capo|strings?|brass|orchestra)\b")

def main(src, out):
    rows = []
    for r in csv.DictReader(open(src)):
        if (r['license_conflict'] != 'False' or r['subset:all_valid'] != 'True' or r['has_paywall'] == 'True'
                or r['is_draft'] == 'True' or r['is_official'] == 'True'): continue
        if r['license'] not in ('publicdomain', 'cc-zero'): continue
        if set(r['tracks'].split('-')) != {'0'} or int(r['n_tracks']) > 2 or int(r['n_notes']) < 24: continue
        g = lambda k: '' if r[k] == 'NA' else r[k].strip()
        title = g('title') or g('song_name'); t = norm(title)
        full = norm(' | '.join((title, g('song_name'), g('subtitle'), g('artist_name')))); cn = norm(g('composer_name'))
        if not t or BAD.search(full) or BAD.search(cn) or LATE.search(full + ' ' + cn): continue
        fav, rating, nr = int(r['n_favorites']), float(r['rating']), int(r['n_ratings'])
        if nr >= 3 and rating < 3.5: continue
        base = dict(path=r['mxl'][2:], sid=os.path.basename(r['metadata'])[:-5], title=title, subtitle=g('subtitle'),
                    credit=g('composer_name'), license=r['license'], fav=fav, rating=rating, n_ratings=nr,
                    views=int(r['n_views']), dur=float(r['song_length.seconds']), lyrics=r['has_lyrics'] == 'True')
        c = find(cn) if cn else None
        byfield = bool(c)
        if not c: c = find(full)
        if c and not byfield and (c[0] in WEAK or (cn and not re.search(r'trad|anon|arr|piano', cn))): c = None
        if c and re.search(r'adagio', t) and 'Albinoni' in c[0]: continue
        # Popular tunes first: they win over the composer's shelf.
        w = next((w for w in WORKS if w['re'].search(t)), None)
        if w and w['cat'] == 'classic': w = None
        if w and c and c[0] in CLASSICS and any(k['re'].search(t) and k['id'] not in ('largo',) for k in CLASSICS[c[0]]) and w['cat'] not in ('ragtime', 'xmas', 'anthem'): w = None
        if w and w['id'] == 'carolbells' and base['lyrics']: continue
        if w:
            if len(t) > 90: continue
            rows.append({**base, 'work': 'pop:' + w['id'], 'es': w['es'], 'en': w['en'], 'origin': w['origin'], 'genre': w['cat'], 'cat': ''}); continue
        if not c: continue
        k = next((k for k in CLASSICS.get(c[0], []) if k['re'].search(t) or (not k['re'].search(t) and k['re'].search(norm(g('subtitle'))))), None)
        base |= dict(composer=c[0], born=c[1], died=c[2])
        if k:
            rows.append({**base, 'work': f"{c[0]}:{k['id']}", 'es': k['es'], 'en': k['en'], 'cat': k['cat'], 'genre': 'classic'}); continue
        if HYMN.search(t): continue
        m = CAT.search(full)
        if not m and fav < 3 and not (c[2] < 1800 and byfield) and not (byfield and fav >= 1): continue
        rows.append({**base, 'work': '', 'cat': m.group(1) if m else '', 'genre': 'classic'})
    json.dump(rows, open(out, 'w'), ensure_ascii=False, indent=0)
    print(len(rows), 'candidates,', len({r['work'] for r in rows}), 'named works')
main(*sys.argv[1:3])
