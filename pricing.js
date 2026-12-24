(() => {
  const estimator = document.querySelector('[data-usage-estimator]');
  if (!estimator) return;

  const fields = estimator.querySelector('fieldset');
  const select = estimator.querySelector('[data-usage-select]');
  const tokens = [...estimator.querySelectorAll('[data-usage-tokens]')];
  const output = estimator.querySelector('[data-usage-result]');
  const summary = output.querySelector('[data-usage-summary]');
  const recommendation = output.querySelector('[data-usage-recommendation]');
  const paygRate = Number(document.getElementById('payg-unit-price')?.value);
  const monthlyPlans = ['Pro', 'Max'].map((name) => {
    const id = name.toLowerCase();
    return {
      name,
      price: Number(document.getElementById(id + '-price')?.value),
      allowance: Number(document.getElementById(id + '-allowance')?.value),
    };
  });
  const models = [...estimator.querySelectorAll('[data-usage-model]')].map((row) => ({
    name: row.querySelector('th').textContent.trim(),
    rates: [...row.querySelectorAll('data')].map((rate) => Number(rate.value)),
  }));
  if (!Number.isFinite(paygRate) || paygRate <= 0 || !models.length) return;
  if (models.some(({ rates }) => rates.length !== tokens.length || rates.some((rate) => !Number.isFinite(rate) || rate < 0))) return;
  if (monthlyPlans.some(({ price, allowance }) => !Number.isFinite(price) || !Number.isFinite(allowance) || price <= 0 || allowance <= 0)) return;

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

    const payg = { name: '按量', cost: total * paygRate };
    const best = monthlyPlans.reduce((lowest, { name, price, allowance }) => {
      const cost = price + Math.max(0, total - allowance) * paygRate;
      return cost < lowest.cost ? { name, cost } : lowest;
    }, payg);
    summary.textContent = usage + '，按量约 ' + yuan.format(payg.cost) + '。';
    recommendation.textContent = best === payg ? '建议按量。' : '建议 ' + best.name + '，约 ' + yuan.format(best.cost) + '。';
  }

  fields.addEventListener('input', estimate);
  select.addEventListener('change', estimate);
  fields.hidden = false;
  output.hidden = false;
  estimate();
})();
