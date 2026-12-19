from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
import glob,json
out={'Unbounded':{},'Manrope':{}}
for file in sorted(glob.glob('fonts/*.woff2')):
 f=TTFont(file)
 name=f['name'].getDebugName(1).split()[0]
 if 'fvar' in f:f=instantiateVariableFont(f,{'wght':650 if name=='Unbounded' else 700})
 glyphs=f.getGlyphSet()
 for point,g in f.getBestCmap().items():
  if point>1300 and chr(point) not in '₽–—•… ':continue
  pen=SVGPathPen(glyphs);glyphs[g].draw(pen)
  out[name][chr(point)]=[glyphs[g].width,pen.getCommands(),f['head'].unitsPerEm]
json.dump(out,open('glyphs.json','w'))
