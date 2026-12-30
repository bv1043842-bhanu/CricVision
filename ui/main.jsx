import React,{useState as state,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {score} from './score'
import {makeSquads} from './squads'
const Squads=makeSquads(React)
const demo=window.demo
let token=''
function App(){
 const [rows,set]=state(demo||[]),[id,pick]=state(null),[status,online]=state(demo?'Local demo':'Connecting'),[admin,login]=state(!!demo),[panel,show]=state(''),[error,warn]=state(''),[busy,wait]=state(false),[recap,write]=state({}),[pair,choose]=state([])
 async function api(path,body){
  const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)})
  if(r.status===401){login(false);show('login');throw Error('Sign in with your scorer password.')}
  if(!r.ok)throw Error(r.status===409?'The score changed. Review the latest ball and retry.':r.status===400?'Check team names, player lists, bowler and match settings.':'Service unavailable. Check the server.')
  let t=await r.text();return t?JSON.parse(t):null
 }
 async function load(){
  let data=await api('games')
  set(old=>data.map(g=>old.find(o=>o.id===g.id&&o.revision>g.revision)||g))
 }
 useEffect(()=>{
  if(demo)return
  let socket,timer
  function connect(){
   socket=new WebSocket(location.origin.replace('http','ws')+'/live')
   socket.onopen=()=>{online('Connected');load().catch(()=>online('Offline'))}
   socket.onmessage=()=>load().catch(()=>online('Offline'))
   socket.onclose=()=>{online('Reconnecting');timer=setTimeout(connect,3000)}
  }
  load().catch(()=>online('Offline'));connect()
  return ()=>{clearTimeout(timer);socket.onclose=null;socket.close()}
 },[])
 if(!rows.length)return <main>CricVision · {status}</main>
 const all=rows.map(score),g=all.find(x=>x.id===id)||all[0],p=g.players
 function select(n){pick(n);choose([]);show('');warn('')}
 async function run(fn){
  wait(true);warn('')
  try{await fn()}catch(e){warn(e.message);if(!demo)await load().catch(()=>{})}finally{wait(false)}
 }
 function ball(event,bowler){run(async()=>{
  if(demo)set(rows.map(x=>x.id!==g.id?x:{...x,events:event==='undo'?x.events.slice(0,-1):x.events+event,revision:x.revision+1}))
  else {await api('games/'+g.id,{event,bowler,revision:g.revision});await load()}
 })}
 function submit(e){
  e.preventDefault()
  let data=Object.fromEntries(new FormData(e.target))
  run(async()=>{
   if(panel==='login'){token=(await api('login',data)).token;login(true);show('');return}
   if(data.batting.trim().toLowerCase()===data.bowling.trim().toLowerCase())throw Error('Choose different teams.')
   data.target=+data.target;data.overs=+data.overs
   if(demo)set([{...data,id:rows[0].id+1,events:'',revision:0},...rows])
   else{await api('games',data);await load()}
   select(null)
  })
 }
 const rate=x=>x.balls?(x.runs*100/x.balls).toFixed(1):'—'
 const key=g.id+'-'+g.revision
 let best=p.reduce((a,b)=>a.runs>=b.runs?a:b)
 const summary=g.result+'. '+best.name+' leads with '+best.runs+' off '+best.balls+'. '+p.reduce((n,x)=>n+x.fours+x.sixes,0)+' boundaries so far.'
 return <>
 <header><nav><strong><i/>CricVision</strong><span className="status">● &nbsp;{status}</span>
 {admin?<><button onClick={()=>show('new')}>＋ New chase</button>{!demo&&<button onClick={()=>{token='';login(false);show('')}}>Sign out</button>}</>:<button onClick={()=>show('login')}>Scorer login</button>}</nav></header>
 <main>
 <div className="row"><h1>Match centre</h1><small>SECOND INNINGS</small></div>
 {error&&<p role="alert">{error}</p>}
 {panel&&<form onSubmit={submit}>
 {panel==='login'?<label>Scorer password<input autoFocus type="password" required name="password"/></label>:<>
 {['batting','bowling'].map(k=><label key={k}>{k} team<input required name={k} pattern="[A-Za-z][ A-Za-z0-9\-]{0,39}" /></label>)}
 <label>Target<input type="number" name="target" min="1" max="1000" required defaultValue="160"/></label>
 <label>Overs<input type="number" name="overs" min="1" max="50" required defaultValue="20"/></label></>}
 <button disabled={busy}>{panel==='login'?'Sign in':'Create'}</button><button type="button" onClick={()=>{show('');warn('')}}>Cancel</button></form>}
 <div className="layout"><div>
 <section className="hero"><small>{g.done?'FINAL':'●  LIVE'} &nbsp; / &nbsp; {g.overs} OVERS &nbsp; / &nbsp; TARGET {g.target}</small>
 <h2>{g.batting} <em>vs</em> {g.bowling}</h2>
 <div className="total">{g.runs}/{g.w} <span>{g.time} ov</span></div>
 <b>{g.result}</b>
 <div className="tail">CRR <strong>{g.rate}</strong> RRR <strong>{g.required}</strong></div></section>
 <section className="strip"><b>Last 6 deliveries</b><div>{[...g.events.slice(-6)].map((c,i)=><span className={'chip c'+c} key={i}>{c==='x'?'Wd':c}</span>)}{!g.events&&'Awaiting first ball'}</div></section>
 <Squads key={g.id} g={g} all={all} admin={admin&&!demo} busy={busy} run={run} api={api} load={load} ball={ball}/>
 <section><div className="row"><h3>Batting</h3><small>COMPARE TWO</small></div>
 <table><thead><tr>{['Batter','R','B','4s','6s','SR'].map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{p.map((x,i)=><tr key={i}><td><label><input type="checkbox" checked={pair.includes(i)} onChange={()=>choose(pair.includes(i)?pair.filter(j=>j!==i):[...pair.slice(-1),i])}/>{x.name}{!g.done&&g.a===i?' *':''}{x.out&&<em> out</em>}</label></td><td><b>{x.runs}</b></td><td>{x.balls}</td><td>{x.fours}</td><td>{x.sixes}</td><td>{rate(x)}</td></tr>)}</tbody></table>
 {pair.length===2&&pair.every(i=>p[i])&&<div className="compare">{pair.map(i=><div key={i}>{p[i].name} · {p[i].runs} runs · {rate(p[i])} SR<progress max={Math.max(1,...pair.map(j=>p[j].runs))} value={p[i].runs}/></div>)}</div>}
 </section></div>
 <aside><section><h3>Matches & history</h3>{all.map(x=><button className={'match '+(x.id===g.id?'active':'')} key={x.id} onClick={()=>select(x.id)}><small>{x.done?'FINAL':'● LIVE'} · #{x.id}</small><div className="row"><b>{x.batting} v {x.bowling}</b><strong>{x.runs}/{x.w}</strong></div>{x.result}</button>)}</section>
 <section><div className="row"><h3>Runs by over</h3><small>LAST 10</small></div>
 <div className="bars">{g.oversData.slice(-10).map((x,i,arr)=><div key={i} title={x.w+' wickets'}><b>{x.runs}</b><div style={{height:Math.max(3,80*x.runs/Math.max(1,...arr.map(o=>o.runs))),background:x.w?'#ef805f':'#0a997e'}}/>{g.oversData.length-arr.length+i+1}</div>)}{!g.events&&'No overs yet'}</div><small>Orange marks a wicket</small></section>
 <section><h3>Match brief</h3><p>{recap[key]||summary}</p>
 {!demo&&<button disabled={busy} onClick={()=>run(async()=>{
  let text
  try{text=(await api('games/'+g.id+'/summary')).summary}catch{text='AI unavailable. '+summary}
  write({[key]:text})
 })}>Generate AI recap</button>}</section></aside></div>
 <footer>Manual scoring · Opening fixtures are fictional · * On strike{demo?' · Changes reset on reload':''}</footer>
 </main></>
}
createRoot(document.getElementById('root')).render(<App/>)
