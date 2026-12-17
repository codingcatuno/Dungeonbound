import { monster, validateMove, fight, finish } from './game.js'

export function join(users, user, now) {
  if (user.player.enemy || user.waiting) throw Error('Finish your current battle first.')
  const other = users.find(u => u.waiting && now - u.seen < 12000)
  user.seen = now
  user.result = ''
  if (!other) {
    user.waiting = true
    return
  }
  other.waiting = false
  const a = other.player.team.map(name => monster(name,other.player,true))
  const b = user.player.team.map(name => monster(name,user.player,true))
  other.player.enemy = { live:user.name, allies:a, foes:b, round:1, first:true }
  user.player.enemy = { live:other.name, allies:b, foes:a, round:1, first:false }
  other.version++
}

// A dropped connection shouldn't count as a win for either person.
export function disconnect(a,b) {
  for (const u of [a,b]) {
    u.player.enemy = null
    u.pick = null
    u.events = []
    u.result = 'Connection lost. Match canceled. No wins or losses added.'
    u.version++
  }
}

export function forfeit(user,other) {
  finish(user.player,false)
  finish(other.player,true)
  user.result = 'You forfeited. Loss recorded.'
  other.result = 'Opponent forfeited. You won! +15 gold and +25 XP.'
  user.pick = other.pick = null
  user.events = other.events = []
  other.version++
}

export function choose(user,other,value) {
  if (user.pick) throw Error('Waiting for the other player.')
  validateMove(user.player.enemy.allies,user.player.potions,value)
  user.pick = value
  if (!other.pick) return

  // Use the same side for speed ties no matter who submitted first.
  const [a,b] = user.player.enemy.first ? [user,other] : [other,user]
  const battle = a.player.enemy
  const events = []
  fight(a.player,a.pick,events,b.player,b.pick)
  a.pick = b.pick = null
  b.events = events.map(e => ({
    ...e, hero:e.enemy, enemy:e.hero, side:e.side === 'hero' ? 'enemy' : 'hero'
  }))
  a.events = events
  if (a.player.enemy) {
    b.player.enemy.allies = battle.foes
    b.player.enemy.foes = battle.allies
    b.player.enemy.round = battle.round
  } else {
    for (const u of [a,b]) {
      const last = u.events.at(-1)
      u.result = last.hero.hp ? 'Victory! +15 gold and +25 XP.' : 'You lost. No gold earned.'
    }
  }
  other.version++
}
