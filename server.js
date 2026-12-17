import http from 'node:http'
import fs from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { api } from './api.js'

const db = new DatabaseSync(process.env.DB_PATH || 'players.db')
db.exec('CREATE TABLE IF NOT EXISTS saves (id INTEGER PRIMARY KEY, data TEXT NOT NULL)')
db.exec("INSERT OR IGNORE INTO saves VALUES (1, '[]')")

const files = { '/':'index.html', '/app.js':'app.js', '/art.js':'art.js', '/style.css':'style.css', '/keep.svg':'keep.svg' }
const types = { html:'text/html', js:'text/javascript', css:'text/css', svg:'image/svg+xml' }

http.createServer(async (req,res) => {
  res.setHeader('Cache-Control','no-store')
  if (req.method === 'GET' && Object.hasOwn(files,req.url)) {
    const path = files[req.url]
    res.setHeader('Content-Type',types[path.split('.')[1]]+'; charset=utf-8')
    return res.end(fs.readFileSync('public/'+path))
  }
  if (req.url !== '/api' || req.method !== 'POST' || req.headers['content-type'] !== 'application/json') {
    res.writeHead(404)
    return res.end()
  }
  res.setHeader('Content-Type','application/json')
  try {
    let data = ''
    req.setEncoding('utf8')
    for await (const chunk of req) {
      data += chunk
      if (data.length > 4096) throw Error('Request too large.')
    }
    res.end(JSON.stringify(api(db,JSON.parse(data))))
  } catch (err) {
    res.statusCode = 400
    res.end(JSON.stringify({error:err.code ? 'Save failed. Please retry.' : err.message}))
  }
}).listen(process.env.PORT || 3000, "0.0.0.0", () => console.log('Dungeonbound running on port '+(process.env.PORT || 3000)))
