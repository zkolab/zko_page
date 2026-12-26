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

test('all six plans show the supplied price and limits without offering checkout', () => {
  assert.match(pricing, /价格预告 · 暂未开放购买/);
  const offers = [
    ['按量单买', '¥0.70', '按实际用量扣额度', '不限', '不限'],
    ['日卡', '¥59', '$100 模型额度', '$100', '不限'],
    ['周卡', '¥229', '$500 模型额度', '$100', '$500'],
    ['Lite 月卡', '¥389', '$1,000 模型额度', '$100', '$350'],
    ['Pro 月卡', '¥829', '$2,400 模型额度', '$200', '$1,000'],
    ['Ultra 月卡', '¥929', '$3,000 模型额度', '$300', '$1,000'],
  ];
  assert.equal(plans.length, offers.length);
  const plain = (value) => value.replace(/<[^>]+>/g, '').trim();
  for (const [index, card] of plans.entries()) {
    assert.deepEqual([
      plain(card.match(/<h3[^>]*>([^<]+)<\/h3>/)[1]),
      plain(card.match(/<p class="price"><b>(.*?)<\/b>/)[1]),
      plain(card.match(/<p class="credits">.*?<strong>(.*?)<\/strong>/)[1]),
      plain(card.match(/<dt>日上限<\/dt><dd>(.*?)<\/dd>/)[1]),
      plain(card.match(/<dt>周上限<\/dt><dd>(.*?)<\/dd>/)[1]),
    ], offers[index]);
    assert.doesNotMatch(card, /<(?:a|button)\b/);
  }
  assert.match(pricing, /¥0\.70<\/data><\/b><span>\/ \$1 模型额度/);
  assert.match(pricing, /价格以人民币标示，\$ 表示模型等效额度/);
  assert.match(pricing, /同一个 ZKO 账号可在网页「我的额度」和 One 查看余额/);
  assert.match(pricing, /按量钱包与套餐分开记录/);
  assert.match(pricing, /独立于旧版人民币余额/);
  assert.match(pricing, /按量钱包的余额可跨期保留/);
  assert.match(pricing, /额度适用于 Codex 系列/);
  assert.doesNotMatch(pricing, /Max|¥0\.40|收款码|立即购买|利润|竞品/);
});

test('ordinary-context model rates and the worked example match the published inputs', () => {
  assert.deepEqual(models, [
    { name: 'GPT-6.2 Sol', rates: ['2', '0.10', '10'], yuanRates: ['¥1.40', '¥0.07', '¥7'] },
    { name: 'GPT-6.3 Astra', rates: ['8', '0.40', '40'], yuanRates: ['¥5.60', '¥0.28', '¥28'] },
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
  const document = {
    querySelector: () => wrapper,
    getElementById: (id) => ({ value: values[id] }),
    createElement: () => ({}),
  };
  runInNewContext(estimator, { document });
  assert.equal(fields.hidden, false);
  assert.equal(output.hidden, false);
  assert.match(output.textContent, /预计每月消耗 \$0\.03 模型额度，按量约 [¥￥]0\.021。 按月总额比较，按量更低/);

  select.value = '1';
  select.dispatchEvent(new Event('change'));
  assert.match(output.textContent, /预计每月消耗 \$0\.12 模型额度，按量约 [¥￥]0\.084/);
  tokens[1].value = '1000000';
  fields.dispatchEvent(new Event('input'));
  assert.match(output.textContent, /预计每月消耗 \$0\.52 模型额度，按量约 [¥￥]0\.364/);
  tokens[1].value = '-1';
  fields.dispatchEvent(new Event('input'));
  assert.equal(output.textContent, '请输入零或正整数 token 数。');

  select.value = '0';
  tokens[0].value = tokens[1].value = '0';
  for (const [outputTokens, expected] of [
    [0, /\$0\.00 模型额度，无需购买/],
    [55_571_000, /\$555\.71 模型额度.*按量更低/],
    [55_572_000, /\$555\.72 模型额度.*Lite 月卡 [¥￥]389\.00.*日上限 \$100、周上限 \$350/],
    [100_000_000, /\$1,000\.00 模型额度.*Lite 月卡/],
    [100_001_000, /\$1,000\.01 模型额度.*按量更低/],
    [118_500_000, /\$1,185\.00 模型额度.*Pro 月卡 [¥￥]829\.00.*日上限 \$200、周上限 \$1,000/],
    [240_000_000, /\$2,400\.00 模型额度.*Pro 月卡/],
    [240_001_000, /\$2,400\.01 模型额度.*Ultra 月卡 [¥￥]929\.00.*日上限 \$300、周上限 \$1,000/],
    [300_000_000, /\$3,000\.00 模型额度.*Ultra 月卡/],
    [300_001_000, /\$3,000\.01 模型额度.*超出月卡总额度/],
  ]) {
    tokens[2].value = String(outputTokens);
    fields.dispatchEvent(new Event('input'));
    assert.match(output.textContent, expected);
  }
  assert.match(pricing, /月卡比较仅使用月总额，选档时还须核对每日和每周用量/);
  assert.doesNotMatch(estimator, /\bfetch\b|localStorage|XMLHttpRequest/);
});
