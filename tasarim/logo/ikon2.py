import sys, json
sys.argv=[sys.argv[0]]+sys.argv[1:]
from dy2 import dy, f
def ikon48(prm, renk='#9CCEF0', zem='#1E2B4D'):
    p, bb = dy(**prm)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="11" fill="{zem}"/>'
            + ''.join(f'<path d="{d}" fill="{renk}"/>' for d in p) + '</svg>'), bb
V = json.load(open('ikon.json'))
for ad, prm in V.items():
    s, bb = ikon48(prm); open(f'{ad}.svg','w').write(s); print(ad, [round(x,1) for x in bb])
