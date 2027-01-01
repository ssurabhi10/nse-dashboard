import { useState, useEffect, useRef, useCallback } from 'react';
import { createChart } from 'lightweight-charts';
import { callTool, fmtNum, fmtPct, pctClass } from '../mcp.js';

function sma(data, period) {
  const out = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) continue;
    let sum = 0;
    for (let j = 0; j < period; j++) sum += data[i - j].close;
    out.push({ time: data[i].date, value: sum / period });
  }
  return out;
}

export default function StockTab({ symbol, onSymbolChange }) {
  const [months, setMonths] = useState(12);
  const [history, setHistory] = useState(null);
  const [quote, setQuote] = useState(null);
  const [hiLo, setHiLo] = useState(null);
  const [vol, setVol] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState([]);
  const chartRef = useRef(null);
  const debounce = useRef(null);

  const load = useCallback(async (sym, m) => {
    if (!sym) return;
    setLoading(true);
    setError(null);
    try {
      const [hist, q, hl, v] = await Promise.allSettled([
        callTool('bhavcopy', 'get_stock_history', { symbol: sym, months: m, endDate: '' }),
        callTool('cmmkt', 'cm_get_stock_quote', { symbol: sym }),
        callTool('bhavcopy', 'get_52_week_high_low', { symbol: sym }),
        callTool('bhavcopy', 'get_volatility', { symbol: sym, days: 30 }),
      ]);
      if (hist.status === 'rejected') throw new Error(hist.reason?.message || 'history failed');
      setHistory(hist.value);
      setQuote(q.status === 'fulfilled' ? q.value?.stock : null);
      setHiLo(hl.status === 'fulfilled' ? hl.value : null);
      setVol(v.status === 'fulfilled' ? v.value : null);
    } catch (e) {
      setError(e.message);
      setHistory(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(symbol, months);
  }, [symbol, months, load]);

  // Symbol search
  useEffect(() => {
    clearTimeout(debounce.current);
    if (query.trim().length < 2) {
      setMatches([]);
      return;
    }
    debounce.current = setTimeout(async () => {
      try {
        const res = await callTool('bhavcopy', 'search_symbols', { query: query.trim() });
        setMatches((res.results || []).slice(0, 8));
      } catch {
        setMatches([]);
      }
    }, 300);
    return () => clearTimeout(debounce.current);
  }, [query]);

  // Chart
  useEffect(() => {
    if (!history?.data?.length || !chartRef.current) return;
    const chart = createChart(chartRef.current, {
      layout: {
        background: { color: '#161b22' },
        textColor: '#8b98a9',
      },
      grid: {
        vertLines: { color: '#21262d' },
        horzLines: { color: '#21262d' },
      },
      timeScale: { borderColor: '#2a3342' },
      rightPriceScale: { borderColor: '#2a3342' },
      autoSize: true,
    });

    const data = history.data;
    const candles = chart.addCandlestickSeries({
      upColor: '#26a69a',
      downColor: '#ef5350',
      borderVisible: false,
      wickUpColor: '#26a69a',
      wickDownColor: '#ef5350',
    });
    candles.setData(
      data.map((d) => ({ time: d.date, open: d.open, high: d.high, low: d.low, close: d.close }))
    );

    const volume = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });
    chart.priceScale('').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    volume.setData(
      data.map((d) => ({
        time: d.date,
        value: d.volume,
        color: d.close >= d.open ? 'rgba(38,166,154,0.35)' : 'rgba(239,83,80,0.35)',
      }))
    );

    if (data.length >= 50) {
      chart
        .addLineSeries({ color: '#4d9fff', lineWidth: 1, priceLineVisible: false })
        .setData(sma(data, 50));
    }
    if (data.length >= 200) {
      chart
        .addLineSeries({ color: '#f0b429', lineWidth: 1, priceLineVisible: false })
        .setData(sma(data, 200));
    }

    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [history]);

  const s = history?.summary;
  const live = quote;

  return (
    <div>
      <div className="panel">
        <div className="row" style={{ position: 'relative' }}>
          <input
            placeholder="Search any NSE symbol…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ flex: 1, minWidth: 220 }}
          />
          {[3, 6, 12, 24].map((m) => (
            <button
              key={m}
              className={months === m ? 'btn primary' : 'btn'}
              onClick={() => setMonths(m)}
            >
              {m}M
            </button>
          ))}
          {matches.length > 0 && (
            <div className="search-results">
              {matches.map((m) => (
                <div
                  key={m.symbol}
                  onClick={() => {
                    onSymbolChange(m.symbol);
                    setQuery('');
                    setMatches([]);
                  }}
                >
                  <span>{m.symbol}</span>
                  <span className={pctClass(m.pct_change)}>
                    {fmtNum(m.last_close)} {fmtPct(m.pct_change)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {error && <div className="error">Failed to load {symbol}: {error}</div>}
      {loading && <div className="loading">Loading {symbol}…</div>}

      {history && (
        <>
          <div className="panel">
            <h2>
              {symbol}
              {live?.latestTimestamp && <span className="stamp">live: {live.latestTimestamp}</span>}
            </h2>
            <div className="stat-cards">
              <div className="stat-card">
                <div className="label">Last</div>
                <div className="value">{fmtNum(live?.lastTradedPrice ?? s?.last_close)}</div>
              </div>
              <div className="stat-card">
                <div className="label">Day Change</div>
                <div className={`value ${pctClass(live?.perChange)}`}>
                  {fmtPct(live?.perChange)}
                </div>
              </div>
              <div className="stat-card">
                <div className="label">{months}M Return</div>
                <div className={`value ${pctClass(s?.return_pct)}`}>{fmtPct(s?.return_pct)}</div>
              </div>
              <div className="stat-card">
                <div className="label">{months}M High / Low</div>
                <div className="value" style={{ fontSize: 14 }}>
                  {fmtNum(s?.period_high)} / {fmtNum(s?.period_low)}
                </div>
              </div>
              <div className="stat-card">
                <div className="label">52W High / Low</div>
                <div className="value" style={{ fontSize: 14 }}>
                  {fmtNum(hiLo?.['52w_high'] ?? live?.fiftyTwoWeekHigh)} /{' '}
                  {fmtNum(hiLo?.['52w_low'] ?? live?.fiftyTwoWeekLow)}
                </div>
              </div>
              <div className="stat-card">
                <div className="label">30D Volatility (ann.)</div>
                <div className="value">
                  {vol?.annualized_volatility_pct != null
                    ? `${fmtNum(vol.annualized_volatility_pct)}%`
                    : '—'}
                  {vol?.interpretation && (
                    <div className="muted" style={{ fontSize: 11, fontWeight: 400 }}>
                      {vol.interpretation}
                    </div>
                  )}
                </div>
              </div>
              <div className="stat-card">
                <div className="label">Avg Daily Vol</div>
                <div className="value" style={{ fontSize: 14 }}>
                  {s?.avg_daily_vol?.toLocaleString('en-IN') ?? '—'}
                </div>
              </div>
            </div>
          </div>
          <div className="panel">
            <h2>
              Price Chart <span className="stamp">candles + volume + 50/200 DMA</span>
            </h2>
            <div ref={chartRef} className="chart-wrap" />
          </div>
        </>
      )}
    </div>
  );
}
