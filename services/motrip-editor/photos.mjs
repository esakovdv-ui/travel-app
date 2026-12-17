import fs from 'node:fs'
import {makeCard,makeSlide,photoURLs} from './card.mjs'
import {loadGallery} from './gallery.mjs'
import {api} from './api.mjs'
const config=new URL('./gallery-order.json',import.meta.url)
const orders=fs.existsSync(config)?JSON.parse(fs.readFileSync(config)):{}
export const curated=Object.keys(orders).map(Number)
export async function attach(post){
 const d=post.deal
 d.photos=d.photos||photoURLs(d)
 delete d.images
 if(!d.photos.length)return false
 try{
  const urls=await loadGallery(post,orders[d.id])
  const cover=await makeCard(post)
  const slides=await Promise.all(urls.map(url=>makeSlide(d.id,url).catch(()=>null)))
  post.layout='gallery-v1'
  post.slides=urls.filter((_,i)=>slides[i])
  Object.defineProperty(post,'buffers',{value:[cover,...slides.filter(Boolean)],configurable:true})
  return true
 }catch{return false}
}
export async function deliver(p,chat_id){
 const {text:caption,entities:caption_entities}=p.body
 const media=p.files||p.buffers?.map((_,i)=>'attach://photo'+i)
 if(!media?.length||media.length!==1+p.slides.length)throw Error('Missing media')
 const group=media.length>1
 const fields=group?{media:media.map((item,i)=>({type:'photo',media:item,...(i?{}:{caption,caption_entities})}))}:
   {photo:media[0],caption,caption_entities}
 const result=await api(group?'sendMediaGroup':'sendPhoto',{chat_id,...fields},p.files?null:p.buffers)
 const messages=group?result:[result]
 if(messages.length!==media.length||messages.some(m=>m.chat.id!==chat_id||!m.photo?.at(-1)?.file_id||
    (group&&(!m.media_group_id||m.media_group_id!==messages[0].media_group_id))))throw Error('Incomplete album')
 if(!p.files){
   p.files=messages.map(m=>m.photo.at(-1).file_id)
   delete p.buffers
   console.log('Private photos delivered',messages.length,'hotel link',messages[0].caption_entities?.some(e=>e.url===caption_entities[0].url))
 }
 return messages[0]
}
