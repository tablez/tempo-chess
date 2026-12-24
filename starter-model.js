import flight,{build} from './flight.js?rev=zc27'
import star from './star.js?rev=zc11'
import jungle from './jungle.js?rev=zc11'

export const games={flight,star,jungle}
export const titles={
 flight:['第一次起飞','掷六再出发','同色跳跃','拦截对手','叠机与分离','精准降落'],
 star:['走出营地','借自己的棋','借对手的棋','连续两跳','转向三跳','最后一子'],
 jungle:['以强吃弱','小鼠入水','鼠象相克','狮虎跃河','反用陷阱','直取兽穴']
}
const wet=i=>i>=21&&i<42&&[1,2,4,5].includes(i%7)
const trapped=i=>[52,58,60].includes(i)
const label=(s,m)=>jungle.label(s,m)
function zoo(i,j){
 const s=jungle.make();s.b.fill(0)
 // Small positions isolate the point of each lesson. Keep an opposing animal alive.
 const layouts=[
  ['44:5 45:-3 48:2 8:-7','43:2 44:-4 47:6 40:-1 46:-5 12:-7','46:4 45:-4 49:2 50:-5 6:-7'],
  ['21:1 42:4 14:-5','24:1 31:-2 48:7 5:-4','41:1 34:-8 42:3 8:-2'],
  ['43:1 44:-8 47:6 12:-5','24:8 31:-1 42:1 43:-8 20:-6','18:1 17:-8 46:8 45:-1 14:-4'],
  ['21:6 48:4 6:-3','24:7 23:-1 42:4 12:-3','15:7 29:-1 19:6 6:-3'],
  ['51:2 52:-8 42:7 14:-4','57:3 58:-7 46:4 20:-5','53:1 60:-6 43:4 44:-8 0:-2'],
  ['10:2 11:-1 42:6 0:-8','4:1 5:-8 49:5 7:-2','2:4 9:-2 21:6 20:-8']
 ]
 for(const pair of layouts[i][j].split(' ')){
  const [p,v]=pair.split(':').map(Number)
  s.b[p]=v
 }
 s.trail=[s.b.join('')+'r']
 const jump=m=>Math.abs(m[0]-m[1])!==1&&Math.abs(m[0]-m[1])!==7
 const rule=[
  '比大小时，大吃小，同级也能吃。每次只走上下左右的一格。',
  '只有鼠能进河。水里的鼠不能直接吃岸上的动物，岸上的也不能隔水吃它。',
  '陆地上，最小的鼠可以吃最大的象，象却不能反吃鼠。陷阱另算。',
  '狮、虎能沿直线越过整条河。途中有任意一只鼠就会被挡住。',
  '己方兽穴旁的三个橙色陷阱能削弱敌子。敌子陷入后，再小的己子也能吃它。',
  '只要走进对方兽穴就赢。红方目标是上方金色兽穴，不能进入自己的兽穴。'
 ][i]
 const goal=['用红方动物吃掉一只黑子。','让红鼠从岸上走进水里。','用红鼠吃掉黑象。','让一只红方动物一次跳过整条河。','吃掉落入红方陷阱的黑子。','这步直接占领黑方兽穴。'][i]
 const hint=['沿横竖方向，找相邻且不比你强的黑子。','看红鼠旁边的蓝色空格。','鼠和象要在陆地上相邻。','从狮或虎向对岸画直线，避开有鼠的河道。','看下方兽穴周围橙色格子上的黑子。','黑方兽穴在 D9，哪颗红子紧挨着它？'][i]
 const test=([a,d],next)=>[s.b[d]<0,s.b[a]===1&&wet(d),s.b[a]===1&&s.b[d]===-8,jump([a,d]),s.b[d]<0&&trapped(d),next.win===1&&d===3][i]
 function explain(m,next,ok){
  const [a,d]=m,action=label(s,m)
  if(ok)return action+'。'+['吃掉黑'+jungle.sym(s.b[d])+'，同级或比它强就能吃。','鼠能沿河游动，再从空岸上岸。','鼠克象，别只看体型。','越过空河，直接落到对岸。','陷阱让黑'+jungle.sym(s.b[d])+'失去保护。','占领兽穴，立即取胜。'][i]
  return action+'。'+(s.b[d]?'这步能吃子，但目标还没达成。':'这步可以移动。')+hint
 }
 function illegal(a,d){
  if(a==null)return '先选红方动物，再点它的落点。'
  if(d===59)return '不能走进自己的兽穴。'
  if(wet(d)&&s.b[a]!==1)return '只有鼠能下水。狮虎要直接点对岸。'
  if(s.b[d]<0&&wet(d)!==wet(a))return '水陆之间不能直接吃子，先从空格上岸。'
  if([6,7].includes(s.b[a])&&jump([a,d])&&(a%7===d%7||Math.floor(a/7)===Math.floor(d/7))){
   const step=Math.sign(d-a)*(a%7===d%7?7:1)
   for(let p=a+step;p!==d;p+=step)if(wet(p)&&s.b[p])return '河里有鼠挡路，狮虎不能从它头顶跳过。'
  }
  if(s.b[d]<0&&!jump([a,d]))return s.b[a]===8&&s.b[d]===-1?'象不能吃鼠。':'对方更强，除非它在你的陷阱里。'
  return '通常只能横竖走一格，不能走斜线。'
 }
 return {s,rule,goal,hint,test,explain,illegal,route:m=>m}
}

const points=star.layout().points
function geometry(path){
 const vec=path.slice(1).map((d,j)=>points[d].map((v,i)=>Math.round((v-points[path[j]][i])*100)))
 const leaps=Math.hypot(...vec[0])>150
 const bend=vec.some(([x,y])=>x!==vec[0][0]||y!==vec[0][1])
 return {leaps,bend,count:leaps?vec.length:0}
}
function jump(i,j){
 const s=star.make()
 if(i||j){
  s.b.fill(0)
  const red=[[[80,82],[91,89],[71,68]],[[80,69],[79,68],[82,72]],[[80,84],[90,94],[58,61]],[[80,69],[82,72],[78,67]],[[80,69,29],[82,72,30],[78,67,27]]]
  const blue=[[[40],[41],[53]],[[70],[69],[71]],[[69],[78],[48]],[[49],[53],[47]],[[50],[53],[48]]]
  if(i<5){
   for(const a of red[i][j])s.b[a]=1
   for(const a of blue[i][j])s.b[a]=-1
  }else{
   s.b.fill(1,0,10);s.b.fill(-1,111,121)
   s.b[[3,5,4][j]]=0
   s.b[[16,16,15][j]]=1
  }
 }
 const rule=['左右和斜向共有六个方向。相邻空位能走一步，红方要往上方蓝营靠近。','沿直线隔一子跳到空位。跳过去后，中间的棋子留在原地。','跳板不分颜色。对方棋子也可以帮你前进，它不会被吃掉。','落地后还能隔一子继续跳。选起点后直接点最后的落点。','每跳一段都可以换方向。看清连续的跳板和它们后面的空位。','红方十颗棋子全部进入上方三角营地才赢。营内挪动不能增加进营数量。'][i]
 const goal=['把一颗红子往上方走一格，不能跳。','借一颗红子，往上方跳一段。','只借一颗蓝子，往上方跳一段。','往上方连续跳两段，直接点终点。','转向连跳三段，一次落到终点。','把最后一颗红子送进蓝营，直接获胜。'][i]
 const hint=['选前排红子，找上方紧邻的空位。','沿着两颗红子连成的直线向前看。','先看蓝子后面有没有空位。','每隔一颗棋子要有一个空位，数出两个落点。','用前两颗跳板改变方向，再找第三颗。','找三角形里唯一的空格，倒推哪颗红子能跳进来。'][i]
 function test([a,d],next){
  const g=geometry(next.route),up=points[d][1]<points[a][1]
  if(!i)return !g.leaps&&up
  if(i===5)return next.win===1
  if(i===4)return g.count===3&&g.bend
  if(i===3)return g.count===2&&up
  const mid=points.findIndex(([x,y])=>Math.abs(2*x-points[a][0]-points[d][0])<.001&&Math.abs(2*y-points[a][1]-points[d][1])<.001)
  return g.count===1&&up&&s.b[mid]===(i===1?1:-1)
 }
 function explain(m,next,ok){
  const {count,bend}=geometry(next.route)
  const lead=(count?(bend?'转向':'')+'跳了 '+count+' 段':'相邻走了一格')+'。'
  return lead+(ok?['前进一步，也能给身后的棋子腾出落点。','红子留在原地，下一回合还可以借它跳。','对方的子也能成为你的跳板。','两跳只用一个回合。','看棋盘上的折线，每段的中间都隔一子。','十颗红子全部到位。'][i]:hint)
 }
 return {s,goal,hint,rule,test,explain,route:m=>star.preview(s.b,...m),illegal:a=>a==null?'先点一颗红子。':'落点必须为空。每一跳都要恰好隔一子，单步走不能和跳跃混用。'}
}

function runway(i,j,previous){
 const planes=[
  [[-1,-1,6,13],[-1,11,17,-1],[14,-1,-1,5]],
  [[-1,6,13,17],[5,-1,12,23],[6,17,25,-1]],
  [[2,8,9,14],[5,11,15,25],[10,17,23,37]],
  [[7,13,18,28],[7,14,23,35],[2,5,7,13]],
  [[7,7,10,24],[5,13,13,27],[5,9,21,21]],
  [[57,57,54,56],[56,57,57,53],[57,57,51,56]]
 ]
 const q=i===0&&j!==2
 const dice=[[2,4,6],[6,6,6],[2,1,3],[3,5,2],[2,4,1],[3,4,6]]
 const die=previous?(i===1?[3,4,5][j]:1):dice[i][j]
 const p=planes[i][j].slice()
 const rivals=i===3?[[36,-1,21,5],[3,45,45,17],[13,3,34,50]][j]:[-1,-1,-1,-1]
 const s=previous||build(p.concat(rivals),1,q)
 const rule=['轻松模式掷 2、4、6 能起飞。经典模式只有 6 可以。起飞这一步只到起点，不再走骰子上的格数。','掷出 6 点可以再掷一次。先从机库起飞一架，再用下一次点数移动它。','红机在外圈前 44 步落到同色格，会自动多跳 4 格。只跳一次。','最终落点有对方飞机时，把它们全部撞回机库。飞越途中不会撞机。','同色飞机可以叠放，数字表示架数。移动时只飞走一架。','彩色跑道要刚好落在终点。点数过大时，到终点后会往回走多出来的格数。'][i]
 const goal=previous?(i===1?'用续掷点数移动刚起飞的那架。':'再飞最后一架，让四架全部到达。'):['按本局起飞规则，从机库起飞一架。','掷 6 起飞，然后再飞一次。','选一架能触发同色跳跃的飞机。','选一架能撞回对方的飞机。','拆开一叠飞机，让其中一架前进。','选正好能抵达终点的飞机，避免反弹。'][i]
 const hint=previous?(i===1?'从红色起点上的飞机出发。':'剩最后一架，离终点还有一格。'):['找右下方红色机库里还没出发的飞机。','先选机库里的飞机，掷 6 后轮到你再走。','先数完骰子的步数，看最后一格是不是红色。','先算同色跳跃，再看最终落点上的蓝机。','看棋盘上的 ×2。点它后原地还会剩一架。','从终点往回倒数。起始格不算第一步。'][i]
 const test=([a,d],next)=>{
  if(previous&&i===1)return a===1
  return [a>=64,a>=64,next.route.length>die+1,s.b[d]<0,s.b[a]>1,d===57][i]
 }
 function explain([a,d],next,ok){
  const desc=d===57?'准确到达。':s.b[d]<0?'撞回 '+(-s.b[d])+' 架蓝机。':a>=64?'从机库到起点。':next.route.length>die+1?'前进 '+die+' 格，再跳 4 格。':next.route.includes(57)?'越过终点，折返 '+(57-d)+' 格。':'前进 '+die+' 格。'
  return desc+(ok?(next.win?'四架全部到达，红方获胜！':previous?'刚起飞的飞机已经离开起点。':['这次没有额外移动。','掷到 6 点，你还可以再掷一次。','比较一下路线末尾那段额外的跳跃。','落点上的对手机群回到了机库。','原位置还留着一架。','到达的飞机不再参与移动。'][i]):hint)
 }
 return {s,die,goal,rule,hint,test,explain,route:m=>flight.play(s,m).route,illegal:()=> '掷完教学骰子后，点能移动的红机。'}
}
export function exercise(k,i,j,previous=null){
 const g=games[k],base=k==='flight'?runway(i,j,previous):k==='star'?jump(i,j):zoo(i,j)
 const moves=g.legal(base.s,base.die)
 const judge=m=>{
  const after=g.play(base.s,m)
  const ok=base.test(m,after)
  const again=k==='flight'&&ok&&!previous&&(i===1||i===5&&j===2)
  return {after,ok,again,why:base.explain(m,after,ok)}
 }
 const answers=moves.filter(m=>judge(m).ok)
 if(!answers.length)throw Error('请核对课程 '+k+i+j)
 return {...base,k,g,i,j,title:titles[k][i],moves,judge,answers}
}
