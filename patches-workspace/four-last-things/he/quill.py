"""Kitor Four quill cut. Preserve anchor positions and open counters at dialogue size."""
def cut(tt, mapping):
    cmap=tt.getBestCmap()
    for cp in [*range(0x5d0,0x5eb),*map(ord,mapping.values())]:
        name=cmap[cp]
        g=tt['glyf'][name]
        if g.isComposite():
            raise ValueError(name)
        start=0
        for end in g.endPtsOfContours:
            pts=g.coordinates[start:end+1]
            xs,ys=zip(*pts)
            # Bow the stems inward and flare at the nib. Short marks keep their shapes.
            stem=max(ys)-min(ys)>540
            for j,(x,y) in enumerate(pts,start):
                u=max(0,min(1,y/1024))
                bow=112*u*(1-u) if stem else 0
                nib=0
                if stem and 0<=y<=260:
                    nib=32*(1-y/260)
                # Lift the roof and cut a rising edge into the wide horizontal strokes.
                lift=78*u
                if stem and 600<y<1080:
                    lift+=((x-min(xs))/max(1,max(xs)-min(xs))-.5)*90*(1-abs(y-840)/240)
                g.coordinates[j]=(round(x+bow-nib),round(y+lift))
            start=end+1
        g.recalcBounds(tt['glyf'])
        tt['hmtx'][name]=(tt['hmtx'][name][0],g.xMin)
