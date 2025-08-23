// aiProxy.js
import axios from 'axios'

/**
 * 调用 DeepSeek（OpenAI 兼容 Chat Completions）
 * 你也可以把 stream 改为 true，前端做流式渲染（MVP 先关）
 */
export async function callAI({ model, messages, max_tokens, temperature }) {
  const r = await axios.post(
    'https://api.deepseek.com/chat/completions',
    {
      model: model || 'deepseek-chat',
      messages,
      max_tokens: max_tokens ?? 1024,
      temperature: temperature ?? 0.7,
      stream: false
    },
    { headers: { Authorization: `Bearer ${process.env.DEEPSEEK_KEY}` } }
  )
  return r.data
}
