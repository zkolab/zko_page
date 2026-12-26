(() => {
  const estimator = document.querySelector('[data-usage-estimator]');
  if (!estimator) return;

  const fields = estimator.querySelector('fieldset');
  const select = estimator.querySelector('[data-usage-select]');
  const tokens = [...estimator.querySelectorAll('[data-usage-tokens]')];
  const output = estimator.querySelector('[data-usage-result]');
  const summary = output.querySelector('[data-usage-summary]');
  const recommendation = output.querySelector('[data-usage-recommendation]');
  const amountAt = (id) => Number(document.getElementById(id)?.value);
  const paygRate = amountAt('payg-unit-price');
  const monthlyPlans = ['Lite', 'Pro', 'Ultra'].map((name) => {
    const id = name.toLowerCase();
    return { name, price: amountAt(id + '-price'), allowance: amountAt(id + '-allowance'),
      daily: amountAt(id + '-daily'), weekly: amountAt(id + '-weekly') };
  });
  const models = [...estimator.querySelectorAll('[data-usage-model]')].map((row) => ({
    name: row.querySelector('th').textContent.trim(),
    rates: [...row.querySelectorAll('data')].map((rate) => Number(rate.value)),
  }));
  if (!Number.isFinite(paygRate) || paygRate <= 0 || !models.length) return;
  if (models.some(({ rates }) => rates.length !== tokens.length || rates.some((rate) => !Number.isFinite(rate) || rate < 0))) return;
  if (monthlyPlans.some(({ price, allowance, daily, weekly }) =>
    [price, allowance, daily, weekly].some((value) => !Number.isFinite(value) || value <= 0))) return;

  for (const [index, model] of models.entries()) {
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = model.name;
    select.append(option);
  }

  const dollars = new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', maximumFractionDigits: 6,
  });
  const yuan = new Intl.NumberFormat('zh-CN', {
    style: 'currency', currency: 'CNY', maximumFractionDigits: 6,
  });
  const limit = new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', maximumFractionDigits: 0,
  });

  function estimate() {
    const amounts = tokens.map((input) => Number(input.value));
    if (tokens.some((input) => !input.validity.valid) || amounts.some((amount) => !Number.isSafeInteger(amount) || amount < 0)) {
      summary.textContent = '请输入零或正整数 token 数。';
      recommendation.textContent = '';
      return;
    }
    const { rates } = models[Number(select.value)];
    const total = amounts.reduce((sum, amount, index) => sum + amount * rates[index], 0) / 1_000_000;
    const usage = '预计每月消耗 ' + dollars.format(total) + ' 模型额度';
    if (total === 0) {
      summary.textContent = usage + '，无需购买。';
      recommendation.textContent = '';
      return;
    }

    const payg = { price: total * paygRate };
    const eligible = monthlyPlans.filter(({ allowance }) => total <= allowance);
    const best = eligible.reduce((lowest, plan) => plan.price < lowest.price ? plan : lowest, payg);
    summary.textContent = usage + '，按量约 ' + yuan.format(payg.price) + '。';
    if (!eligible.length) {
      recommendation.textContent = '预计用量超出月卡总额度。';
    } else if (best === payg) {
      recommendation.textContent = '按月总额比较，按量更低。';
    } else {
      recommendation.textContent = `按月总额比较，${best.name} 月卡 ${yuan.format(best.price)}，须同时符合日上限 ${limit.format(best.daily)}、周上限 ${limit.format(best.weekly)}。`;
    }
  }

  fields.addEventListener('input', estimate);
  select.addEventListener('change', estimate);
  fields.hidden = false;
  output.hidden = false;
  estimate();
})();
