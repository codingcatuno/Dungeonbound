const classes = {
  Fighter: { starter:'Flint', type:'Fire', hp:100, speed:12 },
  Mage: { starter:'Brook', type:'Water', hp:110, speed:10 },
  Rogue: { starter:'Briar', type:'Grass', hp:90, speed:16 }
}

const creatures = {
  Flint: classes.Fighter, Brook: classes.Mage, Briar: classes.Rogue,
  Dusk: { type:'Fire', hp:85, speed:19 },
  Goblin: { type:'Grass', hp:52, speed:9 },
  Skeleton: { type:'Water', hp:66, speed:14 },
  Warden: { type:'Fire', hp:96, speed:13 }
}
const beats = { Fire:'Grass', Grass:'Water', Water:'Fire' }
const enemies = { G:['Goblin'], S:['Skeleton','Goblin'], W:['Warden','Skeleton','Goblin'] }
const shop = {
  Potion:    { price:10, type:'item', icon:'Potion', bonus:35, info:'Restore 35 HP' },
  Dagger:    { price:0,  type:'weapon', icon:'Sword', bonus:2 },
  Sword:     { price:25, type:'weapon', icon:'Sword', bonus:10 },
  Axe:       { price:55, type:'weapon', icon:'Sword', bonus:20 },
  Leather:   { price:0,  type:'armor', icon:'Armor', bonus:4 },
  Chainmail: { price:25, type:'armor', icon:'Armor', bonus:16 },
  Plate:     { price:55, type:'armor', icon:'Armor', bonus:32 },
  Training:  { price:30, type:'upgrade', icon:'Sword', info:'+10 Burst power' },
  Moonlight: { price:15, type:'theme', icon:'Dusk', info:'Blue battle background' }
}
for (const item of Object.values(shop)) {
  if (item.type === 'armor') item.info = '+' + item.bonus + ' max HP'
  if (item.type === 'weapon') item.info = '+' + item.bonus + ' move power'
}
for (const name of ['Flint','Brook','Briar','Dusk']) {
  const m = creatures[name]
  const info = m.type + ' · ' + m.hp + ' HP · Speed ' + m.speed
  shop[name] = { price:20, type:'monster', icon:name, info }
}

const map = [
  '###########',
  '#..G...#.W#',
  '#.###..#..#',
  '#...#..S..#',
  '###.#.###.#',
  '#...#...C.#',
  '#.###.###.#',
  '#..C..G...#',
  '###########'
]

function check(ok, message) {
  if (!ok) throw Error(message)
}

function newPlayer(role) {
  check(typeof role === 'string' && Object.hasOwn(classes, role), 'Pick a starter.')
  const starter = classes[role].starter
  return {
    role, starter, team:[starter], x:1, y:7, level:1, xp:0, gold:25,
    wins:0, losses:0, floor:1, weapon:'Dagger', armor:'Leather',
    items:['Dagger','Leather',starter], potions:3, cleared:[],
    enemy:null, finished:false, moon:false
  }
}

function monster(name, p, friendly) {
  const base = creatures[name]
  let hp = base.hp + (p.floor - 1) * 6
  let bonus = 0
  if (friendly) {
    hp = base.hp + shop[p.armor].bonus + (p.level - 1) * 8
    bonus = shop[p.weapon].bonus + (p.level - 1) * 2
  }
  const extra = friendly && p.items.includes('Training') ? 10 : 0
  const moves = [
    { name:'Spark', type:'Fire', power:14+bonus, pp:8 },
    { name:'Wave', type:'Water', power:14+bonus, pp:8 },
    { name:'Vine', type:'Grass', power:14+bonus, pp:8 },
    { name:'Burst', type:base.type, power:22+bonus+extra, pp:2 }
  ]
  return { name, type:base.type, speed:base.speed, hp, maxHp:hp, moves }
}

function begin(p, tile, spot) {
  p.enemy = {
    allies:p.team.map(name => monster(name,p,true)),
    foes:enemies[tile].map(name => monster(name,p,false)),
    spot, round:1, boss:tile === 'W'
  }
}
function move(p, direction) {
  const steps = { up: [0,-1], down: [0,1], left: [-1,0], right: [1,0] }
  check(Object.hasOwn(steps, direction), 'Pick a direction.')
  const [dx, dy] = steps[direction]
  const tile = map[p.y + dy][p.x + dx]
  check(tile !== '#', 'A wall blocks the way.')
  p.x += dx
  p.y += dy
  const spot = p.y * map[0].length + p.x
  if (p.cleared.includes(spot)) return ''
  if (tile === 'C') {
    p.gold += 20
    p.potions++
    p.cleared.push(spot)
    return 'Chest opened! +20 gold and a potion.'
  }
  if (enemies[tile]) {
    begin(p,tile,spot)
    return 'Battle started!'
  }
  return ''
}

function damage(move, target) {
  if (beats[move.type] === target.type) return move.power * 2
  if (beats[target.type] === move.type) return move.power / 2
  return move.power
}

function finish(p, won) {
  if (!won) {
    p.losses++
    p.enemy = null
    p.x = 1
    p.y = 7
    return 'Defeated. No gold earned. Your team recovered at camp.'
  }
  p.wins++
  p.gold += 15
  p.xp += 25
  if (!p.enemy.live) {
    p.cleared.push(p.enemy.spot)
    p.finished = p.enemy.boss
  }
  p.enemy = null
  let message = 'Victory! +15 gold and +25 XP.'
  if (p.xp >= 100) {
    p.xp -= 100
    p.level++
    message += ' Level up! HP restored.'
  }
  return message
}

// The first monster in each array is the one fighting.
function switchIn(team, index) {
  const next = team.splice(index, 1)[0]
  team.unshift(next)
}

function validateMove(team, potions, choice) {
  const hero = team[0]
  const action = hero.moves.find(move => move.name === choice)
  const swap = team.findIndex(m => m.name === choice)
  if (choice === 'Potion') check(potions && hero.hp < hero.maxHp,'Cannot heal right now.')
  else if (swap > 0) check(team[swap].hp,'That monster fainted.')
  else check(action && action.pp, 'Pick a move with PP left.')
}

function takeTurn(owner, team, target, choice) {
  const active = team[0]
  if (choice === 'Potion') {
    owner.potions--
    active.hp = Math.min(active.maxHp, active.hp + shop.Potion.bonus)
    return { effect:'heal', message:active.name + ' used a potion.' }
  }

  const reserve = team.findIndex(m => m.name === choice)
  if (reserve > 0) {
    switchIn(team, reserve)
    return { effect:'switch', message:choice + ' joined the fight.' }
  }

  const move = active.moves.find(m => m.name === choice)
  if (!move) {
    active.hp = 0
    return { effect:'faint', message:active.name + ' ran out of moves.' }
  }
  move.pp--
  const hit = damage(move, target)
  target.hp = Math.max(0, target.hp - hit)
  const effect = hit > move.power ? 'special' : 'attack'
  return { effect, message:active.name + ' used ' + choice + ' for ' + hit + '.' }
}

function fight(player, choice, events, opponent, secondChoice) {
  const battle = player.enemy
  check(battle && typeof choice === 'string', 'Choose a battle action.')
  if (choice === 'retreat') return finish(player, false)

  const { allies, foes } = battle
  validateMove(allies, player.potions, choice)
  if (opponent) {
    validateMove(foes, opponent.potions, secondChoice)
  } else {
    const moves = foes[0].moves.filter(move => move.pp > 0)
    secondChoice = moves[Math.floor(Math.random() * moves.length)]?.name
  }

  const turns = [
    { side:'hero', owner:player, team:allies, other:foes, choice },
    { side:'enemy', owner:opponent, team:foes, other:allies, choice:secondChoice }
  ]
  if (foes[0].speed > allies[0].speed) turns.reverse()

  for (const turn of turns) {
    const action = takeTurn(turn.owner, turn.team, turn.other[0], turn.choice)
    // Keep the HP after each move so the bars change one at a time.
    events.push({ ...action, side:turn.side, hero:{...allies[0]}, enemy:{...foes[0]} })
    if (allies[0].hp && foes[0].hp) continue

    const fallen = allies[0].hp ? foes : allies
    const next = fallen.findIndex(m => m.hp > 0)
    if (next === -1) {
      if (opponent) finish(opponent, fallen === allies)
      return finish(player, fallen === foes)
    }
    switchIn(fallen, next)
    break
  }
  battle.round++
  return events.map(event => event.message).join(' ')
}

function play(p, action, value, events = []) {
  if (action === 'fight') return fight(p,value,events)
  check(!p.enemy,'Finish the battle first.')
  if (action === 'move' && !p.finished && typeof value === 'string') return move(p,value)
  if (action === 'next' && p.finished) {
    p.floor++
    p.finished = false
    p.cleared = []
    p.x = 1
    p.y = 7
    return 'New floor!'
  }
  check(typeof value === 'string' && Object.hasOwn(shop,value),'Unknown item.')
  const item = shop[value]
  if (action === 'buy') {
    check(!p.items.includes(value), 'You already own this.')
    check(p.gold >= item.price, 'Not enough gold.')
    p.gold -= item.price
    if (value === 'Potion') p.potions++
    else p.items.push(value)
    return 'Bought ' + value + '.'
  }
  check(action === 'equip' && p.items.includes(value),'Select an item you own.')
  if (item.type === 'monster') {
    check(value !== p.starter,'Your starter stays on your team.')
    if (p.team.includes(value)) p.team.splice(p.team.indexOf(value),1)
    else {
      check(p.team.length < 3,'Remove a teammate first.')
      p.team.push(value)
    }
    return 'Team updated.'
  }
  if (item.type === 'theme') {
    p.moon = !p.moon
    return 'Battle background updated.'
  }
  check(['weapon','armor'].includes(item.type),'Already active.')
  p[item.type] = value
  return 'Equipped ' + value + '.'
}

export { monster, validateMove, fight, finish, newPlayer, play, map, classes, shop, damage, begin }
