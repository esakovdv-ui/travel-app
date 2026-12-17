import {moscow,expire} from './dates.mjs'
const date=now=>moscow(now).slice(0,10)
export function issue(input,now,channel,previous=[]){
 if(input.day!==date(now)||!Array.isArray(input.posts)||!input.posts.length||input.posts.length>2)throw Error('Invalid edition')
 const used=new Set(previous.map(p=>p.body.text.trim().toLowerCase()))
 return input.posts.map((row,i)=>{
  const {title,text,basis}=row
  if(typeof title!=='string'||!title.trim()||title.length>65||/[\r\n]/.test(title)||
    typeof text!=='string'||text.trim().length<120||text.length>2200||typeof basis!=='string'||basis.length<8||basis.length>600||
    /[\u0000-\u0008\u202a-\u202e\u2066-\u2069]/.test(text+title+basis))throw Error('Invalid draft')
  if(used.has(text.trim().toLowerCase()))throw Error('Repeat draft')
  used.add(text.trim().toLowerCase())
  return {id:'ai'+input.day.replaceAll('-','')+'x'+i,title:'✍ '+title,created:now,until:now+2*expire,ai:true,
   note:'Только редакции · '+basis+'\n\n—— Текст поста ——\n\n',
   method:'sendMessage',body:{chat_id:channel,text:text.trim(),link_preview_options:{is_disabled:true}}}
 })
}
