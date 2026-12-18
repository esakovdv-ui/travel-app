import re,requests,datetime,xml.etree.ElementTree as ET
from html.parser import HTMLParser
from urllib.parse import urljoin,urlsplit

class Audit(HTMLParser):
 def __init__(self):
  super().__init__()
  self.links=set()
  self.canon=[]
  self.data={'title':[],'h1':[],'description':[]}
  self.flag=''
  self.robots=''
 def handle_starttag(self,k,a):
  a=dict(a)
  if k in ('title','h1'):
   self.flag=k
   self.data[k].append('')
  if k=='a' and a.get('href'):
   x=urljoin(self.url,a['href']).split('#')[0].split('?')[0]
   self.links.add(x if urlsplit(x).path else x+'/')
  if k=='link' and a.get('rel')=='canonical': self.canon.append(a.get('href'))
  if k=='meta':
   if a.get('name')=='description': self.data['description'].append(a.get('content') or '')
   if a.get('name') in ['robots','googlebot','yandex']: self.robots+=' '+(a.get('content') or '')
 def handle_endtag(self,k):
  if k==self.flag:self.flag=''
 def handle_data(self,t):
  if self.flag:self.data[self.flag][-1]+=t
from urllib.robotparser import RobotFileParser
s=requests.Session()
def get(base,u):
 if not re.fullmatch(re.escape(base)+r'/[a-zA-Z0-9./_-]*',u) or '..' in u: raise ValueError('URL')
 return s.get(u,timeout=(3,8),allow_redirects=False)
def scan(base='https://motrip.ru'):
 if base not in ['https://motrip.ru','https://online.mosgortur.ru']: raise ValueError('Host')
 rules=RobotFileParser()
 robots=get(base,base+'/robots.txt')
 robots.raise_for_status()
 # Only query-free sitemap URLs are accepted. RobotFileParser collapses /? to /.
 rules.parse([line for line in robots.text.splitlines() if '?' not in line.split('#')[0]])
 sm=get(base,base+'/sitemap.xml')
 sm.raise_for_status()
 urls=list(dict.fromkeys(t.text for t in ET.fromstring(sm.content).findall('{*}url/{*}loc')))
 if not 0<len(urls)<=100: raise ValueError("sitemap")
 rows=[]
 for u in urls:
  if not rules.can_fetch("*",u): continue
  r=get(base,u)
  a=Audit()
  a.url=u
  a.feed(r.content.decode('utf8',errors='replace'))
  a.robots+=' '+r.headers.get('X-Robots-Tag','')
  rows.append(dict(path=urlsplit(u).path,status=r.status_code,canon=a.canon==[u] or (u==base+'/' and a.canon==[base]),canonical=a.canon,allowed=not re.search(r'\b(noindex|none)\b',a.robots,re.I),links=sorted(urlsplit(x).path for x in a.links.intersection(urls) if x!=u),**{k:[' '.join(t.split()) for t in v] for k,v in a.data.items()}))
 if not rows: raise ValueError('No accessible pages')
 return dict(time=datetime.datetime.now(datetime.timezone.utc).isoformat(),rows=rows)
