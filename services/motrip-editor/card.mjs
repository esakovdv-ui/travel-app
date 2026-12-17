import fs from 'node:fs'
import {createRequire} from 'node:module'
const sharp=createRequire(import.meta.url)('sharp')
const fonts=JSON.parse(fs.readFileSync(new URL('./glyphs.json',import.meta.url)))
const blue='#0c2461', cream='#f5f1e8', red='#d42b2b'
function text(str,x,y,size,max,color=blue,font='Manrope',right=false){
 const f=fonts[font]
 const letters=[...str.normalize('NFC').replace(/\s/g,' ')].map(c=>f[c]||f['?'])
 const width=letters.reduce((n,[w,,u])=>n+w/u,0)
 const scale=Math.min(size,max/width)
 if(right)x-=width*scale
 return letters.map(([w,d,u])=>{
   const g=d?`<path fill="${color}" transform="translate(${x} ${y}) scale(${scale/u} ${-scale/u})" d="${d}"/>`:''
   x+=w*scale/u
   return g
 }).join('')
}
export function photoURLs(h){
 return (h.images||[]).flatMap(img=>[img.webp_x620,img.x500])
  .filter(url=>typeof url==='string' && /^https:\/\/img\.cdn\.level\.travel\/hotels\/\d+\/[\w-]+\.(jpg|webp)$/.test(url) &&
   url.split('/')[4]===String(h.id)).slice(0,3)
}
export async function makeCard(p,source){
 const d=p.deal
 if(!source){
  for(const url of photoURLs({id:d.id,images:d.photos?.map(x500=>({x500}))})){
   try{
    const res=await fetch(url,{signal:AbortSignal.timeout(8000),redirect:'error'})
    if(!res.ok||!res.headers.get('content-type')?.startsWith('image/'))continue
    const chunks=[]
    let bytes=0
    for await(const part of res.body){
     bytes+=part.length
     if(bytes>8000000)throw Error('Oversized')
     chunks.push(part)
    }
    const buf=Buffer.concat(chunks)
    const meta=await sharp(buf,{limitInputPixels:16000000}).metadata()
    if(meta.width>=480&&meta.height>=270){source=buf;break}
   }catch{}
  }
 }
 if(!source)throw Error('Photo unavailable')
 const label=d.city.replace(' (город)','')
 const date=new Date(d.q.start).toLocaleDateString('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'})
 const title=d.hotel.split(/\s*\(ex\b/i)[0]
 const money=d.price.toLocaleString('ru-RU')+' ₽'
 const head='Unbounded'
 const drop=d.changes?.filter(x=>x.pct>=5).sort((a,b)=>b.pct-a.pct)[0]
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1180">
 <rect width="1080" height="1180" fill="${cream}"/>
 <g transform="translate(40 12)"><circle cx="42" cy="44" r="28" fill="#F5C000"/>
 <path transform="rotate(-18 48 50)" d="M48 30L66 60H30Z" fill="white"/>
 <rect transform="rotate(-9 44 32)" x="2" y="26" width="80" height="12" fill="#1B4FBF"/>
 <rect transform="rotate(16 42 56)" x="14" y="51" width="52" height="12" fill="${red}"/></g>
 ${text('Мои путешествия',138,68,33,458,blue,head)}
 ${text('motrip.ru',1032,68,33,230,blue,head,true)}
 ${text(d.q.name+'  /  '+label,48,828,39,726,red)}
 
 ${Array.from({length:d.stars},(_,i)=>`<path transform="translate(${1014-i*36} 813)" fill="#f4a102" d="M0 -16L4 -5H16L6 2L10 14L0 7L-10 14L-6 2L-16 -5H-4Z"/>`).join('')}
 ${text(title,45,915,61,990,blue,head)}
 ${text('Из Москвы '+date+'   ·   7 ночей   ·   Всё включено',48,982,36,980)}
 <path stroke="${blue}" stroke-opacity=".22" stroke-width="2" d="M48 1019H1032"/>
 ${text('от '+money,44,1124,76,659,blue,head)}
 ${text('за троих',1032,1121,43,275,blue,'Manrope',true)}
 </svg>`
 const photo=await sharp(source,{limitInputPixels:16000000}).resize(1080,644).toBuffer()
 const layers=[{input:photo,top:112,left:0}]
 if(drop){
   const badge=`<svg xmlns="http://www.w3.org/2000/svg" width="430" height="82"><rect width="430" height="82" fill="#F5C000"/>${text('–'+drop.pct+'% за '+drop.days+' дней',25,55,39,380,blue,head)}</svg>`
   layers.push({input:Buffer.from(badge),top:635,left:0})
 }
 return sharp(Buffer.from(svg)).composite(layers).jpeg({quality:92,mozjpeg:true}).toBuffer()
}
