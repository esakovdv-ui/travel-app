from pathlib import Path
import json
import sys
source=Path(sys.argv[1])
s=source.read_text()
if '/*motrip-data*/' in s:
 raise ValueError('Use original marketing HTML')

def replace(a,b):
 global s
 if s.count(a)!=1: raise ValueError('Unsupported marketing UI')
 s=s.replace(a,b)
replace('</style>',Path('seo.css').read_text()+'</style>')
replace("page=location.hash==='#demo'?0:6","page=location.hash==='#seo'?16:location.hash==='#demo'?0:6")
replace("dirty=false;page=i;limit=20;", """dirty=false;if(i===16||location.hash==='#seo')history.replaceState(null,'',i===16?'#seo':'#report');page=i;limit=20;""")
replace("""+'</nav><div class="user">'+button('dataHelp()'""","""+seoNav()+'</nav><div class="user">'+(page===16?'<small>motrip.ru</small>':button('dataHelp()'""")
replace("""ico('db',15))+'</div>'
 const main=$('main')""","""ico('db',15)))+'</div>'
 const main=$('main')
 if(page===16){seoRender();return}""")
replace('render()</script></body></html>',"const seoFeed=/*motrip-data*/{}/*end-data*/;const seoData=seoFeed.audits;\n"+Path('seo.js').read_text()+'\nrender()</script></body></html>')
print(s,end='')
