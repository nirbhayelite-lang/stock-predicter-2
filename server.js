import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { getQuote, getSeries, rateToInr, search } from './market.js';
import { analyse } from './model.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3008;

// API Keys (only used by /api/overview and /api/crypto/symbols)
const ALPHA_VANTAGE_API_KEY = 'FBQVVDIO3U6ZFJ8S';
const ALPHA_VANTAGE_BASE = 'https://www.alphavantage.co/query';
const FINNHUB_API_KEY = 'dc5cfehr01qochf1bfegdc5cfehr01qochf1bff0';
const FINNHUB_BASE = 'https://finnhub.io/api/v1';

// Symbol normalization for common Indian stocks (maps to yfinance/Alpha Vantage formats)
const SYMBOL_MAP = {
  // NSE format (.NS)
  'RELIANCE': 'RELIANCE.NS',
  'TCS': 'TCS.NS',
  'INFY': 'INFY.NS',
  'HDFCBANK': 'HDFCBANK.NS',
  'ICICIBANK': 'ICICIBANK.NS',
  'HINDUNILVR': 'HINDUNILVR.NS',
  'ITC': 'ITC.NS',
  'SBIN': 'SBIN.NS',
  'BHARTIARTL': 'BHARTIARTL.NS',
  'KOTAKBANK': 'KOTAKBANK.NS',
  'LT': 'LT.NS',
  'ASIANPAINT': 'ASIANPAINT.NS',
  'MARUTI': 'MARUTI.NS',
  'SUNPHARMA': 'SUNPHARMA.NS',
  'TITAN': 'TITAN.NS',
  'ULTRACEMCO': 'ULTRACEMCO.NS',
  'WIPRO': 'WIPRO.NS',
  'ONGC': 'ONGC.NS',
  'NTPC': 'NTPC.NS',
  'POWERGRID': 'POWERGRID.NS',
  'COALINDIA': 'COALINDIA.NS',
  'BAJFINANCE': 'BAJFINANCE.NS',
  'BAJAJFINSV': 'BAJAJFINSV.NS',
  'HCLTECH': 'HCLTECH.NS',
  'TECHM': 'TECHM.NS',
  'ADANIPORTS': 'ADANIPORTS.NS',
  'ADANIENT': 'ADANIENT.NS',
  'JSWSTEEL': 'JSWSTEEL.NS',
  'TATASTEEL': 'TATASTEEL.NS',
  'HINDALCO': 'HINDALCO.NS',
  'INDUSINDBK': 'INDUSINDBK.NS',
  'CIPLA': 'CIPLA.NS',
  'DRREDDY': 'DRREDDY.NS',
  'EICHERMOT': 'EICHERMOT.NS',
  'GRASIM': 'GRASIM.NS',
  'HEROMOTOCO': 'HEROMOTOCO.NS',
  'BPCL': 'BPCL.NS',
  'TATAMOTORS': 'TATAMOTORS.NS',
  'M&M': 'M&M.NS',
  'BAJAJ-AUTO': 'BAJAJ-AUTO.NS',
  'DIVISLAB': 'DIVISLAB.NS',

  // Tata Group stocks - NSE (.NS)
  'TATASTEEL': 'TATASTEEL.NS',
  'TATACONSUM': 'TATACONSUM.NS',
  'TATAPOWER': 'TATAPOWER.NS',
  'TATAPOWER.NS': 'TATAPOWER.NS',
  'TATAINVEST': 'TATAINVEST.NS',
  'TATAINVEST.NS': 'TATAINVEST.NS',
  'TATATECH': 'TATATECH.NS',
  'TATATECH.NS': 'TATATECH.NS',
  'TATACOMM': 'TATACOMM.NS',
  'TATACOMM.NS': 'TATACOMM.NS',
  'TATAMETALI': 'TATAMETALI.NS',
  'TATAMETALI.NS': 'TATAMETALI.NS',
  'TATAELXSI': 'TATAELXSI.NS',
  'TATAELXSI.NS': 'TATAELXSI.NS',
  'TATASTEEL.NS': 'TATASTEEL.NS',
  'TATAMOTORS.NS': 'TATAMOTORS.NS',
  'TCS.NS': 'TCS.NS',
  'TITAN.NS': 'TITAN.NS',
  'TATACONSUM.NS': 'TATACONSUM.NS',

  // Tata Group stocks - BSE (.BO)  
  'TATASTEEL.BO': 'TATASTEEL.BO',
  'TATAMOTORS.BO': 'TATAMOTORS.BO',
  'TCS.BO': 'TCS.BO',
  'TITAN.BO': 'TITAN.BO',
  'TATACONSUM.BO': 'TATACONSUM.BO',
  'TATAPOWER.BO': 'TATAPOWER.BO',
  'TATAELXSI.BO': 'TATAELXSI.BO',
  'TATACOMM.BO': 'TATACOMM.BO',
  'APOLLOHOSP': 'APOLLOHOSP.NS',
  'BRITANNIA': 'BRITANNIA.NS',
  'NESTLEIND': 'NESTLEIND.NS',
  'TATACONSUM': 'TATACONSUM.NS',
  'HDFCLIFE': 'HDFCLIFE.NS',
  'SBILIFE': 'SBILIFE.NS',
  'ICICIPRULI': 'ICICIPRULI.NS',
  'PIDILITIND': 'PIDILITIND.NS',
  'SHREECEM': 'SHREECEM.NS',
  'AMBUJACEM': 'AMBUJACEM.NS',
  'ACC': 'ACC.NS',
  'VEDL': 'VEDL.NS',
  'GAIL': 'GAIL.NS',
  'IOC': 'IOC.NS',
  'RECLTD': 'RECLTD.NS',
  'PFC': 'PFC.NS',
  'NHPC': 'NHPC.NS',
  'SJVN': 'SJVN.NS',
  'IRFC': 'IRFC.NS',
  'IRCON': 'IRCON.NS',
  'RVNL': 'RVNL.NS',
  'HAL': 'HAL.NS',
  'BEL': 'BEL.NS',
  'BDL': 'BDL.NS',
  'MDL': 'MDL.NS',
  'GRSE': 'GRSE.NS',
  'COCHINSHIP': 'COCHINSHIP.NS',
  'MAZDOCK': 'MAZDOCK.NS',
  'GMDCLTD': 'GMDCLTD.NS',
  'NMDC': 'NMDC.NS',
  'SAIL': 'SAIL.NS',
  'HINDZINC': 'HINDZINC.NS',
  'NATIONALUM': 'NATIONALUM.NS',
  'JINDALSTEL': 'JINDALSTEL.NS',
  'WELCORP': 'WELCORP.NS',
  'APLAPOLLO': 'APLAPOLLO.NS',
  'RATNAMANI': 'RATNAMANI.NS',
  'SKFINDIA': 'SKFINDIA.NS',
  'TIMKEN': 'TIMKEN.NS',
  'SCHAEFFLER': 'SCHAEFFLER.NS',
  'NRBBEARING': 'NRBBEARING.NS',
  'KENNAMETAL': 'KENNAMETAL.NS',
  'GARWALLROP': 'GARWALLROP.NS',
  'WELSPUNIND': 'WELSPUNIND.NS',
  'TRIDENT': 'TRIDENT.NS',
  'RAYMOND': 'RAYMOND.NS',
  'VARDHMAN': 'VARDHMAN.NS',
  'KPRMILL': 'KPRMILL.NS',
  'ARVIND': 'ARVIND.NS',
  'ALOKINDS': 'ALOKINDS.NS',
  'SIYARAM': 'SIYARAM.NS',
  'MAYURUNIQ': 'MAYURUNIQ.NS',
  'SPAPPHARM': 'SPAPPHARM.NS',
  'AJANTPHARM': 'AJANTPHARM.NS',
  'LUPIN': 'LUPIN.NS',
  'AUROPHARMA': 'AUROPHARMA.NS',
  'TORNTPHARM': 'TORNTPHARM.NS',
  'ZYDUSLIFE': 'ZYDUSLIFE.NS',
  'ALKEM': 'ALKEM.NS',
  'GLENMARK': 'GLENMARK.NS',
  'BIOCON': 'BIOCON.NS',
  'LAURUSLABS': 'LAURUSLABS.NS',
  'MANKIND': 'MANKIND.NS',
  'ERIS': 'ERIS.NS',
  'SOLARA': 'SOLARA.NS',
  'NATCOPHARM': 'NATCOPHARM.NS',
  'GRANULES': 'GRANULES.NS',
  'STRIDES': 'STRIDES.NS',
  'SEQUENT': 'SEQUENT.NS',
  'CAPLIN': 'CAPLIN.NS',
  'JBCHEPHARM': 'JBCHEPHARM.NS',
  'PFIZER': 'PFIZER.NS',
  'SANOFI': 'SANOFI.NS',
  'GLAXO': 'GLAXO.NS',
  'ABBOTINDIA': 'ABBOTINDIA.NS',
  'PROCTER': 'PROCTER.NS',
  'COLPAL': 'COLPAL.NS',
  'DABUR': 'DABUR.NS',
  'MARICO': 'MARICO.NS',
  'GODREJCP': 'GODREJCP.NS',
  'EMAMILTD': 'EMAMILTD.NS',
  'JYOTHYLAB': 'JYOTHYLAB.NS',
  'BAJAJCON': 'BAJAJCON.NS',
  'HAVELLS': 'HAVELLS.NS',
  'CROMPTON': 'CROMPTON.NS',
  'VOLTAS': 'VOLTAS.NS',
  'BLUESTARCO': 'BLUESTARCO.NS',
  'AMBER': 'AMBER.NS',
  'DIXON': 'DIXON.NS',
  'POLYCAB': 'POLYCAB.NS',
  'FINOLEX': 'FINOLEX.NS',
  'KEI': 'KEI.NS',
  'RRKABEL': 'RRKABEL.NS',
  'HAVELLS': 'HAVELLS.NS',
  'ORIENTELEC': 'ORIENTELEC.NS',
  'SYMPHONY': 'SYMPHONY.NS',
  'TTKPRESTIG': 'TTKPRESTIG.NS',
  'BUTTERFLY': 'BUTTERFLY.NS',
  'STOVEKRAFT': 'STOVEKRAFT.NS',
  'CERA': 'CERA.NS',
  'KAJARIACER': 'KAJARIACER.NS',
  'SOMANYCERA': 'SOMANYCERA.NS',
  'ASIANTILES': 'ASIANTILES.NS',
  'ORIENTCEM': 'ORIENTCEM.NS',
  'PRISMCEM': 'PRISMCEM.NS',
  'JKCEMENT': 'JKCEMENT.NS',
  'HEIDELBERG': 'HEIDELBERG.NS',
  'DALMIACEM': 'DALMIACEM.NS',
  'RAMCOCEM': 'RAMCOCEM.NS',
  'BIRLACORPN': 'BIRLACORPN.NS',
  'MANGALMCEM': 'MANGALMCEM.NS',
  'SAGARCEM': 'SAGARCEM.NS',
  'KCP': 'KCP.NS',
  'DELTACORP': 'DELTACORP.NS',
  'EASEMYTRIP': 'EASEMYTRIP.NS',
  'IXIGO': 'IXIGO.NS',
  'YATRA': 'YATRA.NS',
  'THOMASCOOK': 'THOMASCOOK.NS',
  'COXKINGS': 'COXKINGS.NS',
  'TCI': 'TCI.NS',
  'VRLLOG': 'VRLLOG.NS',
  'GATI': 'GATI.NS',
  'BLUEDART': 'BLUEDART.NS',
  'DTDC': 'DTDC.NS',
  'SAFEXPRESS': 'SAFEXPRESS.NS',
  'MAHLOG': 'MAHLOG.NS',
  'TVSLOG': 'TVSLOG.NS',
  'XPROINDIA': 'XPROINDIA.NS',
  'SUPREMEIND': 'SUPREMEIND.NS',
  'NILKAMAL': 'NILKAMAL.NS',
  'TIMEXGROUP': 'TIMEXGROUP.NS',
  'KAJARIACER': 'KAJARIACER.NS',
  'RAJESHEXPO': 'RAJESHEXPO.NS',
  'GOKALDAS': 'GOKALDAS.NS',
  'LOVABLE': 'LOVABLE.NS',
  'MONTECARLO': 'MONTECARLO.NS',
  'SPENCERS': 'SPENCERS.NS',
  'TRENT': 'TRENT.NS',
  'SHOPPERS': 'SHOPPERS.NS',
  'AVENUE': 'AVENUE.NS',
  'DMART': 'DMART.NS',
  'METROBRAND': 'METROBRAND.NS',
  'RELAXO': 'RELAXO.NS',
  'BATA': 'BATA.NS',
  'LIBERTY': 'LIBERTY.NS',
  'KHADIM': 'KHADIM.NS',
  'RELAXO': 'RELAXO.NS',
  'MIRZA': 'MIRZA.NS',
  'CAMPUS': 'CAMPUS.NS',
  'ASTRAL': 'ASTRAL.NS',
  'PRINCEPIPE': 'PRINCEPIPE.NS',
  'SUPREMEIND': 'SUPREMEIND.NS',
  'FINOLEX': 'FINOLEX.NS',
  'ASTRAL': 'ASTRAL.NS',
  'ASHOKLEY': 'ASHOKLEY.NS',
  'EICHERMOT': 'EICHERMOT.NS',
  'M&M': 'M&M.NS',
  'TATAMOTORS': 'TATAMOTORS.NS',
  'MARUTI': 'MARUTI.NS',
  'BAJAJ-AUTO': 'BAJAJ-AUTO.NS',
  'HEROMOTOCO': 'HEROMOTOCO.NS',
  'TVSMOTOR': 'TVSMOTOR.NS',
  'MOTHERSUMI': 'MOTHERSUMI.NS',
  'BOSCH': 'BOSCH.NS',
  'MOTHERSON': 'MOTHERSON.NS',
  'SUNDRMFAST': 'SUNDRMFAST.NS',
  'ENDURANCE': 'ENDURANCE.NS',
  'EXIDEIND': 'EXIDEIND.NS',
  'AMARAJABAT': 'AMARAJABAT.NS',
  'FIEMIND': 'FIEMIND.NS',
  'LUMINOUS': 'LUMINOUS.NS',
  'GABRIEL': 'GABRIEL.NS',
  'MINDA': 'MINDA.NS',
  'SUBROS': 'SUBROS.NS',
  'SANDHAR': 'SANDHAR.NS',
  'UNOMINDA': 'UNOMINDA.NS',
  'GICHOUSING': 'GICHOUSING.NS',
  'LICHSGFIN': 'LICHSGFIN.NS',
  'PNBHOUSING': 'PNBHOUSING.NS',
  'REPCOHOME': 'REPCOHOME.NS',
  'AADHARHFC': 'AADHARHFC.NS',
  'MANAPPURAM': 'MANAPPURAM.NS',
  'MUTHOOTFIN': 'MUTHOOTFIN.NS',
  'CHOLAFIN': 'CHOLAFIN.NS',
  'SHRIRAMFIN': 'SHRIRAMFIN.NS',
  'BAJFINANCE': 'BAJFINANCE.NS',
  'BAJAJFINSV': 'BAJAJFINSV.NS',
  'HDBFINANCE': 'HDBFINANCE.NS',
  'KOTAKMAHINDRA': 'KOTAKMAHINDRA.NS',
  'IDFCFIRSTB': 'IDFCFIRSTB.NS',
  'RBLBANK': 'RBLBANK.NS',
  'FEDERALBNK': 'FEDERALBNK.NS',
  'YESBANK': 'YESBANK.NS',
  'BANKBARODA': 'BANKBARODA.NS',
  'CANBK': 'CANBK.NS',
  'INDIANB': 'INDIANB.NS',
  'UNIONBANK': 'UNIONBANK.NS',
  'CENTRALBK': 'CENTRALBK.NS',
  'IOB': 'IOB.NS',
  'UCOBANK': 'UCOBANK.NS',
  'BANKOFINDIA': 'BANKOFINDIA.NS',
  'PUNJABNB': 'PUNJABNB.NS',
  'IDBI': 'IDBI.NS',
  'J&KBANK': 'J&KBANK.NS',
  'KARURVYSYA': 'KARURVYSYA.NS',
  'LAKSHMIVIL': 'LAKSHMIVIL.NS',
  'CITYUNION': 'CITYUNION.NS',
  'DCB': 'DCB.NS',
  'KARNATAKA': 'KARNATAKA.NS',
  'TMB': 'TMB.NS',
  'SOUTHBANK': 'SOUTHBANK.NS',
  'DHANIBANK': 'DHANIBANK.NS',
  'RBLBANK': 'RBLBANK.NS',
  'EQUITAS': 'EQUITAS.NS',
  'UJJIVANSFB': 'UJJIVANSFB.NS',
  'SURYODAY': 'SURYODAY.NS',
  'FINCARE': 'FINCARE.NS',
  'ESAF': 'ESAF.NS',
  'JANA': 'JANA.NS',
  'NORTHERN': 'NORTHERN.NS',
  'SVIBANK': 'SVIBANK.NS',
  'DHANLAXMI': 'DHANLAXMI.NS',
  'RATNAKAR': 'RATNAKAR.NS',
  'JAIPURBANK': 'JAIPURBANK.NS',
  'THANE': 'THANE.NS',
  'KALYAN': 'KALYAN.NS',
  'DOMBIVLI': 'DOMBIVLI.NS',
  'VASAI': 'VASAI.NS',
  'MIRA': 'MIRA.NS',
  'BHIWANDI': 'BHIWANDI.NS',
  'ULHASNAGAR': 'ULHASNAGAR.NS',
  'AMBARNATH': 'AMBARNATH.NS',
  'BADLAPUR': 'BADLAPUR.NS',
  'KALYAN': 'KALYAN.NS',
  'DOMBIVLI': 'DOMBIVLI.NS',
  'VASAI': 'VASAI.NS',
  'MIRA': 'MIRA.NS',
  'BHIWANDI': 'BHIWANDI.NS',
  'ULHASNAGAR': 'ULHASNAGAR.NS',
  'AMBARNATH': 'AMBARNATH.NS',
  'BADLAPUR': 'BADLAPUR.NS',
};

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Express 4 does not catch async errors by itself
const route = fn => (req, res) => fn(req, res).catch(e => {
  console.error(`${req.originalUrl}: ${e.message}`);
  res.status(e.status || 502).json({ error: e.status ? e.message : 'Could not reach the price provider' });
});
const need = (req, name) => {
  const value = String(req.query[name] || '').trim();
  if (!value) throw Object.assign(new Error(`Query parameter ${name} is required`), { status: 400 });
  return value;
};

app.get('/api/search', route(async (req, res) => {
  const results = await search(need(req, 'q'));
  res.json({ source: 'yahoo', results });
}));

// Live price
app.get('/api/quote', route(async (req, res) => {
  const data = await getQuote(need(req, 'symbol'), SYMBOL_MAP);
  res.set('Cache-Control', 'no-store').json({ source: 'yahoo', data });
}));

// Live prices for a watchlist: /api/quotes?symbols=TCS,INFY
app.get('/api/quotes', route(async (req, res) => {
  const symbols = need(req, 'symbols').split(',').slice(0, 25);
  const data = await Promise.all(symbols.map(async requested => {
    try {
      const { intraday, ...quote } = await getQuote(requested, SYMBOL_MAP);
      const step = Math.max(1, Math.ceil(intraday.length / 40));
      const spark = intraday.filter((_, i) => i % step === 0).map(b => b.close);
      return { requested, ...quote, spark };
    } catch (e) {
      return { requested, error: e.message };
    }
  }));
  res.set('Cache-Control', 'no-store').json({ data });
}));

app.get('/api/daily', route(async (req, res) => {
  const { series } = await getSeries(need(req, 'symbol'), SYMBOL_MAP, { range: '3mo' });
  res.json({ source: 'yahoo', data: { 'Time Series (Daily)': series } });
}));

app.get('/api/intraday', route(async (req, res) => {
  const interval = ['1min', '5min', '15min', '30min', '60min'].includes(req.query.interval)
    ? req.query.interval : '5min';
  const { series } = await getSeries(need(req, 'symbol'), SYMBOL_MAP,
    { range: '5d', interval: interval.replace('min', 'm') });
  res.json({ source: 'yahoo', data: { [`Time Series (${interval})`]: series } });
}));

// Get company overview / profile
app.get('/api/overview', async (req, res) => {
  const { symbol } = req.query;
  if (!symbol) {
    return res.status(400).json({ error: 'Symbol parameter is required' });
  }

  // Try Alpha Vantage
  try {
    const url = `${ALPHA_VANTAGE_BASE}?function=OVERVIEW&symbol=${encodeURIComponent(symbol)}&apikey=${ALPHA_VANTAGE_API_KEY}`;
    const response = await fetch(url);
    const data = await response.json();
    
    if (Object.keys(data).length > 0 && !data['Note'] && !data['Information']) {
      return res.json({ source: 'alphavantage', data });
    }
  } catch (e) {
    // Continue to Finnhub
  }

  // Fallback to Finnhub profile
  try {
    const url = `${FINNHUB_BASE}/stock/profile2?symbol=${encodeURIComponent(symbol)}&token=${FINNHUB_API_KEY}`;
    const response = await fetch(url);
    const data = await response.json();
    
    if (Object.keys(data).length > 0) {
      return res.json({ source: 'finnhub', data });
    }
  } catch (e) {
    // Continue to error
  }

  res.status(404).json({ error: 'Company overview not found' });
});

// Crypto endpoints using Finnhub (supports crypto symbols like BINANCE:BTCUSDT)
app.get('/api/crypto/symbols', async (req, res) => {
  try {
    const url = `${FINNHUB_BASE}/crypto/symbol?exchange=BINANCE&token=${FINNHUB_API_KEY}`;
    const response = await fetch(url);
    const data = await response.json();
    res.json({ source: 'finnhub', data });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch crypto symbols' });
  }
});

app.get('/api/crypto/candles', route(async (req, res) => {
  const { series } = await getSeries(need(req, 'symbol'), SYMBOL_MAP);
  res.json({ source: 'yahoo', data: { 'Time Series (Daily)': series } });
}));

// 5-day outlook for stocks and crypto
app.get('/api/predict', route(async (req, res) => {
  const symbol = need(req, 'symbol');
  const { series, currency, unfinished } = await getSeries(symbol, SYMBOL_MAP, { range: '5y' });
  const dates = Object.keys(series).sort().filter(d => d !== unfinished);

  if (dates.length < 120) {
    return res.status(404).json({ error: 'Not enough price history to analyse this symbol' });
  }

  const closes = dates.map(d => Number(series[d]['4. close']));
  const result = analyse(closes, dates.map(d => Number(series[d]['5. volume'])));
  const fx = await rateToInr(currency, SYMBOL_MAP);

  res.json({
    symbol,
    source: 'yahoo',
    lastUpdated: dates.at(-1),
    ...result,
    low: result.low * fx,
    high: result.high * fx,
    ma20: result.ma20 * fx,
    currentPrice: closes.at(-1) * fx,
    chartData: dates.slice(-60).map(d => ({
      date: d,
      open: series[d]['1. open'] * fx,
      high: series[d]['2. high'] * fx,
      low: series[d]['3. low'] * fx,
      close: series[d]['4. close'] * fx,
      volume: Number(series[d]['5. volume'])
    }))
  });
}));

app.listen(PORT, () => {
  console.log(`Stock Analyzer running on http://localhost:${PORT}`);
}).on('error', e => {
  console.error(e.code === 'EADDRINUSE'
    ? `Port ${PORT} is already in use. Close the other server window, then start again.`
    : e.message);
  process.exit(1);
});
