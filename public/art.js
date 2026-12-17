// Each letter is one color in a sprite.
const knight = [
  '.....rrr.....','....r..rr....','...sssss.....','..sswwsss....',
  '..sssssss..w.','..sdddddd..w.','..sdgygyd..w.','..sssssss..w.',
  '.rrsssss...s.','rrrsgggss.ggg','rrsssgsss..b.','rr.sssss.....',
  'r..bb.bb.....','..sss.sss....'
]
const sprites = {
  Fighter: knight,
  Mage: [
    '.....pp...w..','....ppl...g..','...pplp..ggg.','..pplpp...g..',
    '.llllpppp.b..','ppppppppppb..','..ddwydwd.b..','..ppdddd..b..',
    '..plpggpp.b..','.plppgpppsb..','.plppgpp..b..','plpppgppp.b..',
    'ppppggppppb..','..bbb.bbb.b..'
  ],
  Rogue: knight.map(row => row.replace(/s/g,'t').replace(/r/g,'m')),
  Goblin: [
    '....mmmm....','...mttttm...','m.mttttttm.m','mmttttttttmm',
    '.mtddttddtm.','..tyyttyyt..','..mttddttm..','...mwwwwm...',
    '..mbbggbbm..','.ttbbbbbbtt.','..mbbbbbbm..','..mm....mm..'
  ],
  Skeleton: [
    '...wwwww...','..wwwwwws..','..wddwdds..','..wrwdrws..','...wwwww...',
    '...swsws...','.....s.....','.swwwwwwws.','.w..wsw..w.','.s.wwwww.s.',
    '.w...s...w.','...wwwww...','...s...s...','..ww...ww..'
  ],
  Warden: [
    'g.....g.....g','gg...ggg...gg','.ggggggggggg.','..ppppppppp..',
    '..pdddddddp..','..ddrrdrrdd..','..pdddddddp..','.lpgggggggpl.',
    'llppppgppppll','lpplpgwgpplpl','lpplppgppplpl','lpplggggglppl',
    'lppplppplpppl','pppplppplpppp','pppp..p..pppp'
  ],
  Chest: ['.ggggggg.','gbbbbbbbg','ggggggggg','gbbgygbbg','gbbbbbbbg','ggggggggg'],
  Potion: ['..bbb..','..wsw..','..wsw..','.wwwws.','wrrrrrs','wwrrprs','wrrrpps','.sssss.'],
  Sword: ['.......w','......ws','.....ws.','....ws..','g..ws...','.ggs....','..gg....','.b..g...','g.......'],
  Armor: ['ss.....ss','sww...wws','sswwwwwss','.sssgsss.','.ssgggss.','.sssgsss.','.sssssss.','..sssss..'],
  Gold: ['..ggg..','.gyyyg.','gyygyyg','gyygyyg','gyygyyg','.gyyyg.','..ggg..']
}
const colors = {
  r:'#f45154', s:'#92a2c2', w:'#fff4dc', d:'#19132b', g:'#ee9f39',
  y:'#ffed84', b:'#935437', p:'#7953c6', l:'#b699ff', m:'#50915a', t:'#a2df68'
}

function sprite(name) {
  const rows = sprites[name]
  let pixels = ''
  rows.forEach((row,y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== '.') pixels += '<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="'+colors[row[x]]+'"/>'
    }
  })
  return '<svg class="sprite" aria-hidden="true" viewBox="0 0 '+rows[0].length+' '+rows.length+'" shape-rendering="crispEdges">'+pixels+'</svg>'
}
colors.a = '#5fc9fc'
sprites.Flint = [
  'r.......r...y','ryrrrrryr..yr','rgggggggr.ygr','rwdgggdwr.rr.',
  '.gggdggg.rr..','..gwwwgrrr...','..rgyygrr....','.rrgyygrr....','gg..gg.gg....'
]
sprites.Brook = [
  '....a...a...','...aawwaa...','..aaaaaaa...','..adwaada...',
  '...awwwa....','.ssppppssa..','assplllpssa.','.sppppppps..','.aa.....aa..'
]
sprites.Briar = [
  '...m....ttt.','..mtm..ttm..','...mmtmm....','..ttttttt...',
  '.ttdwttwdt..','.mtttddttm..','..mtyyyym..t','..mmtyytmmm.','..mm...mm...'
]
sprites.Dusk = [
  'p..p...p..p','pp.ppppp.pp','plprppprplp','plpypppyplp',
  '.pppwwwppp.','.p.prrrp.p.','...pprpp...','....g.g....'
]
