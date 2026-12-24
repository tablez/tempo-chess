const finishes=[
 '64-67 25-88 81-72 88-86 85-86 19-22 67-31 22-58 31-22 58-54 70-67',
 '64-1 19-18 70-63 0-1 63-27 18-54 27-31 54-58 31-35 25-22',
 '58-49 25-22 64-1 0-1 82-65 22-49 88-71 19-20 70-52 20-56 54-45 56-58',
 '70-7 19-82 7-5 82-84 5-8 4-13 58-49 84-81 83-67 81-86 64-37 86-88 89-88 1-18 37-40 31-40 8-17 25-22 88-16 13-4 17-8',
 '70-7 19-82 64-28 8-7 54-45 25-52 81-82 52-49 58-49 7-88 89-88 5-13 28-10 13-5 85-76 33-42 82-73 35-44 76-75 31-40 49-40 2-22 73-28 6-26 88-79 22-38 10-11 5-13 11-2',
 '64-1 0-1 70-7 1-10 7-5 4-13 5-8 25-22 8-3 22-58 54-45 58-62 89-62 13-22 62-35 6-26 35-33 10-12 33-31 22-23 31-32',
 '70-7 8-7 88-71 19-82 81-82 25-26 64-46 2-22 46-49 26-8 49-22 8-62 82-1 62-58 1-3 4-3 22-58 31-40 87-67 7-70 83-63 70-67 84-76 67-71 89-71 3-12 71-66',
 '64-1 25-88 56-47 0-1 89-88 35-44 81-63 19-26 70-34 26-22 34-31 5-13 88-7 8-7 31-49 1-82 86-76 82-83 49-13 83-65 63-65 3-13 87-71 7-88 71-87 88-87'
]
function task(k,i){
 if(k==='xiang'){
  let moves=finishes[i%8].split(' ').map(m=>m.split('-').map(v=>i<8?+v:+v+8-2*(v%9)))
  return {moves,text:'一步将死。先找可以将军的棋子，再确认对方没有退路、挡将和吃子的办法。'}
 }
 if(k==='five'){
  let d=[1,15,16,14][i%4],base=[78,53,49,53][i%4]+(i>>2)*2,cut=1+(i>>2)%3
  let group=Array.from({length:5},(_,j)=>base+j*d),answer=group.splice(cut,1)[0]
  let other=[93,111,127,122]
  if(group.concat(answer).some(x=>other.includes(x)))other=[15,17,21,23]
  const defend=i>=8
  const seq=group.flatMap((x,j)=>defend?[other[j],x]:[x,other[j]])
  return {moves:seq.concat(answer).map(p=>[-1,p]),text:defend?'白方下一步可以连成五子。找到唯一的封堵点。':'轮到黑方，寻找能立即连五的空位。'}
 }
 let length=i%4+1,start=29+Math.floor(i/4)*9
 let white=Array.from({length},(_,j)=>start+j)
 let ring=[start-1,start+length,...white.flatMap(j=>[j-9,j+9])]
 const finish=ring.splice((i*3)%ring.length,1)[0]
 let seq=ring.flatMap((p,j)=>[p,white[j]??[0,2,6,8,1,7][j-length]]).concat(finish)
 return {n:9,moves:seq.map(p=>[-1,p]),text:'轮到黑方。找到白方一块棋的最后一口气，提掉 '+length+' 颗白子。'}
}
export function challenges(k){
 return Array.from({length:16},(_,i)=>({title:({xiang:'一步将死',go:'紧气提子',five:i>=8?'唯一防守':'一手成五'})[k]+' · '+(i+1),task:true,...task(k,i)}))
}
