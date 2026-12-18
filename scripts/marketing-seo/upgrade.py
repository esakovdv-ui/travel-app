"""Replace only the inline dashboard assets. Preserve cabinet and feed bytes."""
import sys
from pathlib import Path

def upgrade(html):
    root = Path(__file__).parent
    for start, stop, filename in [
        ('#seo .seoTop', '</style>', 'seo.css'),
        ('const seoEsc=', 'render()</script></body></html>', 'seo.js')
    ]:
        if html.count(start) < 1 or html.count(stop)!=1:
            raise ValueError('Unexpected cabinet markup')
        i = html.index(start)
        j = html.index(stop,i)
        html = html[:i]+(root/filename).read_text()+'\n'+html[j:]
    return html

if __name__=='__main__':
    source,dest = map(Path,sys.argv[1:])
    dest.write_text(upgrade(source.read_text()))
