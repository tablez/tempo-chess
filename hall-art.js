// Small, self-contained board illustrations. No engine or game assets needed.
const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const svg=(w,h,body)=>'<svg aria-hidden="true" viewBox="0 0 '+w+' '+h+'" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>'
const box=(x,y,w,h,c,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>'
const disc=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
const word=(x,y,t,c,size)=>'<text x="'+x+'" y="'+y+'" fill="'+c+'" text-anchor="middle" font-size="'+size+'" font-weight="700">'+t+'</text>'
const path=(d,c,w=1)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>'
const wrap=(t,b)=>'<g transform="'+t+'">'+b+'</g>'
const ink='#183e3b',paper='#fff9e5',gold='#efb754'
const colors=['#dc6848','#4794c1','#edaf3f','#3c9a7a','#986db2','#4ebbc0']
const tile=(c,body)=>box(3,7,90,88,'#183b351f',13)+box(3,3,90,89,c,13)+body
const grid=(n,c)=>times(n,i=>path('M10 '+(10+76*i/(n-1))+'h76M'+(10+76*i/(n-1))+' 10v76',c,1.1))
function stone(x,y,c,r=10){
 return disc(x,y+2.2,r+.4,'#3e281f55')+disc(x,y,r,c===ink?'#0b2424':'#d4cdbd')+disc(x,y-1.5,r-.4,c)+disc(x-r*.27,y-r*.46,r*.29,'#ffffff2f')
}
function knight(c,shadow){
 return '<g fill="'+c+'" stroke="'+ink+'" stroke-width="2.3" stroke-linejoin="round"><path d="M18 79C19 62 44 58 46 38L26 52L14 46L16 35L31 15L29 3L43 10L52 4L52 14C82 23 82 58 76 79Z"/><path d="M52 15Q79 21 82 54L72 49L79 66L69 64L74 78H53Q67 33 52 15Z" fill="'+shadow+'"/><path d="M20 76H75L82 85V90H12V85Z"/><path d="M14 86H80" stroke="'+shadow+'" stroke-width="4"/></g>'+disc(36,24,2.8,ink)+disc(21,40,1.7,ink)+path('M25 45L36 37M46 38L49 31M32 68Q47 60 51 51',ink,2.2)
}
const pawn=(c,d)=>'<path fill="'+c+'" stroke="'+d+'" stroke-width="1.4" d="M9 32Q21 20 13 12H25Q17 20 29 32L33 35V40H5V35Z"/>'+disc(19,10,9,c)+box(10,16,18,3,d,1.5)+box(6,36,26,3,d,1)
function token(x,y,r,t,c){
 return disc(x,y+3,r+1,'#895337')+disc(x,y,r+1,'#ffe9b5')+disc(x,y,r-1,c)+disc(x,y,r-2.6,'#ffdf9b')+disc(x,y,r-4,c)+disc(x,y,r-5,'#ffebb5')+'<g font-family="KaiTi,serif">'+word(x,y+r*.41,t,c,r*1.28)+'</g>'
}
const check=(n,d,c)=>times(n*n,i=>(i+(i/n|0))%2?box(i%n*d,(i/n|0)*d,d+.1,d+.1,c):'')
export function scene(){
 const board=box(0,0,240,240,'#3d8771')+check(8,30,'#75af92')+path('M0 0H240V240H0Z','#a4cdb3',2)
 const plane='translate(31 137) matrix(.92 -.29 .86 .43 0 0)'
 const stars=[[97,32,9],[334,64,7],[147,87,4],[281,10,4],[361,23,3],[59,94,3]].map(([x,y,r])=>path('M'+x+' '+(y-r)+'v'+(r*2)+'m'+(-r)+' '+(-r)+'h'+(2*r),'#ffe2a1',2)).join('')
 const pieces=wrap('translate(108 102) scale(1.55)',pawn('#f9c571','#c68737'))+wrap('translate(271 81) scale(1.95)',pawn(ink,'#0b302c'))+
  wrap('translate(138 7) scale(1.74)',knight('#fff6db','#dab782'))
 return svg(420,202,disc(222,129,118,'#ffffff0a')+disc(222,129,99,'#ffffff09')+stars+wrap('translate(0 11)',wrap(plane,box(0,0,240,240,'#123b37')))+wrap(plane,board)+'<ellipse cx="220" cy="164" rx="105" ry="16" fill="#03262255"/>'+pieces)
}
function art(k){
 if(k==='chess')return tile('#b6daca',wrap('translate(8 8)',check(4,20,'#8dc3b0'))+wrap('translate(6 6) scale(.86)',knight(paper,'#a3beae')))
 if(k==='xiang')return tile('#f5c79b',grid(5,'#b37951')+path('M29 10L67 48M29 48L67 10','#b37951')+token(66,30,21,'將',ink)+token(36,58,28,'帥','#b13920'))
 if(k==='go'||k==='five'){
  const go=k==='go',a=go?[3,5,6,7,9,14,15,18,19,23]:[3,7,8,12,13,16,17,21]
  return tile(go?'#efc888':'#bbd6e6',grid(5,go?'#b2874b':'#759bb3')+a.map((v,i)=>stone(10+v%5*19,10+(v/5|0)*19,go?[0,3,5,7,9].includes(i)?paper:ink:[0,1,3,5].includes(i)?ink:paper,8.6)).join('')+(go?'':disc(48,47,2.7,'#ff984e')))
 }
 if(k==='star'){
  const coords=[[0,-4],[3,-2],[3,2],[0,4],[-3,2],[-3,-2]]
  return tile('#d7ebdf',times(9,j=>times(9,i=>{
   const x=i-4+(j%2)*.5,y=j-4
   if(Math.abs(x)*2>4-Math.abs(y)&&!(Math.abs(y)<=2&&Math.abs(x)*2<=4+Math.abs(y)))return ''
   const col=coords.findIndex(([a,b])=>Math.abs(x-a)+Math.abs(y-b)*.7<=1.3)
   return stone(48+11*x,48+9.5*y,col<0?'#92bea8':colors[col],4.4)
  })))
 }
 if(k==='flight')return tile('#d8e8fa',times(4,i=>box(10+(i%2)*49,10+(i>>1)*49,27,27,colors[i],7))+path('M10 49H86M48 10V85','#80a1bd',3)+wrap('translate(48 48) rotate(36)','<path fill="#fff" stroke="#264d69" stroke-width="2" stroke-linejoin="round" d="M0-39Q5-37 5-28V-10L32 6V14L5 7L4 27L14 33V38L0 35L-14 38V33L-4 27L-5 7L-32 14V6L-5-10V-28Q-5-37 0-39"/>'))
 if(k==='jungle')return tile('#badbb9',box(9,30,78,36,'#6ab6c9',6)+path('M10 40q6 -6 12 0t12 0M63 56q6 -6 12 0t12 0','#ddf9ff',2)+disc(32,27,10,'#a75c21')+disc(64,27,10,'#a75c21')+disc(48,49,27,'#733720')+disc(48,47,26,'#ffb749')+path('M48 24v10M36 27l3 7M60 27l-3 7M24 44l8 3M72 44l-8 3',ink,4)+disc(39,45,3,ink)+disc(57,45,3,ink)+disc(41,57,10,paper)+disc(55,57,10,paper)+disc(48,53,4,ink)+path('M48 55v3l-4 3m4-3 4 3',ink,2))
 if(k==='sudoku')return tile('#b8d2ea',times(9,i=>{
  const x=10+i%3*26,y=10+(i/3|0)*26
  return box(x,y,24,24,i===4?'#f7d26d':i%2?'#e0ebf4':'#fff',3)+word(x+12,y+19,'5 1 98 76'[i],'#244c72',19)
 }))
 if(k==='mines')return tile('#e4d6b6',times(16,i=>box(8+i%4*20,8+(i>>2)*20,18,18,[0,1,4,5,8,12].includes(i)?'#fff3d5':'#bb9969',3))+word(37,43,'2','#307d56',17)+word(17,63,'1','#3569ab',17)+path('M46 73h26M59 26V72',ink,5)+'<path fill="#d54f37" d="M59 18L23 33L59 48Z"/>')
 return tile('#c6d9d8',times(16,i=>{
  const x=7+i%4*21,y=6+(i/4|0)*21
  return i===14?'':box(x,y+2,19,18,'#526f6c',3)+box(x,y,19,18,['#fae4a5','#95d7bf','#9abfec','#f4ad93'][i/4|0],3)+word(x+9.5,y+13,i===15?15:i+1,ink,12)
 }))
}
export const picture=k=>svg(96,96,art(k))
export function glyph(k){
 const d={archive:'M3 4h18v5H3zM5 9v11h14V9M10 13h4',lab:'M3 19V5m0 14h18M6 14l5-6 4 4 6-8M15 4h6v6',progress:'M3 7a2 2 0 012-2h5l2 3h7a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2zM8 14h8m-4-3v6',arrow:'M5 12h14m-6-6 6 6-6 6',star:'M12 2l3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5L7 14.5l-5-5 7-1Z',play:'M7 4v16l13-8Z',sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M7 12a5 5 0 1010 0 5 5 0 10-10 0'}
 return svg(24,24,path(d[k],'currentColor',1.8))
}
