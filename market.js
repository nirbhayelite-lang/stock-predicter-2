// Market data from Yahoo Finance's public (unofficial) endpoints. No API key needed.
const BASE = process.env.YAHOO_BASE || 'https://query1.finance.yahoo.com';

// Symbols that no longer exist under their old name
const RENAMED = { TATAMOTORS: 'TMPV' }; // Oct 2025 demerger (commercial vehicles: TMCV)

const cache = new Map();
const resolved = new Map();

async function getJson(path, ttlMs) {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttlMs) return hit.promise;

  const promise = (async () => {
    const res = await fetch(BASE + path, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) {
      const err = new Error(res.status === 404 ? 'Symbol not found'
        : res.status === 429 ? 'Price provider rate limit reached, try again shortly'
        : `Price provider error (${res.status})`);
      err.status = res.status === 404 ? 404 : 502;
      throw err;
    }
    return res.json();
  })();

  if (cache.size > 500) cache.clear();
  cache.set(path, { at: Date.now(), promise });
  promise.catch(() => cache.delete(path));
  return promise;
}

// Turn what the user typed into the Yahoo symbols worth trying, in order
function candidates(input, knownMap) {
  let s = String(input).toUpperCase().trim();
  const binance = s.match(/^BINANCE:(\w+?)USDT?$/);
  if (binance) return [`${binance[1]}-USD`];
  if (s.includes('/')) return [s.replace('/', '-')];

  s = s.replace(/\.BSE$/, '.BO').replace(/\.NSE$/, '.NS');
  const [, name, suffix = ''] = s.match(/^(.*?)(\.NS|\.BO)?$/);
  if (RENAMED[name]) return [RENAMED[name] + (suffix || '.NS')];
  if (/[.=^-]/.test(s) && !knownMap[s]) return [s];
  if (knownMap[s]) return [knownMap[s]];
  return [`${s}.NS`, s, `${s}.BO`]; // NSE first, then US, then BSE
}

async function chart(input, { range, interval, ttlMs, knownMap }) {
  const key = String(input).toUpperCase().trim();
  const list = resolved.has(key) ? [resolved.get(key)] : candidates(key, knownMap);
  let notFound;
  for (const symbol of list) {
    try {
      const json = await getJson(
        `/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`, ttlMs);
      const result = json.chart?.result?.[0];
      if (result?.meta?.regularMarketPrice > 0) {
        resolved.set(key, symbol);
        return result;
      }
    } catch (e) {
      if (e.status !== 404) throw e;
      notFound = e;
    }
  }
  throw notFound || Object.assign(new Error('Symbol not found'), { status: 404 });
}

function bars(result) {
  const q = result.indicators?.quote?.[0] || {};
  return (result.timestamp || [])
    .map((t, i) => ({
      t, open: q.open?.[i], high: q.high?.[i], low: q.low?.[i],
      close: q.close?.[i], volume: q.volume?.[i] ?? 0
    }))
    .filter(b => [b.open, b.high, b.low, b.close].every(Number.isFinite));
}

function marketState(meta) {
  if (meta.instrumentType === 'CRYPTOCURRENCY') return 'OPEN';
  const p = meta.currentTradingPeriod?.regular;
  const now = Date.now() / 1000;
  return p && now >= p.start && now < p.end ? 'OPEN' : 'CLOSED';
}

export async function getQuote(input, knownMap) {
  const result = await chart(input, { range: '1d', interval: '1m', ttlMs: 4000, knownMap });
  const m = result.meta;
  const day = bars(result);
  const price = m.regularMarketPrice;
  const prev = m.previousClose ?? m.chartPreviousClose ?? price;
  return {
    c: price,
    pc: prev,
    o: day[0]?.open ?? price,
    h: m.regularMarketDayHigh ?? price,
    l: m.regularMarketDayLow ?? price,
    d: price - prev,
    dp: prev ? ((price - prev) / prev) * 100 : 0,
    v: m.regularMarketVolume ?? null,
    t: m.regularMarketTime,
    symbol: m.symbol,
    name: m.longName || m.shortName || m.symbol,
    currency: m.currency,
    exchange: m.fullExchangeName || m.exchangeName,
    marketState: marketState(m),
    intraday: day.map(({ t, open, high, low, close, volume }) => ({ t, open, high, low, close, volume }))
  };
}

// Candles keyed by date, in the same shape the old API returned
export async function getSeries(input, knownMap, { range = '6mo', interval = '1d' } = {}) {
  const result = await chart(input, { range, interval, ttlMs: 60_000, knownMap });
  const offset = result.meta.gmtoffset || 0;
  const series = {};
  for (const b of bars(result)) {
    const iso = new Date((b.t + offset) * 1000).toISOString(); // exchange local time
    const key = interval === '1d' ? iso.slice(0, 10) : iso.slice(0, 19).replace('T', ' ');
    series[key] = {
      '1. open': String(b.open), '2. high': String(b.high), '3. low': String(b.low),
      '4. close': String(b.close), '5. volume': String(b.volume)
    };
  }
  // today's candle is still forming while the market is open
  const today = new Date(Date.now() + offset * 1000).toISOString().slice(0, 10);
  const unfinished = marketState(result.meta) === 'OPEN' ? today : null;
  return { series, symbol: result.meta.symbol, currency: result.meta.currency, unfinished };
}

// Live conversion rate to INR for a given currency
export async function rateToInr(currency, knownMap) {
  if (currency === 'INR') return 1;
  const { c } = await getQuote(`${currency}INR=X`, knownMap);
  return c;
}

export async function search(q) {
  const json = await getJson(
    `/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=10&newsCount=0`, 60_000);
  const rank = { NSI: 0, BSE: 1 };
  return (json.quotes || [])
    .filter(x => ['EQUITY', 'ETF', 'INDEX', 'CRYPTOCURRENCY'].includes(x.quoteType))
    .sort((a, b) => (rank[a.exchange] ?? 2) - (rank[b.exchange] ?? 2))
    .map(x => ({
      symbol: x.symbol,
      displaySymbol: x.symbol,
      description: x.longname || x.shortname || x.symbol,
      type: x.quoteType === 'CRYPTOCURRENCY' ? 'Crypto' : x.quoteType,
      exchange: x.exchange === 'NSI' ? 'NSE' : x.exchange === 'BSE' ? 'BSE'
        : x.quoteType === 'CRYPTOCURRENCY' ? 'CRYPTO' : (x.exchDisp || 'Other')
    }));
}
