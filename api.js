import { newPlayer, play, map, shop, classes } from './game.js'
import { join, choose, disconnect, forfeit } from './live.js'

import { scryptSync } from 'node:crypto'

function hash(password,salt) {
  return scryptSync(password,salt,32).toString('hex')
}

function account(users,body) {
  const { name, password, value, action } = body
  if (typeof name !== 'string' || !/^[a-zA-Z0-9_]{3,18}$/.test(name))
    throw Error('Use 3–18 letters, digits or underscores.')
  if (typeof password !== 'string' || password.length < 8 || password.length > 100)
    throw Error('Use 8–100 characters for your password.')
  let user = users.find(u => u.name.toLowerCase() === name.toLowerCase())
  if (action === 'register') {
    if (user) throw Error('Username taken.')
    const salt = crypto.randomUUID()
    const player = newPlayer(value)
    user = { name, salt, password:hash(password,salt), player, version:0 }
    users.push(user)
  } else if (!user || hash(password,user.salt) !== user.password) {
    throw Error('Incorrect username or password.')
  }
  user.token = crypto.randomUUID()
  user.expiry = Date.now() + 86400000
  return user
}

function scoresFor(users) {
  return users.map(({ name,player }) => ({
    name, wins:player.wins, level:player.level, floor:player.floor
  })).sort((a,b) => b.wins-a.wins || a.name.localeCompare(b.name))
}

function update(users,body) {
  const { action,value,token } = body
  const signingIn = action === 'register' || action === 'login'
  const now = Date.now()
  const user = signingIn ? account(users,body) :
    users.find(u => token && u.token === token && u.expiry > now)
  if (!user) return { signedOut:true, classes }

  const player = user.player
  const other = users.find(u => u.name === player.enemy?.live)
  let message = ''
  let events = []
  const expired = other && now - Math.min(user.seen,other.seen) >= 12000
  if (expired) disconnect(user,other)
  if (user.waiting && now - user.seen >= 12000) user.waiting = false
  if (other || user.waiting) user.seen = now
  if (action === 'leave' || action === 'logout') {
    if (player.enemy?.live) forfeit(user,other)
    user.waiting = false
    user.version++
    if (other) message = user.result
    if (action === 'logout') {
      user.token = null
      return { signedOut:true, classes, message }
    }
  } else if (!expired && !signingIn && !['poll','scores','read'].includes(action)) {
    if (body.version !== user.version) throw Error('Game updated. Try again.')
    user.result = ''
    if (action === 'join') join(users,user,now)
    else if (user.waiting) throw Error('Leave the queue first.')
    else if (other) {
      if (action !== 'fight') throw Error('Finish the match first.')
      if (value === 'retreat') forfeit(user,other)
      else choose(user,other,value)
    } else {
      message = play(player,action,value,events)
    }
    user.version++
  }

  if (user.events?.length) {
    events = user.events
    user.events = []
  }
  if (user.result && !message) message = user.result
  user.result = ''
  const scores = scoresFor(users)
  const result = {
    name:user.name, player, version:user.version, events, message,
    waiting:!!user.waiting, locked:!!user.pick, rank:scores.findIndex(s => s.name === user.name)+1
  }
  if (action === 'scores') result.scores = scores
  if (signingIn) Object.assign(result,{ token:user.token, map, shop, classes })
  return result
}

// Save both players together so the score can't update for just one side.
export function api(db,body) {
  if (body.action === 'load') return { signedOut:true, classes }
  const row = db.prepare('SELECT data FROM saves WHERE id=1').get()
  const users = JSON.parse(row.data)
  const result = update(users,body)
  const data = JSON.stringify(users)
  if (data !== row.data || body.action === 'logout') {
    db.prepare('UPDATE saves SET data=? WHERE id=1').run(data)
  }
  return result
}
