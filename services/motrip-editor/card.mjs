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
async function sourcePhoto(d,source){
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
 return source
}
const head='Unbounded'
function width(value,size){
 return [...value].reduce((n,c)=>{
  const [advance,,units]=fonts[head][c]||fonts[head]['?']
  return n+size*advance/units
 },0)
}
export function dates(q){
 const start=new Date(q.start),end=new Date(q.end)
 const part=date=>date.toLocaleDateString('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'})
 const sameYear=start.getUTCFullYear()===end.getUTCFullYear()
 const first=!sameYear?part(start)+' '+start.getUTCFullYear():
  start.getUTCMonth()===end.getUTCMonth()?start.getUTCDate():part(start)
 return first+'–'+part(end)+' '+end.getUTCFullYear()
}
function hotelRow(d){
 const name=d.hotel.split(/\s*\(ex\b/i)[0].trim()
 const title=name+' '+d.stars
 let lines=[title]
 if(width(title,37)>618){
   lines=['','']
   for(const word of name.split(/\s+/)){
     const i=lines[1]||width(lines[0]+' '+word,37)>618?1:0
     lines[i]=(lines[i]+' '+word).trim()
   }
   if(!lines[0])lines[0]=lines[1].slice(0,20),lines[1]=lines[1].slice(20)
   while(width(lines[1]+' '+d.stars,36)>618 && lines[1].length>1)
     lines[1]=lines[1].slice(0,-2)+'…'
   lines[1]+=' '+d.stars
 }
 const baseline=lines.length===1?1032:1054
 const last=lines.at(-1)
 const star=Math.min(width(last,44),618)+83
 return (lines.length===2?text(lines[0],54,1000,42,618,blue,head):'')+
  text(last,54,baseline,44,618,blue,head)+
  `<path transform="translate(${star} ${baseline-17}) scale(1.45)" fill="#e69a00" d="M0 -16L4 -5H16L6 2L10 14L0 7L-10 14L-6 2L-16 -5H-4Z"/>`+
  text('Рейтинг '+d.rating.toLocaleString('ru-RU'),1024,1032,42,270,blue,'Manrope',true)
}
// WL originals carry a footer scaled to the source width. Trim before fitting.
async function framed(source){
 const img=sharp(source,{limitInputPixels:16000000})
 const {width,height}=await img.metadata()
 const trim=Math.ceil(Math.max(width*.068,height*.10))
 if(height-trim<220)throw Error('Insufficient photo height')
 const buf=await img.extract({left:0,top:0,width,height:height-trim}).png().toBuffer()
 return sharp(buf)
}
async function compose(d,source){
 const label=d.q.stay?d.q.name+' · Даты решают':d.city.replace(' (город)','')+', '+d.q.name
 const drop=d.changes?.filter(x=>x.pct>=5).sort((a,b)=>b.pct-a.pct)[0]
 const overlay=`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080">
 <defs><linearGradient id="shade" x2="0" y2="1">
 <stop stop-color="#031638" stop-opacity="0"/><stop offset=".29" stop-color="#031638" stop-opacity=".02"/>
 <stop offset=".55" stop-color="#041638" stop-opacity=".42"/><stop offset="1" stop-color="#031638" stop-opacity=".98"/>
 </linearGradient></defs>
 <rect width="1080" height="330" fill="${blue}"/>
 ${text(label,54,82,57,970,'white',head)}
 ${text('от '+d.price.toLocaleString('ru-RU')+' ₽',48,213,113,970,'#ffcd25',head)}
 ${text(d.q.pair?'За двоих взрослых':'За 2 взрослых и ребёнка 7 лет',55,292,49,974,'white')}
 <rect y="454" width="1080" height="262" fill="url(#shade)"/>
 ${mark()}
 ${text(dates(d.q),54,812,60,680,blue,head)}
 ${text(d.q.stay?'2 ночи':'7 ночей',1024,812,50,235,red,head,true)}
 ${text(d.q.stay?'Без питания   ·   Дорога отдельно':'Перелёт из Москвы   ·   Всё включено',54,893,49,978)}
 <rect x="55" y="944" width="970" height="2" fill="#bbc0c9"/>
 ${hotelRow(d)}
 </svg>`
 const photo=await (await framed(source)).resize(1080,386).png().toBuffer()
 const layers=[{input:photo,top:330,left:0},{input:Buffer.from(overlay)}]
 if(drop){
   const badge=`<svg xmlns="http://www.w3.org/2000/svg" width="430" height="82"><rect width="430" height="82" fill="#ffcd25"/>${text('–'+drop.pct+'% за '+drop.days+' дней',25,55,39,380,blue,head)}</svg>`
   layers.push({input:Buffer.from(badge),top:365,left:0})
 }
 return sharp({create:{width:1080,height:1080,channels:3,background:cream}})
   .composite(layers).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toBuffer()
}

function mark(){return ` <g transform="translate(48 603) scale(1.05)"><circle cx="42" cy="44" r="28" fill="#F5C000"/>
 <path transform="rotate(-18 48 50)" d="M48 30L66 60H30Z" fill="white"/>
 <rect transform="rotate(-9 44 32)" x="2" y="26" width="80" height="12" fill="#1B4FBF"/>
 <rect transform="rotate(16 42 56)" x="14" y="51" width="52" height="12" fill="${red}"/></g>
 ${text('Мои путешествия',148,661,34,430,'white',head)}
`}
export async function makeCard(p,source){
 return compose(p.deal,await sourcePhoto(p.deal,source))
}
export async function makeSlide(id,url){
 const photo=await sourcePhoto({id,photos:[url]})
 const overlay=`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="165">
 <defs><linearGradient id="shade" x2="0" y1="1" y2="0"><stop stop-color="#031638" stop-opacity="0"/><stop offset="1" stop-color="#031638" stop-opacity=".68"/></linearGradient></defs>
 <rect y="0" width="900" height="165" fill="url(#shade)"/>
 <g transform="translate(0 -369) scale(.65)">${mark()}</g></svg>`
 return (await framed(photo)).resize(900,900).composite([{input:Buffer.from(overlay),gravity:"north"}]).jpeg({quality:92}).toBuffer()
}

export async function story(id,url,lines,index,hotel){
 const raw=await sourcePhoto({id,photos:[url]})
 const photo=await (await framed(raw)).resize(1080,1060).jpeg({quality:94}).toBuffer()
 const svg=`<svg width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
 <rect width="1080" height="1920" fill="${blue}"/>
 <g transform="translate(0 -383)">${mark()}</g>
 ${text('0'+(index+1)+' / 03',1012,280,36,225,cream,head,true)}
 <rect y="1300" width="1080" height="620" fill="${blue}"/>
 ${text(lines[0],58,1395,72,962,'#ffcd25',head)}
 ${text(lines[1],60,1490,53,960,'white')}
 ${text(lines[2],60,1565,53,960,'white')}
 ${text(hotel,60,1655,34,960,cream,head)}
 </svg>`
 const base=await sharp(Buffer.from(svg)).png().toBuffer()
 return sharp(base).composite([{input:photo,top:330,left:0},{input:await sharp(base).extract({left:0,top:1300,width:1080,height:620}).png().toBuffer(),top:1300,left:0}]).jpeg({quality:93}).toBuffer()
}
