import {makeCard,photoURLs} from './card.mjs'
import {uploadPreview} from './api.mjs'
export async function attach(post){
 const d=post.deal
 d.photos=photoURLs(d)
 delete d.images
 if(!d.photos.length)return false
 try{
  Object.defineProperty(post,'jpeg',{value:await makeCard(post),configurable:true})
  post.layout='price-square'
  return true
 }catch{return false}
}
export async function firstPreview(p,owner,caption,rows){
 const msg=await uploadPreview(owner,p.jpeg,caption,rows)
 p.file=msg.photo.at(-1).file_id
 delete p.jpeg
 return msg
}
