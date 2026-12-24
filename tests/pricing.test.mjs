import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (name) => readFileSync(new URL('../'+name,import.meta.url),'utf8')
const pricing = read('pricing.html')
test('One entrypoints point to the account portal and avoid the retired store', () => {
  assert.match(read('index.html'), /href="pricing\.html"/)
  assert.match(read('account.html'), /https:\/\/account\.zkolab\.com\/assets\/one\/index\.html/)
  assert.match(pricing,/href="https:\/\/account\.zkolab\.com\/assets\/one\/index\.html#register"/)
  assert.match(pricing,/href="https:\/\/account\.zkolab\.com\/assets\/one\/index\.html"/)
  assert.doesNotMatch(pricing, /<form|shop\.html|checkout|openai\.com|api[_-]?key|goofish\.com/i)
  assert.equal((pricing.match(/href="https:\/\/account\.zkolab\.com\/assets\/one\/index\.html"/g) ?? []).length, 1)
})
test('Pricing explains that one verified account uses the same web and desktop model quota', () => {
  assert.match(pricing, /只需注册一个 ZKO 账号并验证邮箱/)
  assert.match(pricing, /网页右上角「我的额度」和桌面端 ZKOLAB One 查看同一份中转模型额度/)
  assert.match(pricing, /旧版人民币余额单独计算/)
})
test('Trial is one-time, verified and Codex only, monthly plans are display-only', () => {
  const cards = [...pricing.matchAll(/<article\b[^>]*>([\s\S]+?)<\/article>/g)].map(m=>m[1])
  assert.equal(cards.length,3)
  assert.match(pricing,/验证邮箱/)
  assert.match(pricing,/每人一次/)
  assert.match(pricing,/仅支持 Codex/)
  assert.match(cards[0],/体验版[\s\S]*\$10[\s\S]*一次性[\s\S]*Codex/)
  assert.doesNotMatch(cards[0],/DeepSeek|月套餐/)
  for (const [i,name] of [[1,'Pro'],[2,'Max']]) {
    assert.ok(cards[i].includes('>'+name+'<'))
    assert.match(cards[i],/每月固定额度，数额待定/)
    assert.match(cards[i],/到期可续费/)
    assert.match(cards[i],/<button[^>]* disabled[^>]*>暂未开放购买/)
    assert.doesNotMatch(cards[i],/<a\s|\$[0-9]|¥[0-9]/)
  }
  assert.match(read('site.css'),/prefers-reduced-motion/)
})
