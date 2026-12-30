import test from 'node:test'
import assert from 'node:assert/strict'
import {score} from './score.js'
import {bowling} from './squads.js'

const play=(events, target=30, assignments='AB')=>score({
  batting:'Harbour',bowling:'Valley',overs:2,events,target,assignments,
  batXI:['Ari','Sam','Lee'],bowlXI:['Kai','Ash']
})

test('wide scores a run without consuming a ball',()=>{
  const g=play('x4',5)
  assert.equal(g.time,'0.1')
  assert.equal(g.result,'Harbour won by 10 wickets')
  assert.equal(g.players[0].runs,4)
  assert.equal(bowling(g).rows[0].wide,1)
})
test('a single rotates strike, a wicket brings the next batter',()=>{
  const g=play('1W4')
  assert.equal(g.players[1].out,true)
  assert.equal(g.players[2].runs,4)
  assert.equal(g.players[2].name,'Lee')
})
test('one wicket and one run use singular margins',()=>{
  assert.equal(play('W'.repeat(9)+'1',1).result,'Harbour won by 1 wicket')
  assert.equal(play('0'.repeat(12),2).result,'Valley won by 1 run')
  assert.equal(play('0'.repeat(12),1).result,'Match tied')
})
test('wicket maiden and a partially completed over',()=>{
  const b=bowling(play('W00000x4'))
  assert.equal(b.rows[0].maidens,1)
  assert.equal(b.rows[0].w,1)
  assert.equal(b.rows[1].runs,5)
  assert.equal(b.rows[1].balls,1)
})
test('unassigned deliveries do not count against the next bowler',()=>{
  const b=bowling(play('4444441',50,'?B'))
  assert.equal(b.unknown,true)
  assert.equal(b.rows.length,1)
  assert.equal(b.rows[0].runs,1)
})
