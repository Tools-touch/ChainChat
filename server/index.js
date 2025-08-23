// index.js
import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import { isActive } from './chain.js'
import { callAI } from './aiProxy.js'

const app = express()

// 基础中间件
app.use(cors())
app.use(express.json({ limit: '1mb' }))

// 简单内存“日用量”统计（按地址）
const dailyUsage = new Map()
function dayKey() {
  const d = new Date()
  return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`
}
function addUsage(addr, chars) {
  const key = `${dayKey()}:${addr.toLowerCase()}`
  const cur = dailyUsage.get(key) || 0
  const next = cur + chars
  dailyUsage.set(key, next)
  return next
}

// IP 级限流（每分钟）
const rpm = Number(process.env.RPM || 60)
const ipLimiter = rateLimit({ windowMs: 60_000, max: rpm })
app.use('/chat', ipLimiter)

/** 健康检查 */
app.get('/health', (_, res) => res.json({ ok: true }))

/** 查询访问状态（链上 Active 与当日已用） */
app.get('/access/status', async (req, res) => {
  const address = String(req.query.address || '').toLowerCase()
  if (!address) return res.status(400).json({ ok: false, msg: 'address required' })
  const active = await isActive(address)
  const used = dailyUsage.get(`${dayKey()}:${address}`) || 0
  res.json({ ok: true, data: {active, used, daily_limit: Number(process.env.DAILY_TOKENS || 20000)} })
})

/** 聊天：校验地址→链上资格→配额→转发 DeepSeek */
app.post('/chat', async (req, res) => {
  try {
    const addr = String(req.header('x-address') || '').toLowerCase()
    if (!addr) return res.status(401).json({ ok: false, msg: 'x-address required' })

    // 读链：未达标直接拒绝
    const active = await isActive(addr)
    if (!active) return res.status(403).json({ ok: false, msg: 'not active' })

    // demo 版粗略用“字符数”作为用量估算
    const body = req.body || {}
    const messages = Array.isArray(body.messages) ? body.messages : []
    const estChars = JSON.stringify(messages).length
    const used = addUsage(addr, estChars)
    const limit = Number(process.env.DAILY_TOKENS || 20000)
    if (used > limit) return res.status(429).json({ ok: false, msg: 'daily limit exceeded' })

    // 转发给 DeepSeek
    const data = await callAI({
      model: body.model || 'deepseek-chat',
      messages,
      max_tokens: body.max_tokens || 1024,
      temperature: body.temperature ?? 0.7
    })

    res.json({ ok: true, data })
  } catch (e) {
    console.error('[chat error]', e?.response?.data || e?.message || e)
    res.status(500).json({ ok: false, msg: 'upstream error' })
  }
})

const port = Number(process.env.PORT || 8787)
app.listen(port, () => console.log(`server listening on http://localhost:${port}`))
