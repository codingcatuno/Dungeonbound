import test from 'node:test'
import assert from 'node:assert/strict'
import { newPlayer, play, classes, begin, damage } from './game.js'

function walk(p, path) {
  const directions = { w:'up', a:'left', s:'down', d:'right' }
  for (const key of path) play(p, 'move', directions[key])
}

test('walls stop movement and a chest only pays once', () => {
  const p = newPlayer('Fighter')
  assert.throws(() => walk(p, 'a'))
  walk(p, 'ddad')
  assert.equal(p.gold, 45)
  assert.equal(p.potions, 4)
})

test('gear has to be bought before it can be equipped', () => {
  const p = newPlayer('Mage')
  assert.throws(() => play(p, 'equip', 'Sword'))
  play(p, 'buy', 'Sword')
  play(p, 'equip', 'Sword')
  assert.equal(p.weapon, 'Sword')
  assert.throws(() => play(p, 'buy', 'Potion'))
  assert.equal(p.gold, 0)
})

test('matchups double or halve move power', () => {
  for (const [type,strong,weak] of [['Fire','Grass','Water'],['Grass','Water','Fire'],['Water','Fire','Grass']]) {
    const move = { type, power:20 }
    assert.equal(damage(move,{type:strong}),40)
    assert.equal(damage(move,{type:weak}),10)
    assert.equal(damage(move,{type}),20)
  }
})

test('a faster rival acts first and a potion takes the turn', () => {
  const p = newPlayer('Fighter')
  begin(p,'S',1)
  const events = []
  play(p,'fight','Wave',events)
  assert.deepEqual(events.map(e => e.side),['enemy','hero'])
  assert.equal(p.enemy.allies[0].moves[1].pp,7)
  const before = p.enemy.foes[0].hp
  play(p,'fight','Potion')
  assert.equal(p.enemy.foes[0].hp,before)
  assert.equal(p.potions,2)
  assert.throws(() => play(p,'buy','Potion'))
})

test('one starter, up to three active teammates, switching takes a turn', () => {
  const p = newPlayer('Fighter')
  p.gold = 100
  assert.throws(() => play(p,'equip',p.starter))
  for (const name of ['Brook','Briar','Dusk']) play(p,'buy',name)
  play(p,'equip','Brook')
  play(p,'equip','Briar')
  assert.throws(() => play(p,'equip','Dusk'))
  begin(p,'G',1)
  play(p,'fight','Brook')
  assert.equal(p.enemy.allies[0].name,'Brook')
  assert.equal(p.enemy.foes[0].hp,52)
  p.enemy.allies[0].hp = 1
  play(p,'fight','Wave')
  assert.equal(p.enemy.allies[0].name,'Flint')
})

test('a loss gives no gold and the next fight starts fresh', () => {
  const p = newPlayer('Fighter')
  begin(p,'W',1)
  p.enemy.allies[0].hp = 1
  play(p,'fight','Burst')
  assert.equal(p.losses,1)
  assert.equal(p.gold,25)
  begin(p,'W',1)
  const m = p.enemy.allies[0]
  assert.equal(m.hp,m.maxHp)
  m.moves[3].pp = 0
  assert.throws(() => play(p,'fight','Burst'))
})

for (const role of Object.keys(classes)) {
  test(role+' can clear the first floor and level up', () => {
    const p = newPlayer(role)
    play(p,'buy','Sword')
    play(p,'equip','Sword')
    for (const path of ['ddddd','dddwwwwaa','aawwaa','ddssddddww']) {
      walk(p,path)
      assert.ok(p.enemy)
      assert.equal(p.enemy.allies[0].name,p.starter)
      while (p.enemy) {
        const type = p.enemy.foes[0].type
        play(p,'fight',{Fire:'Wave',Grass:'Spark',Water:'Vine'}[type])
      }
      if (p.gold >= 25 && p.armor === 'Leather') {
        play(p,'buy','Chainmail')
        play(p,'equip','Chainmail')
      }
      if (p.gold >= 20 && p.team.length === 1) {
        play(p,'buy','Dusk')
        play(p,'equip','Dusk')
      }
    }
    assert.equal(p.wins,4)
    assert.equal(p.level,2)
    assert.ok(p.finished)
    play(p,'next')
    assert.equal(p.floor,2)
    assert.deepEqual(p.cleared,[])
  })
}
