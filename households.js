import {distance} from './roads.js'
export const vehicleNames=['Chưa có xe','Xe máy','Ô tô']
const rent=h=>h.property?.rent??(14+h.site.level*7+(h.zone===3?12:0))
export function households(m){
 const families=new Map(),registry=m.familyBook
 const elapsed=registry.day<m.day
 const newborn=new Map(registry.children)
 const moved=new Map(registry.moves)
 for(const p of m.residents){
  const key=newborn.get(p.id)?.family||p.family
  let f=families.get(key)
  if(!f){
   const home=m.addresses.get(moved.get(key))
   f={id:key,members:[],home:home&&home.zone<=3?home:p.home}
   families.set(key,f)
  }
  p.home=f.home
  f.members.push(p);p.house=f
  if(newborn.has(p.id))p.age=Math.floor((m.day-newborn.get(p.id).day)/12)
 }
 const married=new Set(registry.married)
 for(const f of families.values()){
  const adults=f.members.filter(p=>p.age>=18),first=adults[0],id=f.id
  f.rent=rent(f.home)
  f.cost=f.rent+f.members.length*9
  f.married=adults.length>=2&&(id%3!==0||married.has(id))
  if(!first||!elapsed)continue
  if(!f.married&&adults.length>1&&adults[1].age<60&&(id+m.day)%11===0){
   registry.married.push(id);f.married=true;registry.weddings++
  }
  let due=f.cost
  for(const p of adults){
   const paid=Math.min(p.cash,due);p.cash-=paid;due-=paid
   if(!p.vehicle&&p.cash>1050){p.cash-=850;p.vehicle=1;registry.sales++}
   else if(p.vehicle===1&&p.cash>6200){p.cash-=5600;p.vehicle=2;registry.sales++}
  }
  if(f.married&&adults.some(p=>p.age>=21&&p.age<=39)&&f.members.length<5&&(id+m.day)%97===0&&m.residents.length<40000){
   const original=first.nativeHome
   const i=m.households.get(original)
   if(i!=null&&i<4999){
    const baby=m.personId(original,i)
    m.households.set(original,i+1)
    registry.children.push([baby,{family:id,day:m.day}])
   }
  }
  if(!f.members.some(p=>p.trip||p.patient)&&(due>0||first.work&&distance(first.work.point,f.home.point)>950&&(id+m.day)%43===0)){
   const rank=h=>rent(h)*12-(h.property?.score||0)*2+(first.work?distance(h.point,first.work.point):0)
   let best=f.home
   for(let j=0;j<12;j++){
    const h=m.homes[(id+31*j)%m.homes.length]
    if(h&&h.zone<=3&&h.component===f.home.component&&(due<=0||rent(h)<f.rent)&&rank(h)<rank(best))best=h
   }
   if(best!==f.home){moved.set(id,best.id);registry.relocations++}
  }
 }
 if(elapsed){registry.day=m.day;registry.moves=[...moved]}
 m.families=families
}
export const newBook=day=>({day,moves:[],children:[],married:[],weddings:0,sales:0,relocations:0,changes:0})
