export function score(g){
 const names=g.batXI?.length?g.batXI:g.batting==='Chennai'?['A. Raman','V. Shah','K. Nair','R. Dev','S. Rao','N. Kumar','A. Roy','B. Sen','H. Das','P. Kale','T. Raj']:[]
 let players=Array.from({length:11},(_,i)=>({name:names[i]||'Batter '+(i+1),runs:0,balls:0,fours:0,sixes:0,out:false}))
 let runs=0,w=0,balls=0,a=0,b=1,overs=[]
 for(const e of g.events){
  let o=overs[Math.floor(balls/6)]??={runs:0,w:0}
  if(e==='x'){runs++;o.runs++;continue}
  balls++;let p=players[a];p.balls++
  if(e==='W'){p.out=true;w++;o.w++;a=w+1}
  else{
   runs+=+e;o.runs+=+e;p.runs+=+e
   if(e==='4')p.fours++
   if(e==='6')p.sixes++
   if(+e%2)[a,b]=[b,a]
  }
  if(balls%6===0)[a,b]=[b,a]
 }
 let need=g.target-runs,left=g.overs*6-balls,done=need<=0||!left||w===10
 let result=need<=0?g.batting+' won by '+(10-w)+(w===9?' wicket':' wickets'):done?(need===1?'Match tied':g.bowling+' won by '+(need-1)+(need===2?' run':' runs')):g.batting+' need '+need+' from '+left+(left===1?' ball':' balls')
 return {...g,players:players.slice(0,Math.min(w+2,11)),runs,w,balls,a,b,oversData:overs,done,result,
 time:Math.floor(balls/6)+'.'+balls%6,rate:balls?(6*runs/balls).toFixed(2):'0.00',required:done?'—':(6*need/left).toFixed(2)}
}
