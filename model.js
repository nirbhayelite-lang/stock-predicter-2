// 5-day outlook: logistic regression + likely price range, both tested walk-forward
// (every test prediction uses only data that was known on that day).
const AHEAD = 5;          // trading days
const MIN_TRAIN = 250;    // about a year
const RETRAIN = 20;

const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const std = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };
const quantile = (sorted, q) => sorted[Math.round(q * (sorted.length - 1))];

function featuresAt(c, v, i) {
  const ret = n => c[i] / c[i - n] - 1;
  const ma = n => mean(c.slice(i - n + 1, i + 1));
  const daily = [];
  let gain = 0, loss = 0;
  for (let k = i - 19; k <= i; k++) daily.push(c[k] / c[k - 1] - 1);
  for (let k = i - 13; k <= i; k++) {
    const d = c[k] - c[k - 1];
    if (d > 0) gain += d; else loss -= d;
  }
  const vol = std(daily) || 1e-6;
  const avgVol = mean(v.slice(i - 19, i + 1));
  const volRatio = avgVol ? mean(v.slice(i - 4, i + 1)) / avgVol - 1 : 0;
  return {
    vol,
    rsi: gain + loss ? (100 * gain) / (gain + loss) : 50,
    ma20: ma(20),
    x: [ret(1), ret(5), ret(20), c[i] / ma(20) - 1, ma(20) / ma(50) - 1,
      gain + loss ? gain / (gain + loss) - 0.5 : 0, vol, volRatio * Math.sign(ret(5))]
  };
}

function train(X, y) {
  const mu = X[0].map((_, j) => mean(X.map(r => r[j])));
  const sd = X[0].map((_, j) => std(X.map(r => r[j])) || 1);
  const scale = r => [1, ...r.map((v, j) => Math.max(-4, Math.min(4, (v - mu[j]) / sd[j])))];
  const Z = X.map(scale);
  const w = Array(Z[0].length).fill(0);
  for (let it = 0; it < 150; it++) {
    const grad = w.map((v, j) => (j ? 0.05 * v : 0)); // L2 penalty against overfitting
    Z.forEach((z, i) => {
      const err = 1 / (1 + Math.exp(-z.reduce((s, v, j) => s + v * w[j], 0))) - y[i];
      for (let j = 0; j < w.length; j++) grad[j] += (err * z[j]) / Z.length;
    });
    for (let j = 0; j < w.length; j++) w[j] -= 0.3 * grad[j];
  }
  return r => 1 / (1 + Math.exp(-scale(r).reduce((s, v, j) => s + v * w[j], 0)));
}

export function analyse(closes, volumes) {
  const n = closes.length;
  const rows = [];
  for (let i = 50; i < n; i++) {
    const f = featuresAt(closes, volumes, i);
    const future = i + AHEAD < n ? closes[i + AHEAD] / closes[i] - 1 : null;
    rows.push({ ...f, future, z: future === null ? null : future / (f.vol * Math.sqrt(AHEAD)) });
  }
  const known = rows.filter(r => r.future !== null);
  const now = rows.at(-1);

  // Walk-forward test
  let model, zs, majority, tested = 0, right = 0, baseRight = 0, ups = 0, inRange = 0;
  for (let t = MIN_TRAIN; t < known.length; t++) {
    if ((t - MIN_TRAIN) % RETRAIN === 0) {
      const past = known.slice(0, t - AHEAD + 1); // outcomes already known on day t
      const y = past.map(r => (r.future > 0 ? 1 : 0));
      model = train(past.map(r => r.x), y);
      majority = mean(y) >= 0.5;
      zs = past.map(r => r.z).sort((a, b) => a - b);
    }
    const r = known[t], up = r.future > 0;
    tested++;
    ups += up;
    right += (model(r.x) > 0.5) === up;
    baseRight += majority === up;
    inRange += r.z >= quantile(zs, 0.1) && r.z <= quantile(zs, 0.9);
  }

  const allZ = known.map(r => r.z).sort((a, b) => a - b);
  const move = q => quantile(allZ, q) * now.vol * Math.sqrt(AHEAD);
  const last = closes[n - 1];

  let backtest = null, probabilityUp = null, reliable = false;
  if (tested >= 100) {
    const accuracy = right / tested, baseline = baseRight / tested;
    // 5-day windows overlap, so only about tested/5 results are independent
    const margin = 2 * Math.sqrt((baseline * (1 - baseline)) / (tested / AHEAD));
    reliable = accuracy > 0.5 && accuracy - baseline > margin;
    probabilityUp = train(known.map(r => r.x), known.map(r => (r.future > 0 ? 1 : 0)))(now.x);
    backtest = {
      tested,
      accuracy: Math.round(accuracy * 100),
      baseline: Math.round(baseline * 100),
      rangeHitRate: Math.round((inRange / tested) * 100)
    };
  }

  const verdict = reliable && probabilityUp >= 0.55 ? 'LIKELY UP'
    : reliable && probabilityUp <= 0.45 ? 'LIKELY DOWN' : 'NO CLEAR SIGNAL';
  const verdictReason = !backtest
    ? 'Not enough history to test a direction forecast for this symbol.'
    : !reliable
      ? `On past data the model was right ${backtest.accuracy}% of the time, against ${backtest.baseline}% for simple guessing. That is not a real edge, so no direction is given.`
      : `On past data the model was right ${backtest.accuracy}% of the time, against ${backtest.baseline}% for simple guessing. It puts the chance of a rise at ${Math.round(probabilityUp * 100)}%.`;

  return {
    verdict, verdictReason, reliable, probabilityUp, backtest,
    low: last * (1 + move(0.1)),
    high: last * (1 + move(0.9)),
    rsi: Math.round(now.rsi),
    ma20: now.ma20
  };
}
