import {model} from './lines-model.js?rev=zc13'
import {library} from './lines-data.js?rev=zc13'
import {table} from './branch-index.js?rev=zc26'
import {maxPly} from './branch-source.js?rev=zc26'
export const games=['chess','xiang','go','five']
export const sizes={chess:[8],xiang:[9],go:[9,13,19],five:[15,13,19]}
const code=m=>m.join('.')
const create=(parent=null,move=null,label='起点')=>({parent,move,label,ply:parent?parent.ply+1:0,children:new Map(),records:[],books:[]})
export function build(k,n,matches,openings,Engine){
 const root=create(),lesson=model(k,{n,rows:[]},Engine),courses=[]
 root.frame=lesson.root
 function add(row,field){
  let node=root
  node[field].push(row)
  row.path=[node]
  for(const [m,label] of row.moves.slice(0,maxPly)){
   const key=code(m)
   if(!node.children.has(key))node.children.set(key,create(node,m,label))
   node=node.children.get(key)
   node[field].push(row)
   row.path.push(node)
  }
 }
 for(const group of library(openings)[k].filter(g=>g.n===n))for(const r of group.rows){
  const book={...r,group:group.name,focus:group.focus,moves:table[k][r.id]}
  courses.push(book)
  add(book,'books')
 }
 for(const r of matches){
  add(r,'records')
  // Leaving a known opening differs from simply reaching the end of a lesson.
  const first=r.path.findIndex((v,i)=>i&&v.parent.books.some(b=>b.moves.length>=i)&&!v.books.length)
  r.split=first>0?first-1:null
  r.shared=r.path.filter(v=>v.books.length).length-1
  if(!courses.length)r.shared=0
 }
 function board(node){
  if(!node.frame){
   const last=board(node.parent),m=node.move
   node.frame=k==='go'&&m[1]===-1?{s:lesson.g.play(last.s,m),move:m,label:node.label}:lesson.play(last,m)
   if(!node.frame)throw Error('无法重建开局')
  }
  return node.frame
 }
 const ordered=node=>[...node.children.values()].sort((a,b)=>b.records.length-a.records.length||b.books.length-a.books.length)
 return {root,courses,board,ordered,g:lesson.g,allowed:f=>lesson.allowed(f)}
}
export function totals(rows){
 const counts=[0,0,0]
 for(const r of rows)counts[r.result===1?0:r.result===0?2:1]++
 return counts
}
// Group the actual first departure, not just the point before it. Alternative
// moves from the same position can have different frequencies and outcomes.
export function deviations(list,side){
 const same=new Map(),counts=[0,0]
 for(const r of list){
  if(r.split===null)continue
  counts[r.split%2]++
  const played=r.path[r.split+1]
  if(!same.has(played))same.set(played,[])
  same.get(played).push(r)
 }
 const groups=[...same.entries()].map(([played,rows])=>({played,rows,color:played.parent.ply%2}))
 groups.sort((a,b)=>b.rows.length-a.rows.length||b.rows[0].date-a.rows[0].date)
 return {counts,groups,first:side===2?0:side}
}
export function link(k,r){
 if(!r.id)return ''
 if(r.source==='rated')return 'skill.html?rev=zc22&game='+k+'&record='+r.id
 return './?play='+k+'&rev=zc26#review='+(r.live?'active':r.id)
}
