const names=['红方','黑方'],men=[' 帅仕相马车炮兵',' 将士象馬車砲卒']
const values=[0,20000,210,220,425,925,465,100]
const dirs=[[1,0],[-1,0],[0,1],[0,-1]]
const diagonal=[[1,1],[-1,1],[1,-1],[-1,-1]]
const horse=dirs.flatMap(([x,y])=>[[2*x+y,2*y+x,x,y],[2*x-y,2*y-x,x,y]])
function make(){
 const row=[5,4,3,2,1,2,3,4,5],b=Array(90).fill(0)
 for(let t of [-1,1]){
  const set=(i,p)=>b[t===1?89-i:i]=t*p
  row.forEach((p,i)=>set(i,p));set(19,6);set(25,6)
  for(let i=27;i<=35;i+=2)set(i,7)
 }
 return {b,t:1,n:9,keys:[b.join(',')+'r'],checks:[],quiet:0}
}
function pseudo(b,t,emit){
 for(let a=0;a<90;a++){
  const p=t*b[a]
  if(p<=0)continue
  const x=a%9,y=a/9|0,home=t===1?y>=5:y<=4
  function to(u,v){
   if(u>=0&&u<9&&v>=0&&v<10&&b[v*9+u]*t<=0)emit(a,v*9+u)
  }
  if(p<=2){
   for(let [i,j] of p===1?dirs:diagonal){
    if(x+i>=3&&x+i<=5&&(t===1?y+j>=7:y+j<=2))to(x+i,y+j)
   }
  }else if(p===3){
   for(let [i,j] of diagonal)if((t===1?y+j*2>=5:y+j*2<=4)&&!b[a+i+j*9])to(x+i*2,y+j*2)
  }else if(p===4){
   for(let [i,j,u,v] of horse)if(!b[a+u+9*v])to(x+i,y+j)
  }else if(p<=6){
   for(let [i,j] of dirs){
    let screen=false
    for(let u=x+i,v=y+j;u>=0&&u<9&&v>=0&&v<10;u+=i,v+=j){
     let d=v*9+u
     if(!b[d]){if(!screen)emit(a,d);continue}
     if(p===6&&!screen){screen=true;continue}
     if(b[d]*t<0)emit(a,d)
     break
    }
   }
  }else{
   to(x,y-t)
   if(!home){to(x+1,y);to(x-1,y)}
  }
 }
}
function check(b,t){
 const a=b.indexOf(t)
 if(a<0)return true
 const x=a%9,y=a/9|0
 for(let [i,j] of dirs){
  let screen=false
  for(let u=x+i,v=y+j;u>=0&&u<9&&v>=0&&v<10;u+=i,v+=j){
   let p=-t*b[v*9+u]
   if(!p)continue
   if(screen){if(p===6)return true;break}
   if(p===5||p===1&&!i||p===7&&Math.abs(u-x)+Math.abs(v-y)===1&&j!==t)return true
   screen=true
  }
 }
 for(let [i,j,u,v] of horse){
  let dx=x+i,dy=y+j
  if(dx>=0&&dx<9&&dy>=0&&dy<10&&b[a+i+9*j]===-4*t&&!b[a+i-u+9*(j-v)])return true
 }
 return false
}
function legal({b,t},captures=false){
 let out=[]
 pseudo(b,t,(a,d)=>{
  const p=b[a],c=b[d]
  if(c===-t||captures&&!c)return
  b[d]=p;b[a]=0
  if(!check(b,t))out.push([a,d])
  b[a]=p;b[d]=c
 })
 return out
}
function play(s,[a,d]){
 const b=s.b.slice(),p=b[a],t=-s.t,quiet=b[d]?0:s.quiet+1
 b[d]=p;b[a]=0
 const key=b.join(',')+(t===1?'r':'b'),keys=s.keys.concat(key),checks=s.checks.concat(check(b,t))
 let o={b,t,n:9,keys,checks,quiet}
 if(!legal(o).length){o.win=-t;o.end=checks.at(-1)?'将死':'困毙'}
 else if(keys.filter(k=>k===key).length>=3){
  const previous=keys.lastIndexOf(key,keys.length-2),start=keys.lastIndexOf(key,previous-1),loop=checks.slice(start)
  const attack=[0,1].map(k=>loop.every((v,i)=>i%2!==k||v))
  o.win=attack[0]===attack[1]?0:attack[0]?-t:t
  o.end=o.win?'单方长将判负':'重复局面'
 }else if(quiet>=120||!b.some(v=>Math.abs(v)>=4)){o.win=0;o.end='自然限着或无攻子'}
 return o
}
function sym(p){return men[p>0?0:1][Math.abs(p)]}
function label({b,t},[a,d]){
 const x=a%9,u=d%9,y=a/9|0,v=d/9|0,p=b[a],num=n=>t>0?'〇一二三四五六七八九'[n]:n
 const file=x=>num(t>0?9-x:x+1)
 let front=[]
 for(let i=x;i<90;i+=9)if(b[i]===p)front.push(i)
 if(t<0)front.reverse()
 let name=sym(p)+file(x)
 if(front.length>=2){
  const pos=front.indexOf(a),prefix=pos===0?'前':pos===front.length-1?'后':front.length===3?'中':num(pos+1)
  name=prefix+sym(p)
  if(Math.abs(p)===7&&b.some((v,i)=>v===p&&i%9!==x&&b.some((q,j)=>q===p&&j%9===i%9&&j!==i)))name+=file(x)
 }
 return name+(y===v?'平':(y-v)*t>0?'进':'退')+(x===u?num(Math.abs(y-v)):file(u))
}
function explain(s,a,d){
 const b=s.b,p=Math.abs(b[a]),x=a%9,y=Math.floor(a/9),dx=d%9-x,dy=Math.floor(d/9)-y
 const u=Math.abs(dx),v=Math.abs(dy)
 if(!p||a===d)return ''
 if(p===4){
  if(u*v!==2)return '马走日，横两格竖一格，或横一格竖两格。'
  if(b[a+(u===2?Math.sign(dx):9*Math.sign(dy))])return '蹩马腿了。先直走的那一格被占住。'
 }
 if(p===3){
  if(u!==2||v!==2)return '相走田，沿斜线移动两格。'
  if((y+dy-4.5)*s.t<0)return '相不能过河。'
  if(b[(a+d)/2])return '象眼被占，不能越过中间的棋子。'
 }
 if(p===1||p===2){
  if(x+dx<3||x+dx>5||(y+dy-4.5)*s.t<2.5)return '将帅和士不能离开九宫。'
  if(p===1?u+v!==1:u!==1||v!==1)return p===1?'将帅每次只能直走一格。':'士每次沿九宫斜线走一格。'
 }
 if(p===5||p===6){
  if(u&&v)return '车和炮只能沿直线移动。'
  const step=Math.sign(dx)+9*Math.sign(dy)
  let count=0
  for(let i=a+step;i!==d;i+=step)if(b[i])count++
  if(p===6&&b[d]&&count!==1)return '炮吃子必须恰好隔一个炮架，当前隔了 '+count+' 个。'
  if(count&&(p===5||!b[d]))return '中间有棋子挡路，不能直接越过。'
 }
 if(p===7){
  if(u+v!==1||dy*s.t>0)return '兵卒一次只能走一格，不能后退。'
  if(dx&&(y-4.5)*s.t>0)return '兵卒过河后才可以横走。'
 }
 return '走完后己方将帅仍会被攻击或将帅照面。'
}
function val(p,a){
 let x=a%9,y=p>0?9-(a/9|0):a/9|0,c=4-Math.abs(x-4),i=Math.abs(p)
 return values[i]+(i===7?y*7+(y>4?65+c*11:0):i===4?c*8+Math.min(4,y)*8:i===5?c*3+Math.min(3,y)*8:i===6?c*3:0)
}
function analyze(s,l,actual){
 const b=s.b.slice(),limit=[3500,28000,140000][l],depth=[2,3,5][l]
 let nodes=0,stop={},best=[],kill=[],cut=performance.now()+[150,460,1300][l]
 function search(t,h,alpha,beta,score,ply,line){
  if(++nodes>limit||(!(nodes%256)&&performance.now()>cut))throw stop
  const threat=check(b,t)
  if(h<=0&&!threat){
   if(score>=beta||h<=-4)return score
   if(score>alpha)alpha=score
  }else if(h<=-4)return score
  let list=legal({b,t},h<=0&&!threat)
  if(!list.length)return h>0||threat?-90000+ply:score
  for(let m of list)m[2]=b[m[1]]?values[Math.abs(b[m[1]])]*15-values[Math.abs(b[m[0]])]:kill[ply]===m[0]*100+m[1]?50:val(b[m[0]],m[1])-val(b[m[0]],m[0])
  list.sort((a,b)=>b[2]-a[2])
  for(let [a,d] of list){
   let p=b[a],c=b[d],pv=[],delta=val(p,d)-val(p,a)+val(c,d)
   b[d]=p;b[a]=0
   let v=-search(-t,h-1,-beta,-alpha,-score-delta,ply+1,pv)
   b[d]=c;b[a]=p
   if(v>alpha){alpha=v;line.splice(0,line.length,[a,d],...pv)}
   if(alpha>=beta){if(!c)kill[ply]=a*100+d;break}
  }
  return alpha
 }
 let base=b.reduce((a,p,i)=>a+Math.sign(p)*val(p,i),0)*s.t
 let moves=legal(s)
 const terminal=new Map()
 for(const m of moves){const out=play(s,m);if(out.win!==undefined)terminal.set(m.join(),out)}
 for(let h=1;h<=depth;h++){
  let rows=[]
  try{
   for(let [a,d] of moves){
    let p=b[a],c=b[d],pv=[],score=base+val(p,d)-val(p,a)+val(c,d)
    b[d]=p;b[a]=0
    let checking=check(b,-s.t)
    let result=terminal.get(a+','+d)
    let v=result?89999*result.win*s.t:h===1?score:-search(-s.t,h-1,-100000,100000,-score,1,pv)
    b[d]=c;b[a]=p
    let why=result?result.end+(v>0?'，立即取胜。':v<0?'，此着判负。':'，本局和棋。'):v>80000?'可迫使对方无棋可走。':checking?'直接将军，迫使对方先应将。':c?'争取吃掉对方的'+sym(c)+'，注意后续兑子。':({
     1:'避开对方火力，注意将帅不能照面。',2:'补士保护九宫和中路。',3:'飞相加强防线，留意象眼。',4:'开出活马，控制更多落点。',5:'争取通路，让车可以横向调动。',6:'调整炮位，寻找合适的炮架。',7:'挺兵争夺空间，为后方大子开路。'
    })[Math.abs(p)]
    rows.push({m:[a,d],v,pv:[[a,d],...pv],why,depth:h})
   }
  }catch(e){if(e!==stop)throw e;break}
  best=rows.sort((a,b)=>b.v-a.v);moves=best.map(r=>r.m)
  if(!actual&&best[0]?.v===89999)break
 }
 return best
}

const courses=[
 ['01 · 兵卒向前','红兵向上、黑卒向下。过河之前每次只前进一步，过河后也可横走。','54-45 35-44 45-36 44-53 36-37'],
 ['02 · 马走日','先直行一格再斜行一格，直行的马腿被占就不能走。试着跳出两匹马。','88-69 1-20 82-65 7-24'],
 ['03 · 相走田','相只能走对角两格，不可过河。中间的象眼必须畅通。','83-67 6-22 67-47'],
 ['04 · 九宫防守','士沿九宫斜线移动，帅每次只走一格直线。补士再平帅。','84-76 5-13 85-84'],
 ['05 · 炮架与吃子','炮平移时不能越子，吃子时必须隔一个炮架。借中兵吃掉中卒。这里只练吃法，实战还要看黑马能否回吃。','64-67 1-20 67-31'],
 ['06 · 车出横线','车走直线，先用马让路，再把车开到通畅的线路。','88-69 7-24 89-88 8-7 88-79'],
 ['中炮对屏风马','中炮直指中卒，黑方双马保中。随后挺兵活马。','70-67 1-20 88-69 7-24 89-88 8-7 56-47'],
 ['顺手炮','双方同侧架中炮。直车抢先占线，横车寻找侧翼突破。','70-67 19-22 88-69 1-20 89-88 0-9'],
 ['列手炮','双方异侧架起中炮。出马护中兵，再出直车。','70-67 25-22 88-69 7-24 89-88 8-7'],
 ['仙人指路','先挺七兵，延迟决定炮的位置。黑方用卒底炮牵制。','56-47 19-20 70-67 6-22 88-69'],
 ['飞相局','先巩固中路，利用稳固的防线逐步出马、开车。','83-67 19-21 88-69 1-20 89-88'],
 ['起马局','跳马控制中心，按对方兵形布置炮位。','88-69 29-38 56-47 7-24 82-65'],
 ['仕角炮','炮靠近仕角，让出二路线，为出车创造条件。','70-68 7-24 88-69 29-38 89-88'],
 ['过宫炮','炮横越中线移到另一翼，集中子力并保留中兵。','70-66 1-20 88-69 7-24 89-88']
].map(([title,text,path])=>({title,text,moves:path.split(' ').map(s=>s.split('-').map(Number))}))
export default {names,explain,make,legal,play,label,analyze,courses,sym,check,rows:10,cols:9,
 status:s=>check(s.b,s.t)?'将军！必须先应将。':'',scale:100,
 rules:'红先。点击己方棋子，再点可达位置。将死或困毙对手获胜。使用练习判例，三次同局面单方长将判负，其余重复判和，连续 120 步未吃子判和。'}
