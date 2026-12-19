export function hotelURL(d,id){
 if(!Number.isSafeInteger(d.id)||!d.link?.startsWith('/hotels/'+d.id+'-')||!/^\/hotels\/\d+-[\w-]+$/.test(d.link))throw Error('Invalid hotel link')
 const params=new URLSearchParams({start_date:d.q.start,nights:d.q.stay?'2':'7',adults:'2',...(d.q.pair?{kids:'0'}:{kids:'1',kids_ages:'7'}),
   search_type:d.q.stay?'hotel':'package',from:d.q.stay?'Any-RU':'Moscow-RU',utm_source:'telegram',utm_medium:'organic',utm_campaign:d.q.stay?'dates_test':d.q.pair?'pair':'family',utm_content:id})
 return 'https://mytrip.mosgortur.ru'+d.link+'?'+params
}
export function gallery(html,d,order=[]){
 const {HOTEL,SEARCH_PARAMS:p}=JSON.parse(html.split('window.HOTEL_DATA=')[1].split(';window.SEARCH_PARAMS=')[0])
 const nights=d.q.stay?2:7
 if(HOTEL.id!==d.id||p.start_date!==d.q.start||p.nights.from!==nights||p.nights.to!==nights||
    p.adults!==2||p.kids.count!==(d.q.pair?0:1)||p.kids.ages.length!==p.kids.count||(!d.q.pair&&Number(p.kids.ages[0])!==7)||
    (d.q.stay?p.search_type!=='hotel':p.from.city.name_en!=='Moscow'||p.search_type!=='package'))throw Error('Wrong hotel search')
 const raw=html.match(/<script[^>]*data-component-name="Hotels"[^>]*>(.*?)<\/script>/s)
 if(!raw)return []
 const h=JSON.parse(raw[1]).hotel
 if(h.id!==d.id)throw Error('Wrong gallery')
 const seen=new Set(),first=[],rest=[],byId=new Map()
 for(const im of h.images||[]){
   if(!im.enabled||im.hotel_id!==d.id||byId.has(im.id))continue
   const url=im.file?.webp_x900?.url
   if(!url||!url.startsWith('https://img.cdn.level.travel/hotels/'+d.id+'/')||!/^\w+\.webp$/.test(url.split('/').at(-1))||url.split('/').length!==6)continue
   const repeat=seen.has(im.category_id)
   seen.add(im.category_id)
   if(d.photos.includes(im.file.webp_x620?.url)||d.photos.includes(im.file.x500?.url))continue
   byId.set(im.id,url)
   ;(repeat?rest:first).push(url)
 }
 return [...new Set([...order.map(id=>byId.get(id)).filter(Boolean),...first,...rest])].slice(0,5)
}
export async function loadGallery(post,order){
 const res=await fetch(hotelURL(post.deal,post.id),{redirect:'error',signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error('Hotel unavailable')
 return gallery(await res.text(),post.deal,order)
}
