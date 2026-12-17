import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { api } from './api.js'

function setup() {
  const db = new DatabaseSync(':memory:')
  db.exec("CREATE TABLE saves (id INTEGER PRIMARY KEY,data TEXT); INSERT INTO saves VALUES(1,'[]')")
  function client(name,value) {
    const info = api(db,{ action:'register', name, password:'testing123', value })
    let version = info.version
    return (action,value) => {
      const result = api(db,{ token:info.token, version, action, value })
      version = result.version
      return result
    }
  }
  const a = client('Scout','Fighter')
  const b = client('River','Rogue')
  return { db,a,b }
}

function match(a,b) {
  assert.ok(a('join').waiting)
  assert.equal(b('join').player.enemy.live,'Scout')
  assert.equal(a('poll').player.enemy.live,'River')
}

test('both players choose privately and see the same round', () => {
  const {a,b} = setup()
  match(a,b)
  assert.ok(a('fight','Burst').locked)
  assert.throws(() => a('fight','Wave'))
  assert.equal(b('poll').player.enemy.foes[0].hp,104)
  const response = b('fight','Vine')
  const reply = a('poll')
  assert.equal(response.events[0].side,'hero')
  assert.equal(reply.events[0].side,'enemy')
  assert.deepEqual(response.player.enemy.foes,reply.player.enemy.allies)
  a('fight','Burst')
  assert.equal(b('fight','Vine').player.losses,1)
  const winner = a('poll')
  assert.equal(winner.player.gold,40)
  assert.equal(winner.player.wins,1)
  assert.equal(winner.rank,1)
  assert.equal(b('scores').scores[0].name,'Scout')
})

test('a broken connection cancels both sides without affecting records', () => {
  const {db,a,b} = setup()
  match(a,b)
  db.exec("UPDATE saves SET data=json_set(data,'$[1].seen',0)")
  for (const client of [a,b]) {
    const r = client('poll')
    assert.equal(r.player.enemy,null)
    assert.equal(r.player.wins+r.player.losses,0)
    assert.match(r.message,/canceled/)
  }
  match(a,b)
})

test('menu and logout forfeit, leaving the queue does not', () => {
  const {a,b} = setup()
  a('join')
  assert.equal(a('leave').player.losses,0)
  match(a,b)
  assert.equal(b('leave').player.losses,1)
  assert.equal(a('poll').player.wins,1)
  match(a,b)
  assert.ok(a('logout').signedOut)
  assert.equal(b('poll').player.wins,1)
})

test('a failed save keeps the previous session valid', () => {
  const {db,a} = setup()
  db.exec("CREATE TRIGGER fail BEFORE UPDATE ON saves BEGIN SELECT RAISE(ABORT,'test failure'); END")
  assert.throws(() => a('logout'))
  db.exec('DROP TRIGGER fail')
  assert.equal(a('read').name,'Scout')
})

test('equipment, cosmetic, potion count and starter survive login', () => {
  const {db,a} = setup()
  a('buy','Moonlight')
  a('equip','Moonlight')
  a('buy','Potion')
  assert.throws(() => a('buy','Sword'))
  a('logout')
  const r = api(db,{action:'login',name:'Scout',password:'testing123'})
  assert.equal(r.player.starter,'Flint')
  assert.equal(r.player.potions,4)
  assert.equal(r.player.gold,0)
  assert.ok(r.player.moon)
})

test('a potion heals only the player who used it', () => {
  const {a,b} = setup()
  match(a,b)
  a('fight','Wave')
  b('fight','Vine')
  a('poll')
  b('fight','Potion')
  const first = a('fight','Wave').player
  const second = b('poll').player
  assert.equal(first.potions,3)
  assert.equal(second.potions,2)
  assert.equal(first.enemy.allies[0].hp,96)
  assert.equal(second.enemy.allies[0].hp,86)
})
