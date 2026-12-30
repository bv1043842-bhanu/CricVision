// Assignment A..K maps to the bowling XI in order. Unknown overs stay uncredited.
export function bowling(g){
 const map = new Map()
 let balls=0, unknown=false
 for(const e of g.events){
  const ov=Math.floor(balls/6), code=g.assignments?.[ov]
  if(e!=='x') balls++
  if(!code||code==='?'){unknown=true;continue}
  const name=g.bowlXI[code.charCodeAt(0)-65]
  if(!map.has(name))map.set(name,{name,balls:0,runs:0,w:0,maidens:0,wide:0})
  const p=map.get(name)
  if(e==='x'){p.wide++;p.runs++;continue}
  p.balls++
  if(e==='W')p.w++
  else p.runs+=Number(e)
  if(balls%6===0 && g.oversData[ov].runs===0)p.maidens++
 }
 return {rows:[...map.values()],unknown}
}

export function makeSquads(React){
 const h=React.createElement
 const key=s=>s.toLowerCase().trim()
 const unit=(b)=>Math.floor(b/6)+'.'+b%6
 function table(headers,rows){
  return h('div',{className:'squadtable'},h('table',null,
   h('thead',null,h('tr',null,...headers.map(x=>h('th',{key:x},x)))),
   h('tbody',null,...rows.map((row,i)=>h('tr',{key:i},...row.map((x,j)=>h('td',{key:j},x)))))))
 }
 function teams(all,team){
  for(const x of all){
   if(key(team)===key(x.batting)&&x.batXI?.length)return x.batXI
   if(key(team)===key(x.bowling)&&x.bowlXI?.length)return x.bowlXI
  }
  return []
 }
 function Editor({g,all,close,save,busy}){
  const [opening]=React.useState(g.revision)
  const [lists,set]=React.useState(()=>[g.batXI?.length?g.batXI:teams(all,g.batting),g.bowlXI?.length?g.bowlXI:teams(all,g.bowling)].map(x=>x.join('\n')))
  const names=lists.map(t=>t.split(/[,\n]/).map(x=>x.trim().replace(/ +/g,' ')).filter(Boolean))
  const issues=names.map(a=>a.length!==11?'Select exactly 11 players':new Set(a.map(key)).size!==11?'Duplicate player name':a.some(x=>!/^\p{L}[\p{L}\p{M}\p{N} .’'-]{0,39}$/u.test(x))?'Use names beginning with a letter, up to 40 characters':'')
  const stale=opening!==g.revision
  return h('div',{className:'xiEditor'},
   h('p',null,'Enter one name per line or paste a comma-separated XI. The first two batters open. Reuse the previous XI or edit it for this match.'),
   g.events&&h('p',{className:'notice'},'Names apply to existing scorecard positions. Keep players in order. Earlier unassigned overs stay unassigned.'),
   h('div',{className:'xiCols'},...[g.batting,g.bowling].map((team,i)=>h('label',{key:i},
    h('strong',null,team),h('span',null,i?'Bowling XI':'Batting order'),
    h('textarea',{value:lists[i],rows:11,maxLength:600,placeholder:'One player per line',onChange:e=>set(lists.map((x,j)=>i===j?e.target.value:x))}),
    h('span',{className:issues[i]?'':'complete'},names[i].length+'/11 · '+(issues[i]||'Ready'))))),
   stale&&h('p',{role:'alert'},'Match changed. Cancel and reopen the editor.'),
   h('div',{className:'buttons'},h('button',{className:'saveXI',disabled:busy||stale||issues.some(Boolean),onClick:()=>save({batXI:names[0],bowlXI:names[1],revision:opening})},'Save playing XIs'),h('button',{onClick:close},'Cancel')))
 }
 function history(all,g){
  const stats=new Map()
  for(const x of all){
   const entry=(team,name)=>{
    const k=JSON.stringify([key(team),key(name)])
    if(!stats.has(k))stats.set(k,{name,team,m:0,r:0,b:0,w:0,bb:0,c:0})
    return stats.get(k)
   }
   for(const [team,xi] of [[x.batting,x.batXI],[x.bowling,x.bowlXI]])for(const name of xi||[])entry(team,name).m++
   if(x.batXI?.length)for(const p of x.players){
    const v=entry(x.batting,p.name);v.r+=p.runs;v.b+=p.balls
   }
   for(const p of bowling(x).rows){
    const v=entry(x.bowling,p.name);v.w+=p.w;v.bb+=p.balls;v.c+=p.runs
   }
  }
  return h('div',null,h('p',null,'Recorded second innings, including live matches. Players are grouped by team and name. M counts appearances in a named XI.'),
   ...[g.batting,g.bowling].map(team=>h('div',{key:team},h('strong',null,team),
    table(['Player','M','Runs','SR','W','Econ'],[...stats.values()].filter(v=>key(v.team)===key(team)).sort((a,b)=>b.r-a.r||b.w-a.w).map(v=>[v.name,v.m,v.r,v.b?(100*v.r/v.b).toFixed(1):'—',v.w,v.bb?(6*v.c/v.bb).toFixed(2):'—'])))))
 }
 return function Squads({g,all,admin,busy,run,api,load,ball}){
  const [edit,open]=React.useState(false),[pick,choose]=React.useState({}),[hist,toggle]=React.useState(false)
  const named=!!g.batXI?.length, over=Math.floor(g.balls/6), fresh=g.balls%6===0&&!g.events.endsWith('x')
  const selected=pick.rev===g.revision?pick.value:''
  const previous=g.assignments?.[over-1],active=g.assignments?.[over]
  const needed=named&&fresh&&!g.done
  const b=bowling(g)
  const save=data=>run(async()=>{await api('games/'+g.id+'/lineups',data);await load();open(false)})
  React.useEffect(()=>{if(!admin)open(false)},[admin])
  return h(React.Fragment,null,
   (named||admin)&&h('section',{className:'squads'},
    h('div',{className:'row'},h('h3',null,'Playing XI'),admin&&!edit&&h('button',{onClick:()=>open(true)},named?'Edit XIs':'Set playing XIs')),
    edit&&admin?h(Editor,{g,all,close:()=>open(false),save,busy}):named?
     h('details',null,h('summary',null,g.batting+' and '+g.bowling+' · 22 players'),
      h('div',{className:'xiCols'},...[g.batting,g.bowling].map((team,i)=>h('div',{key:i},h('strong',null,team),h('ol',null,...(i?g.bowlXI:g.batXI).map(x=>h('li',{key:x},x))))))):
     h('p',null,'Add both teams to track players and bowlers. You can also continue with numbered batters.')),
   admin&&h('section',{className:'squads'},h('h3',null,'Scoring desk'),
    named&&!g.done&&(fresh?h('label',{className:'bowler'},'Bowler for over '+(over+1),
      h('select',{value:selected,onChange:e=>choose({rev:g.revision,value:e.target.value})},
       h('option',{value:''},'Select bowler'),...g.bowlXI.map((name,i)=>h('option',{key:i,value:i,disabled:previous===String.fromCharCode(65+i)},name)))):
     h('p',null,active&&active!=='?'?'Bowling · '+g.bowlXI[active.charCodeAt(0)-65]:'Over already started. Choose a bowler next over.')),
    h('div',{className:'buttons'},...[...'0123456xW','undo'].map(c=>h('button',{key:c,disabled:busy||edit||(c==='undo'?!g.events:g.done||(needed&&selected==='')),onClick:()=>ball(c,needed&&selected!==''?Number(selected):null)},c==='x'?'Wide':c==='W'?'Wicket':c==='undo'?'Undo':c)))),
   named&&h('section',{className:'squads'},h('div',{className:'row'},h('h3',null,'Bowling'),h('small',null,g.bowling)),
    b.rows.length?table(['Bowler','O','M','R','W','Wd','Econ'],b.rows.map(p=>[p.name,unit(p.balls),p.maidens,p.runs,p.w,p.wide,p.balls?(6*p.runs/p.balls).toFixed(2):'—'])):h('p',null,'No deliveries assigned yet.'),
    b.unknown&&h('p',null,'Unassigned overs are excluded from bowling figures.'),
    h('button',{className:'historyXI',onClick:()=>toggle(!hist)},hist?'Hide player history':'Compare player history'),hist&&history(all,g)))
 }
}
