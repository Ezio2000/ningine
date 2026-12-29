# A game's typefaces, cut down to the characters it uses → games/<game>/static/fonts. Run it again when words have been added (an unknown character falls back to the system's own).
#   python tools/make/fonts.py <game> <smiley-sans.woff2> <zcool-xiaowei.woff2>        (needs fonttools and brotli)
# Both are under the SIL Open Font License (static/fonts/OFL-*.txt). A cut-down copy is a modified one, so it goes by another name than the original's.
import glob, os, sys
from fontTools import subset
from fontTools.ttLib import TTFont
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../games', sys.argv[1]); text = set(''.join(chr(c) for c in range(32, 127)) + '，。、；：？！…—·×›「」（）0123456789')
for f in glob.glob(here + '/src/**/*.js', recursive=True) + [here + '/index.html']: text |= {c for c in open(f, encoding='utf8').read() if ord(c) > 0x2e80 or c in '×›·—…'}
for src, name, out in ((sys.argv[2], 'Lingye Sans', 'sans'), (sys.argv[3], 'Lingye Title', 'title')):
    font = TTFont(src); o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'liga', 'calt', 'vert']; o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]; s = subset.Subsetter(o); s.populate(text=''.join(sorted(text))); s.subset(font)
    for r in font['name'].names:
        if r.nameID in (1, 3, 4, 16): r.string = name
        elif r.nameID == 6: r.string = name.replace(' ', '')
    font.flavor = 'woff2'; p = f'{here}/static/fonts/{out}.woff2'; font.save(p); print(out, len(font.getBestCmap()), 'characters,', os.path.getsize(p) // 1024, 'KB')
