import math, json, sys
def f(v): return ('%.2f' % v).rstrip('0').rstrip('.')
def P(p): return f'{f(p[0])},{f(p[1])}'
def add(a,b,s=1): return (a[0]+s*b[0], a[1]+s*b[1])
def kes(p1,d1,p2,d2):
    # p1+u*d1 = p2+v*d2
    det = d1[0]*(-d2[1]) - d1[1]*(-d2[0])
    rx, ry = p2[0]-p1[0], p2[1]-p1[1]
    u = (rx*(-d2[1]) - ry*(-d2[0]))/det
    return (p1[0]+u*d1[0], p1[1]+u*d1[1])
def unit(x,y):
    L = math.hypot(x,y); return (x/L, y/L)

def dy(t=18, top=6, xl=4, xa=58, R=16, k=1.0, yJ=56, k2=1.0, sw=None, yb=95, bc=None,
       lx=13, ly=None, yB=94, xb=50, r2=14, kl=None, g=5, solKesim=None):
    sw = sw or t
    kl = kl if kl is not None else k
    bc = bc if bc is not None else k2
    ly = ly if ly is not None else top + t + 0.8*t
    d = unit(1, k); n = (d[1], -d[0])             # n: dış (sağ üst) normal
    C = (xa, top + t/2 + R)
    O1 = add(C, n, R + t/2); I1 = add(C, n, R - t/2); M1 = add(C, n, R)
    # eklem: ana orta çizgi y=yJ
    X = (M1[0] + (yJ - M1[1])/k, yJ)
    sL = X[0] - sw/2; sR = sL + sw
    a = unit(-1, k2); w2 = t*math.sqrt(1+k2*k2)/k2
    axc = X[0] + (yJ - top)/k2                    # kol orta çizgisinin üst kesimdeki x'i
    AL = (axc - w2/2, top); AR = (axc + w2/2, top)
    N = kes(O1, d, AL, a)                         # çatal dibi
    S1 = kes(I1, d, (sL, 0), (0, 1))
    S2 = kes(AR, a, (sR, 0), (0, 1))
    BL = (sL, yb); BR = (sR, yb - sw*bc)
    sk = solKesim if solKesim else k
    ana = (f'M{P((xl,top))} H{f(xa)} A{f(R+t/2)} {f(R+t/2)} 0 0 1 {P(O1)} L{P(N)} L{P(AL)} H{f(AR[0])} '
           f'L{P(S2)} L{P(BR)} L{P(BL)} L{P(S1)} L{P(I1)} A{f(R-t/2)} {f(R-t/2)} 0 0 0 {f(xa)},{f(top+t)} '
           f'H{f(xl + t/sk)} Z')
    # alt D parçası
    e = unit(1, -kl); m = (-e[1], e[0])           # m: e'nin sağ-alt normali (merkezden dışa)
    m = (abs(m[0]), abs(m[1]))
    Cc = (xb, yB - t/2 - r2)
    Ii = add(Cc, m, r2 - t/2); Oo = add(Cc, m, r2 + t/2)
    gp = add(I1, n, -g)                           # boşluk çizgisi: ana iç kenara paralel
    Gi = kes(Ii, e, gp, d); Go = kes(Oo, e, gp, d)
    alt = (f'M{P((lx,ly))} H{f(lx+t)} V{f(yB-t)} H{f(xb)} A{f(r2-t/2)} {f(r2-t/2)} 0 0 0 {P(Ii)} L{P(Gi)} L{P(Go)} L{P(Oo)} '
           f'A{f(r2+t/2)} {f(r2+t/2)} 0 0 1 {f(xb)},{f(yB)} H{f(lx)} Z')
    xs = [xl, AR[0], sR, lx]; ys = [top, yb, yB]
    return [ana, alt], (min(xs), min(ys), max(xs), max(ys))

GRAD = ('<linearGradient id="{id}" gradientUnits="userSpaceOnUse" x1="{x1}" y1="{y2}" x2="{x2}" y2="{y1}">'
        '<stop offset="0" stop-color="#23366B"/><stop offset="0.5" stop-color="#3D6FB6"/><stop offset="1" stop-color="#7EC4EE"/></linearGradient>')
def svg(paths, bb, id='g', renk=None, pad=2):
    x1,y1,x2,y2 = bb; vb = f'{f(x1-pad)} {f(y1-pad)} {f(x2-x1+2*pad)} {f(y2-y1+2*pad)}'
    fill = renk or f'url(#{id})'
    grad = '' if renk else GRAD.format(id=id, x1=f(x1), y1=f(y1), x2=f(x2), y2=f(y2))
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">{grad}' + ''.join(f'<path d="{p}" fill="{fill}"/>' for p in paths) + '</svg>'
def ikon(paths, bb, renk='#9CCEF0', zem='#1E2B4D', kenar=5):
    x1,y1,x2,y2 = bb; w, h = x2-x1, y2-y1
    s = min((48-2*kenar)/w, (48-2*kenar)/h)
    tx = (48 - w*s)/2 - x1*s; ty = (48 - h*s)/2 - y1*s
    body = ''.join(f'<path d="{p}" fill="{renk}"/>' for p in paths)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="11" fill="{zem}"/>'
            f'<g transform="translate({f(tx)} {f(ty)}) scale({f(s)})">{body}</g></svg>')

if __name__ == '__main__':
    V = json.loads(open(sys.argv[1]).read())
    for ad, prm in V.items():
        ik = prm.pop('ikon', None)
        p, bb = dy(**prm)
        open(f'{ad}.svg','w').write(svg(p, bb, id=ad))
        open(f'{ad}-tek.svg','w').write(svg(p, bb, renk='#23366B'))
        open(f'{ad}-acik.svg','w').write(svg(p, bb, renk='#9CCEF0'))
        q = dict(prm); q.update(ik or {})
        p2, bb2 = dy(**q)
        open(f'{ad}-ikon.svg','w').write(ikon(p2, bb2))
