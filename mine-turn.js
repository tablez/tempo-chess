export function adj(n,i){
 let out=[]
 for(let y=Math.max(0,(i/n|0)-1);y<=Math.min(n-1,(i/n|0)+1);y++)
  for(let x=Math.max(0,i%n-1);x<=Math.min(n-1,i%n+1);x++)if(y*n+x!==i)out.push(y*n+x)
 return out
}
export function uncover(s,i){
 if(s.flag[i])return false

 const cells=adj(s.n,i)
 if(s.open[i]&&cells.filter(j=>s.flag[j]).length!==s.b[i])return false
 const chord=s.open[i],opened=[]
 const queue=chord?cells:[i]
 for(let j of queue){
  if(s.flag[j]||s.open[j])continue
  s.open[j]=true;opened.push(j)
  if(s.b[j]===-1){s.result=-1;s.finalMove={cell:i,opened,chord};return}
  if(!s.b[j])queue.push(...adj(s.n,j))
 }
 if(!opened.length)return false
 if(s.open.filter(Boolean).length===s.n*s.n-s.count){s.result=1;s.finalMove={cell:i,opened,chord}}
}
