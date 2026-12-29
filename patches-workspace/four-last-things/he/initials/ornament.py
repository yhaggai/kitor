"""Kitor Four initials. A carved vine frame with the pointed letter cut in relief."""
import re
import sys
from pathlib import Path
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.reverseContourPen import ReverseContourPen
from fontTools.pens.transformPen import TransformPen

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent))
from export import catalog_rows

INITIALS = re.findall(r'<font="AD">([^<]+)</font>', "\n".join(text for _, _, text in catalog_rows()))


def ornament(pen):
    def polygon(points):
        pen.moveTo(points[0])
        for point in points[1:]:
            pen.lineTo(point)
        pen.closePath()

    def leaf(x,y,u,v,r):
        # Lens, counterclockwise so the page shows through the block.
        pen.moveTo((x,y))
        pen.qCurveTo((x+u*.5+v*r,y+v*.5-u*r),(x+u,y+v))
        pen.qCurveTo((x+u*.5-v*r,y+v*.5+u*r),(x,y))
        pen.closePath()

    polygon([(120,-645),(120,-560),(80,-520),(80,1260),(120,1300),
             (120,1385),(208,1385),(244,1420),(1804,1420),(1840,1385),
             (1928,1385),(1928,1300),(1968,1260),(1968,-520),
             (1928,-560),(1928,-645),(1840,-645),(1804,-680),(244,-680),(208,-645)])
    for side in (1,-1):
        def x(a): return 1024+side*(a-1024)
        for y in (-270,230,730):
            leaf(x(288),y-65,side*45,440,.18)
            leaf(x(238),y+45,side*(-80),256,.31)
        for y,s in ((-560,1),(1300,-1)):
            leaf(x(171),y,side*220,s*197,.43)
            leaf(x(391),y+s*42,side*314,s*24,.29)
            leaf(x(404),y+s*115,side*135,s*87,.42)
        leaf(x(450),-120,side*269,-309,.31)
    polygon([(860,1253),(1024,1163),(1188,1253),(1024,1343)])


def add_initials(tt,mapping):
    if tt["head"].unitsPerEm != 2048 or len(INITIALS)!=5:
        raise ValueError("Unexpected font metrics or menu inventory")
    for cluster in INITIALS:
        src = ord(mapping[cluster])
        code = src+0x400
        name = f"uni{code:04X}"
        glyf = tt["glyf"]
        base = glyf[tt.getBestCmap()[src]]
        pen = TTGlyphPen(None)
        ornament(pen)
        dx = round(1024-(base.xMin+base.xMax)/2)
        base.draw(TransformPen(ReverseContourPen(pen),(1,0,0,1,dx,0)),glyf)
        g = glyf[name] = pen.glyph()
        g.recalcBounds(glyf)
        tt["hmtx"][name] = (2120,g.xMin)
        for table in tt["cmap"].tables:
            if table.isUnicode() and table.format in (4,12):
                if code in table.cmap and table.cmap[code]!=name:
                    raise ValueError(name)
                table.cmap[code] = name
