import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const pricing = read('pricing.html');
const estimator = read('pricing.js');
const accountUrl = 'https://account.zkolab.com/assets/one/index.html';

const plans = [...pricing.matchAll(/<article\b[^>]*class="panel plan card"[^>]*>([\s\S]+?)<\/article>/g)]
  .map((match) => match[1]);

const models = [...pricing.matchAll(/<tr data-usage-model>([\s\S]*?)<\/tr>/g)].map((match) => {
  const row = match[1];
  return {
    name: row.match(/<th scope="row">([^<]+)<\/th>/)?.[1],
    rates: [...row.matchAll(/<data value="([^"]+)">/g)].map((rate) => rate[1]),
    yuanRates: [...row.matchAll(/<small>([^<]+)<\/small>/g)].map((rate) => rate[1]),
  };
});

test('pricing keeps the account and registration link without a storefront', () => {
  assert.match(read('index.html'), /href="pricing\.html"/);
  assert.ok(read('account.html').includes(accountUrl));
  assert.equal(pricing.split('href="' + accountUrl + '"').length - 1, 1);
  assert.ok(pricing.includes('href="' + accountUrl + '#register"'));
  assert.doesNotMatch(pricing, /<form|shop\.html|checkout|openai\.com|api[_-]?key|goofish\.com/i);
});

test('the verified registration grant remains separate from the paid plans', () => {
  const guide = read('one-guide.html');
  const announcement = /新用户注册并验证邮箱后可获一次 (?:<strong>)?\$6\.60 Codex 体验额度/;
  assert.match(pricing, announcement);
  assert.match(guide, announcement);
  assert.match(pricing, /注册赠额每人一次，不按月发放。老用户原有额度按原规则使用/);
  assert.doesNotMatch(pricing + guide, /\$10(?:<\/strong>)? Codex 体验额度/);
});

test('three paid plans disclose their terms without offering checkout', () => {
  assert.deepEqual(plans.map((card) => card.match(/<h3[^>]*>([^<]+)<\/h3>/)?.[1]), ['按量单买', 'Pro', 'Max']);
  assert.match(pricing, /价格预告 · 暂未开放购买/);
  const offers = [
    [/¥10<\/b>/, /\$25 模型额度/, /value="0\.40" id="payg-unit-price">¥0\.40/, /独立钱包，跨期保留/],
    [/<data id="pro-price" value="29">¥29<\/data><\/b><span>\/ 30 天/, /<data id="pro-allowance" value="100">\$100<\/data> 模型额度/, /每 \$1 额度 ¥0\.29/, /从购买日起 30 天/],
    [/<data id="max-price" value="69">¥69<\/data><\/b><span>\/ 30 天/, /<data id="max-allowance" value="300">\$300<\/data> 模型额度/, /每 \$1 额度 ¥0\.23/, /从购买日起 30 天/],
  ];
  for (const [index, card] of plans.entries()) {
    for (const term of offers[index]) assert.match(card, term);
    assert.doesNotMatch(card, /<(?:a|button)\b/);
  }
  assert.match(pricing, /同一个 ZKO 账号可在网页「我的额度」和 One 查看余额/);
  assert.match(pricing, /按量钱包与月套餐分开记录/);
  assert.match(pricing, /独立于旧版人民币余额/);
  assert.match(pricing, /¥30 得 \$75 模型额度，余额跨期保留/);
  assert.match(pricing, /月套餐用完后暂停模型调用，需要自行选择按量钱包才能继续/);
  assert.match(pricing, /从购买日起有效 30 天，额度一次到账，无独立周上限/);
  assert.match(pricing, /期末剩余额度不结转，到期不自动续费/);
  assert.match(pricing, /按本期剩余时间比例补差价并增加额度，已用额度和本期到期日保留/);
  assert.match(pricing, /剩 15 天时补 ¥20，本期增加 \$100 模型额度/);
  assert.match(pricing, /额度适用于 Codex 系列/);
  assert.match(pricing, /DeepSeek 等其他模型组和微信输入法、Typeless 会员不在这些方案内/);
  assert.doesNotMatch(pricing, /待公布|收款码/);
});

test('ordinary-context model rates and the worked example match the published inputs', () => {
  assert.deepEqual(models, [
    { name: 'GPT-6.2 Sol', rates: ['2', '0.10', '10'], yuanRates: ['¥0.80', '¥0.04', '¥4'] },
    { name: 'GPT-6.3 Astra', rates: ['8', '0.40', '40'], yuanRates: ['¥3.20', '¥0.16', '¥16'] },
  ]);
  assert.match(pricing, /1 万未缓存输入 token 和 1 千输出 token，Sol 消耗 \$0\.03，Astra 消耗 \$0\.12/);
  assert.match(pricing, /Sol 的普通上下文输入每次不超过 27\.2 万 token/);
  assert.match(pricing, /不计缓存写入、工具调用/);
  assert.match(pricing, /<script src="pricing\.js\?v=[^"]+" defer>/);
});

test('the local calculator counts input, cache hits and output at the selected model rate', () => {
  const fields = new EventTarget();
  const select = Object.assign(new EventTarget(), { options: [], value: '0', append(option) { this.options.push(option); } });
  const summary = { textContent: '' };
  const recommendation = { textContent: '' };
  const output = {
    querySelector: (selector) => ({ '[data-usage-summary]': summary, '[data-usage-recommendation]': recommendation })[selector],
    get textContent() { return [summary.textContent, recommendation.textContent].filter(Boolean).join(' '); },
  };
  const tokens = ['10000', '0', '1000'].map((value) => ({ value, validity: { valid: true } }));
  const modelRows = models.map(({ name, rates }) => ({
    querySelector: () => ({ textContent: name }),
    querySelectorAll: () => rates.map((value) => ({ value })),
  }));
  const wrapper = {
    querySelector: (selector) => ({ 'fieldset': fields, '[data-usage-select]': select, '[data-usage-result]': output })[selector],
    querySelectorAll: (selector) => selector === '[data-usage-model]' ? modelRows : tokens,
  };
  const planData = [...pricing.matchAll(/<data id="([^"]+)" value="([^"]+)">/g)];
  const values = Object.fromEntries(planData.map(([, id, value]) => [id, value]));
  values['payg-unit-price'] = pricing.match(/<data value="([^"]+)" id="payg-unit-price">/)[1];
  const document = {
    querySelector: () => wrapper,
    getElementById: (id) => ({ value: values[id] }),
    createElement: () => ({}),
  };
  runInNewContext(estimator, { document });
  assert.equal(fields.hidden, false);
  assert.equal(output.hidden, false);
  assert.match(output.textContent, /预计每月消耗 \$0\.03 模型额度，按量约 [¥￥]0\.012。 建议按量/);

  select.value = '1';
  select.dispatchEvent(new Event('change'));
  assert.match(output.textContent, /预计每月消耗 \$0\.12 模型额度，按量约 [¥￥]0\.048/);
  tokens[1].value = '1000000';
  fields.dispatchEvent(new Event('input'));
  assert.match(output.textContent, /预计每月消耗 \$0\.52 模型额度，按量约 [¥￥]0\.208/);
  tokens[1].value = '-1';
  fields.dispatchEvent(new Event('input'));
  assert.equal(output.textContent, '请输入零或正整数 token 数。');

  select.value = '0';
  tokens[0].value = tokens[1].value = '0';
  for (const [outputTokens, expected] of [
    [0, /\$0\.00 模型额度，无需购买/],
    [7_249_000, /\$72\.49 模型额度.*建议按量/],
    [7_250_000, /\$72\.50 模型额度，按量约 [¥￥]29\.00。 建议按量/],
    [7_500_000, /\$75\.00 模型额度.*建议 Pro，约 [¥￥]29\.00/],
    [20_000_000, /\$200\.00 模型额度.*建议 Pro，约 [¥￥]69\.00/],
    [20_100_000, /\$201\.00 模型额度.*建议 Max，约 [¥￥]69\.00/],
    [30_000_000, /\$300\.00 模型额度.*建议 Max，约 [¥￥]69\.00/],
    [31_000_000, /\$310\.00 模型额度.*建议 Max，约 [¥￥]73\.00/],
  ]) {
    tokens[2].value = String(outputTokens);
    fields.dispatchEvent(new Event('input'));
    assert.match(output.textContent, expected);
  }
  assert.match(pricing, /超额部分按自行补量估算，实际预充值金额可能不同。系统不会自动扣款/);
  assert.doesNotMatch(estimator, /\bfetch\b|localStorage|XMLHttpRequest/);
});
