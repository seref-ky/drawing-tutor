"""py test/hlr.py [count] : independent check of src/solid.js. The same parts are built in CadQuery (OpenCASCADE), projected with its hidden line
removal, and the total length of visible and hidden lines at every position is compared with ours. Needs cadquery and node."""
import json, pathlib, subprocess, sys
from collections import defaultdict
import cadquery as cq
from OCP.HLRBRep import HLRBRep_Algo, HLRBRep_HLRToShape
from OCP.HLRAlgo import HLRAlgo_Projector
from OCP.gp import gp_Ax2, gp_Dir, gp_Pnt
from OCP.BRepLib import BRepLib

ROOT = pathlib.Path(__file__).parents[1]; COUNT = int(sys.argv[1]) if len(sys.argv) > 1 else 60
JS = """const {part}=require('./src/make.js'),S=require('./src/solid.js');const o=[];for(let i=0;i<%d;i++){const s=part(S.rng(7000+i),1+i%%3);const v={};for(const n of ['front','top','left','right'])v[n]=S.project(s,n);o.push({P:s.P,F:[...s.F],holes:s.holes,v});}console.log(JSON.stringify(o))""" % COUNT
parts = json.loads(subprocess.run(["node", "-e", JS], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
# view: direction towards the eye, and the direction drawn to the right. x right, y away from the front, z up.
VIEW = {"front": ((0, -1, 0), (1, 0, 0)), "top": ((0, 0, 1), (1, 0, 0)), "left": ((-1, 0, 0), (0, -1, 0)), "right": ((1, 0, 0), (0, 1, 0))}


def solid(p):
    P, n = p["P"], [len(a) - 1 for a in p["P"]]; s = None
    for z in range(n[2]):
        for y in range(n[1]):
            for x in range(n[0]):
                if not p["F"][(z * n[1] + y) * n[0] + x]: continue
                a = [P[0][x], P[1][y], P[2][z]]; b = [P[0][x + 1], P[1][y + 1], P[2][z + 1]]
                c = cq.Workplane("XY").box(*[j - i for i, j in zip(a, b)], centered=False).translate(tuple(a)); s = c if s is None else s.union(c)
    s = s.clean()
    for h in p["holes"]:
        assert h["axis"] == 2; s = s.cut(cq.Workplane("XY").center(*h["c"]).circle(h["r"]).extrude(500))
    return s.val()


def cover(raw):
    """Straight pieces by line, merged. Returns {(kind, direction, position): [(from, to)]}"""
    d = defaultdict(list)
    for kind, a, b in raw:
        v = abs(a[0] - b[0]) < abs(a[1] - b[1]); d[(kind, v, round(a[0] if v else a[1], 2))].append(tuple(sorted((a[1], b[1]) if v else (a[0], b[0]))))
    out = {}
    for k, L in d.items():
        m = []
        for lo, hi in sorted(L):
            if m and lo <= m[-1][1] + .01: m[-1][1] = max(hi, m[-1][1])
            else: m.append([lo, hi])
        out[k] = m
    return out


def minus(A, B):
    out = []
    for lo, hi in A:
        c = lo
        for a, b in B:
            if b <= c or a >= hi: continue
            if a > c: out.append([c, a])
            c = max(c, b)
        if c < hi: out.append([c, hi])
    return out


def hlr(s, view):
    eye, right = VIEW[view]; h = HLRBRep_Algo(); h.Add(s.wrapped); h.Projector(HLRAlgo_Projector(gp_Ax2(gp_Pnt(0, 0, 0), gp_Dir(*eye), gp_Dir(*right)))); h.Update(); h.Hide(); t = HLRBRep_HLRToShape(h); L = []; circles = 0
    for kind, S in (("visible", [t.VCompound(), t.OutLineVCompound()]), ("hidden", [t.HCompound(), t.OutLineHCompound()])):
        for c in S:
            if c is None or c.IsNull(): continue
            BRepLib.BuildCurves3d_s(c)
            for e in cq.Shape.cast(c).Edges():
                a, b = e.startPoint(), e.endPoint()
                if e.geomType() == "LINE" or min(abs(a.x - b.x), abs(a.y - b.y)) < 1e-6 and e.Length() - (a - b).Length < 1e-6: L.append((kind, (a.x, a.y), (b.x, b.y)))
                elif kind == "visible": circles += 1
    d = cover(L)
    for k in list(d):                       # a hidden line under a visible one is not drawn
        if k[0] == "hidden": d[k] = minus(d[k], d.get(("visible",) + k[1:], []))
    return {k: v for k, v in d.items() if sum(b - a for a, b in v) > .02}, circles


bad = 0; checked = 0
for i, p in enumerate(parts):
    s = solid(p)
    for view in VIEW:
        w = p["v"][view]; shift = -(p["P"][1][-1]) if view == "left" else 0
        ours = cover([(l["t"], (l["a"][0] + shift, l["a"][1]), (l["b"][0] + shift, l["b"][1])) for l in w["lines"] if l["t"] != "center"])
        theirs, circles = hlr(s, view); checked += 1; diff = []
        for k in set(ours) | set(theirs):
            A, B = ours.get(k, []), theirs.get(k, []); r = sum(b - a for a, b in minus(A, B) + minus(B, A))
            if r > .05: diff.append((k, A, B))
        if diff: bad += 1; print("part", i, view, diff[:3])
print(f"{checked} views of {len(parts)} parts compared, {bad} differ"); sys.exit(bool(bad))
