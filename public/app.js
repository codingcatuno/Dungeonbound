const main = document.querySelector('main')
const header = document.querySelector('header')
const notice = document.querySelector('#notice')
let screenName = 'Menu'
let player, username, version, classes, map, shop, scores
let busy = false
let timer
let token, rank, waiting, locked

function notify(message) {
  clearTimeout(timer)
  notice.textContent = message
  timer = setTimeout(() => notice.textContent = '', 3400)
}

function button(text, action, value = '', disabled = false) {
  return `<button data-action="${action}" data-value="${value}" ${disabled ? 'disabled' : ''}>${text}</button>`
}

function link(page) {
  return button(page, 'page', page)
}

function login(register) {
  header.innerHTML = ''
  const saved = localStorage.getItem('username') || ''
  main.innerHTML = `
    <section class="welcome">
      <div class="cover">
        <small>◆ &nbsp; THE ASHEN KEEP &nbsp; ◆</small>
        <h1>Dungeonbound</h1>
        <p>Clear the halls. Defeat the Warden.</p>
      </div>
      <form autocomplete="off">
        <small>◆ &nbsp; ADVENTURER</small>
        <h2>${register ? 'Create account' : 'Log in'}</h2>
        <label>Username<input required name="user" pattern="[a-zA-Z0-9_]{3,18}" placeholder="3–18 letters, digits or _"></label>
        <label>Password<input required name="pass" type="password" autocomplete="new-password" minlength="8" maxlength="100" placeholder="At least 8 characters"></label>
        ${register ? `<label>Confirm password<input type="password" name="confirm" required autocomplete="new-password"></label>
          <label>Choose a starter and class<select required name="pick"><option value="">Select one</option>${Object.keys(classes).map(c => '<option value="'+c+'">'+classes[c].starter+' · '+classes[c].type+' / '+c+'</option>').join('')}</select></label>
          <p id="stats"></p>` : ''}
        <label><input type="checkbox" name="remember"> Remember username</label>
        <button class="primary">${register ? 'Create account' : 'Login'} &nbsp;</button>
        <button type="button" class="plain" data-action="toggle">${register ? 'Back to login' : 'Create account'}</button>
      </form>
    </section>`
  const form = main.querySelector('form')
  if (!register) {
    form.user.value = saved
    form.remember.checked = localStorage.getItem('remember') === 'yes'
  } else {
    form.pick.onchange = () => {
      const c = classes[form.pick.value]
      document.querySelector('#stats').textContent = c ? c.hp+' HP · Speed '+c.speed+' · Always on your team' : ''
    }
    form.pick.onchange()
  }
  form.remember.onchange = () => {
    if (form.remember.checked) {
      localStorage.setItem('remember','yes')
      localStorage.setItem('username',form.user.value)
    } else {
      localStorage.removeItem('remember')
      localStorage.removeItem('username')
    }
  }
  form.user.oninput = () => {
    if (form.remember.checked) localStorage.setItem('username',form.user.value)
  }
  form.onsubmit = event => {
    event.preventDefault()
    if (register && form.pass.value !== form.confirm.value) return notify('Passwords must match.')
    request(register ? 'register' : 'login', form.pick?.value, form)
  }
}

function showLogin(data) {
  token = null
  player = null
  waiting = false
  screenName = 'Menu'
  classes = data.classes
  login(false)
  notify(data.message || '')
}

function showGame(data, action, value) {
  const hadBattle = player?.enemy
  player = data.player
  username = data.name
  version = data.version
  rank = data.rank
  waiting = data.waiting
  locked = data.locked

  if (data.token) {
    token = data.token
    map = data.map
    shop = data.shop
  }
  if (action === 'read') screenName = value
  if (data.scores) {
    scores = data.scores
    screenName = 'Leaderboard'
  }
  if (waiting || player.enemy?.live) screenName = 'Live'
  else if (screenName === 'Live') screenName = 'Menu'

  draw()
  if (Boolean(hadBattle) !== Boolean(player.enemy)) window.scrollTo(0,0)
  if (data.message && !player.enemy && ['fight','leave','poll'].includes(action)) {
    const outcome = document.createElement('p')
    outcome.className = 'outcome'
    outcome.textContent = data.message
    main.prepend(outcome)
  } else if (data.message) notify(data.message)
}

async function request(action, value, form) {
  if (busy) return
  busy = true
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5500)
  try {
    const response = await fetch('/api', {
      method:'POST',
      headers:{ 'Content-Type':'application/json' },
      signal:controller.signal,
      body:JSON.stringify({ action, value, version, token, name:form?.user.value, password:form?.pass.value })
    })
    const data = await response.json()
    if (data.error) {
      if (action === 'buy' || form || action === 'logout') alert(data.error)
      else notify(data.error)
      return
    }
    if (data.signedOut) return showLogin(data)
    if (form) form.remember.onchange()

    // Don't rebuild the battle screen while both players are still deciding.
    if (action === 'poll' && version === data.version && (data.waiting || data.player.enemy?.live)) return
    if (document.querySelector('.arena')) {
      for (const event of data.events) await animate(event)
    }
    showGame(data, action, value)
  } catch (err) {
    console.error(err)
    if (action === 'poll') notify('Reconnecting… A dropped match will not count.')
    else if (action === 'logout') alert('Could not confirm logout. Check your connection and retry.')
    else notify('Connection interrupted. Refresh to sync.')
  } finally {
    clearTimeout(timeout)
    busy = false
  }
}

function menu() {
  return `<section class="banner">
    <small>FLOOR ${player.floor} &nbsp; / &nbsp; THE ASHEN KEEP</small>
    <h1>Dungeonbound</h1>
    <p>${player.enemy ? 'Your battle is paused.' : 'Find the Warden in the northeast tower.'}</p>
    ${button(player.enemy ? 'Resume computer battle' : 'Computer Battle','page','Dungeon')}
    ${button('Live PvP Battle','join')}
  </section>
  <div class="choices">${['Inventory','Store','Leaderboard','Account','How to play'].map(link).join('')}</div>`
}

function account() {
  const c = classes[player.role]
  return `<div class="portrait">${sprite(player.role)}</div>
    <h2>${username} · ${player.role}</h2>
    <p>Level ${player.level} · ${player.xp}/100 XP · Floor ${player.floor}</p>
    <p>Rank #${rank} · ${player.wins} wins · ${player.losses} losses · ${player.gold} gold</p>
    <p>${player.weapon} · ${player.armor}</p>
    <p>Starter · ${c.starter} (${c.type})<br>Team · ${player.team.join(" / ")}</p>
    ${link('Inventory')}`
}

function board() {
  if (player.enemy) return battle()
  if (player.finished) return '<h2>Floor cleared!</h2><p>The Warden fell. The next floor has stronger enemies.</p>'+button('Next floor','next')
  const icons = { G:'Goblin', S:'Skeleton', W:'Warden', C:'Chest' }
  let tiles = ''
  map.forEach((row,y) => {
    for (let x = 0; x < row.length; x++) {
      const here = player.x === x && player.y === y
      const gone = player.cleared.includes(y*row.length+x)
      const icon = here ? player.role : icons[row[x]]
      const type = here ? 'here' : row[x] === '#' ? 'wall' : 'floor'
      tiles += `<div class="${type}">${icon && (here || !gone) ? sprite(icon) : ''}</div>`
    }
  })
  return `<div class="explore">
    <div class="map">${tiles}</div>
    <aside><small>FLOOR ${player.floor}</small><h2>Ashen Keep</h2>
    <p>${player.potions} potions</p>
    <p>Move with WASD, arrow keys or the buttons. Walk onto a chest or an enemy.</p>
    <div class="pad">${button('Up','move','up')}<br>${button('Left','move','left')}${button('Down','move','down')}${button('Right','move','right')}</div>
    <p>Defeat the Warden in the top right to advance.</p>${link('Inventory')} ${link('Store')}</aside></div>`
}

function fighter(id, m, team) {
  return `<div id="${id}"><b>${m.name} · ${m.type}</b>
    <div class="track"><div style="width:${m.hp/m.maxHp*100}%"></div></div>
    <span>${m.hp}/${m.maxHp} HP</span> · Speed ${m.speed}
    <div class="actor">${sprite(m.name)}</div>
    ${team.filter(t => t.hp).length} left</div>`
}

function battle() {
  const b = player.enemy
  const hero = b.allies[0]
  const rival = b.foes[0]
  let controls = ''
  for (const m of hero.moves) {
    const label = m.name+' · '+m.type+'<br>'+m.power+' power · '+m.pp+' PP'
    controls += button(label,'fight',m.name,!m.pp)
  }
  let swaps = ''
  for (const m of b.allies.slice(1)) {
    swaps += button('Switch to '+m.name+' · '+m.hp+' HP','fight',m.name,!m.hp)
  }
  const first = hero.speed > rival.speed || (hero.speed === rival.speed && b.first !== false)
  return `${b.live ? '<b>Live battle vs. '+b.live+'</b><br>' : ''}
    <small>ROUND ${b.round} · ${first ? 'You move' : 'Opponent moves'} first</small>
    <div class="arena ${player.moon ? 'moon' : ''}">
    ${fighter('hero',hero,b.allies)}${fighter('enemy',rival,b.foes)}</div>
    <p id="report">Fire beats Grass · Grass beats Water · Water beats Fire</p>
    ${locked ? '<p>Move locked. Waiting for your opponent…</p>' : ''}
    <fieldset ${locked ? 'disabled' : ''}>
    <div class="choices">${controls}</div>
    <div class="choices">${button('Potion × '+player.potions,'fight','Potion',!player.potions || hero.hp === hero.maxHp)}${swaps}</div>
    </fieldset>
    <button class="plain" data-action="fight" data-value="retreat">Retreat (counts as a loss)</button>`
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

async function animate(event) {
  const actor = document.querySelector('#'+event.side+' .actor')
  document.querySelector('#report').textContent = event.message
  if (event.effect === 'switch') {
    const team = event.side === 'hero' ? player.enemy.allies : player.enemy.foes
    document.getElementById(event.side).outerHTML = fighter(event.side,event[event.side],team)
    document.querySelector('#'+event.side+' .actor').classList.add('arrive')
  } else actor.className = 'actor ' + event.effect
  await wait(230)
  if (event.effect === 'special') document.querySelector('.arena').classList.add('flash')
  for (const id of ['hero','enemy']) {
    const side = document.getElementById(id)
    const m = event[id]
    side.querySelector('span').textContent = m.hp+'/'+m.maxHp+' HP'
    side.querySelector('.track div').style.width = m.hp/m.maxHp*100+'%'
    if (!m.hp) side.querySelector('.actor').classList.add('faint')
  }
  await wait(500)
  document.querySelector('.arena').classList.remove('flash')
}

function itemButton(name, store) {
  const item = shop[name]
  if (store) {
    const owned = player.items.includes(name)
    const label = owned ? 'Owned' : 'Buy'
    return button(label + ' · ' + item.price, 'buy', name, owned || player.enemy)
  }
  if (name === player.starter) return 'Starter'
  if (name === 'Potion') return 'Use in battle'
  if (name === 'Training') return 'Active'
  if (player[item.type] === name) return 'Equipped'

  let label = 'Equip'
  if (item.type === 'monster') label = player.team.includes(name) ? 'Remove' : 'Add to team'
  if (name === 'Moonlight') label = player.moon ? 'Turn off' : 'Turn on'
  return button(label, 'equip', name, player.enemy)
}

function items(store) {
  const title = store ? 'Store' : 'Inventory'
  let html = `<h2>${title} · ${player.gold} gold</h2><p>Team · ${player.team.join(' / ')}</p>`
  if (player.enemy) html += '<p>Finish your battle to change gear or shop.</p>'
  const names = store ? Object.keys(shop).filter(n => shop[n].price) : ['Potion', ...player.items]
  for (const name of names) {
    const item = shop[name]
    const count = name === 'Potion' ? ' × ' + player.potions : ''
    html += `<div class="item">${sprite(item.icon)}
      <div><b>${name}${count}</b><br>${item.info}</div>
      <div>${itemButton(name,store)}</div></div>`
  }
  return html + link(store ? 'Inventory' : 'Store') + ' ' + link('Dungeon')
}

function leaderboard() {
  let rows = ''
  scores.forEach((s,i) => {
    rows += `<tr class="${s.name === username ? 'me' : ''}"><td>${i+1}</td><td>${s.name}</td><td>${s.wins}</td><td>${s.level}</td><td>${s.floor}</td></tr>`
  })
  return '<h2>Leaderboard</h2><div class="scroll"><table><tr><th>#</th><th>Player</th><th>Wins</th><th>Level</th><th>Floor</th></tr>'+rows+'</table></div>'
}

function draw() {
  header.innerHTML = `<div>${sprite(player.role)} <b>${username}</b> · Lv ${player.level} ${sprite('Gold')} ${player.gold}</div>
    <nav>${link('Menu')}${button('Log out','logout')}</nav>`
  let content
  switch (screenName) {
    case 'Menu': main.innerHTML = menu(); return
    case 'Live':
      content = waiting ? '<h2>Finding a rival…</h2><p>Have a second player choose Live PvP Battle on another account. Menu cancels the search.</p>' : battle()
      break
    case 'Dungeon': content = board(); break
    case 'Account': content = account(); break
    case 'Leaderboard': content = leaderboard(); break
    case 'Inventory': content = items(false); break
    case 'Store': content = items(true); break
    default: content = `<h2>How to play</h2>
      <p>Move one tile with WASD or the arrows. Gold chests give you 20 gold and a potion. Walk onto an enemy to fight.</p>
      <p>Both sides choose a move before the round. Higher speed goes first. Speed ties go to you against the computer and to the first player in the live queue. Each attack costs 1 PP. Switching or using a potion takes your turn.</p>
      <p>Fire beats Grass, Grass beats Water and Water beats Fire. Strong moves do double damage. Weak moves do half. At 0 HP the next teammate comes in next round. The last team standing wins. If all moves run out, switch or retreat.</p>
      <p>Buy monsters and add them in Inventory. Bring up to three including your starter. Everyone gets full HP and PP after battle.</p>
      <p>Each win earns 15 gold and 25 XP. Level up at 100 XP. Buy gear in the store and equip it in Inventory between battles.</p>
      <p>Beat the Warden to clear a floor. If you lose, you return to camp at full health. Progress saves automatically. Menu pauses computer battles. In live play, Menu, logout or retreat forfeits the match. A 12-second disconnect cancels it without a score.</p>${link('Dungeon')}`
  }
  main.innerHTML = '<section class="panel">'+content+'</section>'
}

document.addEventListener('click', event => {
  const target = event.target.closest('[data-action]')
  if (!target || busy) return
  const { action, value } = target.dataset
  notify('')
  if (action === 'toggle') return login(!main.querySelector('select'))
  if ((value === 'Menu' || action === 'logout') && (waiting || player?.enemy?.live)) {
    if (player.enemy && !confirm('Leaving this live battle counts as a loss. Continue?')) return
    return request(action === 'logout' ? 'logout' : 'leave')
  }
  if (action === 'page') {
    if (['Account','Inventory','Store'].includes(value)) return request('read',value)
    if (value === 'Leaderboard') return request('scores')
    window.scrollTo(0,0)
    screenName = value
    draw()
  } else {
    if (value === 'retreat' && !confirm('Return to camp and lose this battle?')) return
    request(action,value)
  }
})

document.addEventListener('keydown', event => {
  if (!player || busy || screenName !== 'Dungeon' || player.enemy || player.finished) return
  const keys = { w:'up', a:'left', s:'down', d:'right', arrowup:'up', arrowleft:'left', arrowdown:'down', arrowright:'right' }
  const key = event.key.toLowerCase()
  if (Object.keys(keys).includes(key)) {
    event.preventDefault()
    request('move', keys[key])
  }
})
setInterval(() => {
  if (!busy && player && (waiting || player.enemy?.live)) request('poll')
},1500)
request('load')
