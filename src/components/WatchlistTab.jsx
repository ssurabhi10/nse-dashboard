import { useState, useEffect, useCallback, useRef } from 'react';
import { callTool, fmtNum, fmtPct, pctClass } from '../mcp.js';

const STORAGE_KEY = 'nse-dashboard.watchlist';
const DEFAULT_LIST = ['RELIANCE', 'TCS', 'INFY', 'HDFCBANK'];

function loadList() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : DEFAULT_LIST;
  } catch {
    return DEFAULT_LIST;
  }
}

export default function WatchlistTab({ onSelectStock }) {
  const [symbols, setSymbols] = useState(loadList);
  const [quotes, setQuotes] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState([]);
  const debounce = useRef(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(symbols));
  }, [symbols]);

  const refresh = useCallback(async (list = symbols) => {
    if (!list.length) {
      setQuotes([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await callTool('bhavcopy', 'get_bulk_quote', { symbols: list });
      setQuotes(res.quotes || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [symbols]);

  useEffect(() => {
    refresh(loadList());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Symbol search with debounce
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

  const addSymbol = (sym) => {
    setSymbols((prev) => (prev.includes(sym) ? prev : [...prev, sym]));
    setQuery('');
    setMatches([]);
    refresh([...symbols, sym]);
  };

  const removeSymbol = (sym) => {
    const next = symbols.filter((s) => s !== sym);
    setSymbols(next);
    setQuotes((q) => (q || []).filter((r) => r.symbol !== sym));
  };

  return (
    <div>
      <div className="panel">
        <div className="row" style={{ position: 'relative' }}>
          <input
            placeholder="Search symbol to add (e.g. reliance)…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ flex: 1, minWidth: 220 }}
          />
          <button className="btn" onClick={() => refresh()} disabled={loading}>
            {loading ? '…' : 'Refresh'}
          </button>
          {matches.length > 0 && (
            <div className="search-results">
              {matches.map((m) => (
                <div key={m.symbol} onClick={() => addSymbol(m.symbol)}>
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

      {error && <div className="error">Quote fetch failed: {error}</div>}

      <div className="panel">
        <h2>Watchlist ({symbols.length})</h2>
        {!symbols.length ? (
          <div className="muted">No symbols yet — search above to add some.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Close</th>
                <th>Change</th>
                <th>Open</th>
                <th>High</th>
                <th>Low</th>
                <th>Volume</th>
                <th>Date</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(quotes || []).map((q) => (
                <tr key={q.symbol} className="clickable" onClick={() => onSelectStock(q.symbol)}>
                  <td>{q.symbol}</td>
                  <td>{fmtNum(q.close)}</td>
                  <td className={pctClass(q.pct_change)}>{fmtPct(q.pct_change)}</td>
                  <td className="muted">{fmtNum(q.open)}</td>
                  <td className="muted">{fmtNum(q.high)}</td>
                  <td className="muted">{fmtNum(q.low)}</td>
                  <td className="muted">{q.volume?.toLocaleString('en-IN')}</td>
                  <td className="muted">{q.date}</td>
                  <td>
                    <button
                      className="btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeSymbol(q.symbol);
                      }}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
