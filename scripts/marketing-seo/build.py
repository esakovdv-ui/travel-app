from pathlib import Path
import sys
source=Path(sys.argv[1])
s=source.read_text()
if '/*motrip-data*/' in s:
 raise ValueError('Use original marketing HTML')

def replace(a,b):
 global s
 if s.count(a)!=1: raise ValueError('Unsupported marketing UI')
 s=s.replace(a,b)
replace("const active=[11,15]", "const active=page===16?-1:[11,15]")
replace('</style>' ,Path('seo.css').read_text()+'</style>')
replace("page=6,days=30","page=location.hash==='#seo'?16:6,days=30")
replace("dirty=false;page=i;limit=20;", """dirty=false;if(i===16||location.hash==='#seo')history.replaceState(null,'',i===16?'#seo':'#report');page=i;limit=20;""")
replace("""+'</nav><div class="user">'+button('dataHelp()'""","""+seoNav()+'</nav><div class="user">'+(page===16?'<small>motrip.ru</small>':button('dataHelp()'""")
replace("""ico('db',15))+'</div>'
 $('main').innerHTML=({6:overview30""","""ico('db',15)))+'</div>'
 if(page===16){seoRender();return}
 $('main').innerHTML=({6:overview30""")
replace('render()</script></body></html>',"const seoFeed=/*motrip-data*/{}/*end-data*/;const seoData=seoFeed.audits;\n"+Path('seo.js').read_text()+'\nrender()</script></body></html>')
print(s,end='')
