import { useState, useRef, useEffect } from 'react';
import { callTool, fmtNum, fmtPct, pctClass } from '../mcp.js';

const INDEX_CHOICES = [
  'Nifty 50',
  'Nifty Next 50',
  'Nifty Midcap 100',
  'NIFTY Smallcap 100',
  'Nifty Bank',
  'Nifty IT',
];

export default function CompareTab({ onSelectStock }) {
  const [symbols, setSymbols] = useState(['TCS', 'INFY', 'WIPRO']);
  const [months, setMonths] = useState(6);
  const [stockResult, setStockResult] = useState(null);
  const [pickedIndices, setPickedIndices] = useState(['Nifty 50', 'Nifty Midcap 100']);
  const [indexResult, setIndexResult] = useState(null);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const debounce = useRef(null);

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

  const runStockCompare = async () => {
    if (symbols.length < 2) return;
    setLoading(true);
    setError(null);
    try {
      setStockResult(await callTool('bhavcopy', 'compare_stocks', { symbols, months }));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const runIndexCompare = async () => {
    if (pickedIndices.length < 2) return;
    setLoading(true);
    setError(null);
    try {
      setIndexResult(
        await callTool('bhavcopy', 'compare_indices', {
          indexNames: pickedIndices,
          months,
          date: 'today',
        })
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const stockRows = stockResult?.stocks || [];
  const indexRows = indexResult?.indices || [];

  return (
    <div>
      <div className="panel">
        <h2>Compare Stocks</h2>
        <div className="chips" style={{ marginBottom: 12 }}>
          {symbols.map((s) => (
            <span key={s} className="chip">
              {s}
              <button onClick={() => setSymbols(symbols.filter((x) => x !== s))}>✕</button>
            </span>
          ))}
          <div style={{ position: 'relative' }}>
            <input
              placeholder="Add symbol…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ width: 160 }}
            />
            {matches.length > 0 && (
              <div className="search-results">
                {matches.map((m) => (
                  <div
                    key={m.symbol}
                    onClick={() => {
                      if (!symbols.includes(m.symbol) && symbols.length < 10) {
                        setSymbols([...symbols, m.symbol]);
                      }
                      setQuery('');
                      setMatches([]);
                    }}
                  >
                    <span>{m.symbol}</span>
                    <span className="muted">{fmtNum(m.last_close)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <select value={months} onChange={(e) => setMonths(Number(e.target.value))}>
            {[1, 3, 6, 12, 24].map((m) => (
              <option key={m} value={m}>
                {m} month{m > 1 ? 's' : ''}
              </option>
            ))}
          </select>
          <button className="btn primary" onClick={runStockCompare} disabled={loading || symbols.length < 2}>
            Compare
          </button>
        </div>
        {error && <div className="error">{error}</div>}
        {stockRows.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Start</th>
                <th>End</th>
                <th>Return</th>
                <th>Max Drawdown</th>
                <th>Trading Days</th>
              </tr>
            </thead>
            <tbody>
              {stockRows.map((r) => (
                <tr key={r.symbol} className="clickable" onClick={() => onSelectStock(r.symbol)}>
                  <td>
                    {r.symbol}
                    {stockResult?.best_performer === r.symbol && ' 🏆'}
                  </td>
                  <td>{fmtNum(r.start_price)}</td>
                  <td>{fmtNum(r.end_price)}</td>
                  <td className={pctClass(r.return_pct)}>{fmtPct(r.return_pct)}</td>
                  <td className="down">{r.max_drawdown != null ? `${fmtNum(r.max_drawdown)}%` : '—'}</td>
                  <td className="muted">{r.trading_days}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="panel">
        <h2>Compare Indices</h2>
        <div className="row" style={{ marginBottom: 12 }}>
          {INDEX_CHOICES.map((name) => (
            <label key={name} className="row" style={{ gap: 4 }}>
              <input
                type="checkbox"
                checked={pickedIndices.includes(name)}
                onChange={(e) =>
                  setPickedIndices(
                    e.target.checked
                      ? [...pickedIndices, name]
                      : pickedIndices.filter((x) => x !== name)
                  )
                }
              />
              {name}
            </label>
          ))}
          <button
            className="btn primary"
            onClick={runIndexCompare}
            disabled={loading || pickedIndices.length < 2}
          >
            Compare
          </button>
        </div>
        {indexRows.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Index</th>
                <th>Return</th>
                <th>Volatility (ann.)</th>
                <th>Max Drawdown</th>
                <th>P/E</th>
                <th>P/B</th>
                <th>Div Yield</th>
              </tr>
            </thead>
            <tbody>
              {indexRows.map((r) => (
                <tr key={r.index}>
                  <td>{r.index}</td>
                  <td className={pctClass(r.return_pct)}>{fmtPct(r.return_pct)}</td>
                  <td>
                    {r.volatility_annualised_pct != null
                      ? `${fmtNum(r.volatility_annualised_pct)}%`
                      : '—'}
                  </td>
                  <td className="down">
                    {r.max_drawdown_pct != null ? `${fmtNum(r.max_drawdown_pct)}%` : '—'}
                  </td>
                  <td>{fmtNum(r.pe)}</td>
                  <td>{fmtNum(r.pb)}</td>
                  <td>{r.div_yield_pct != null ? `${fmtNum(r.div_yield_pct)}%` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
