const day = 86400000
export const moscow = (now = Date.now()) => new Date(now + 3 * 3600000).toISOString()
export const expire = 24 * 3600000

export function searches(now) {
  const local = Date.parse(moscow(now).slice(0,10))
  const date = n => new Date(local + n * day).toISOString().slice(0,10)
  return [['EG','Hurghada','Египет'],['TR','Antalya','Турция'],['AE','Dubai','ОАЭ']]
    .map(([country,city,name]) => ({country,city,name,start:date(35),end:date(42)}))
}
