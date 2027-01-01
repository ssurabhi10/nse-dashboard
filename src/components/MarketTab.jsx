import { useState, useEffect, useCallback } from 'react';
import { callTool, fmtNum, fmtPct, pctClass } from '../mcp.js';

const STRIP_INDICES = ['NIFTY 50', 'NIFTY BANK', 'NIFTY IT', 'INDIA VIX'];

function MoversTable({ title, rows, onSelectStock }) {
  return (
    <div className="panel">
      <h2>{title}</h2>
      <table>
        <thead>
          <tr>
            <th>Symbol</th>
            <th>LTP</th>
            <th>Change</th>
            <th>Volume</th>
          </tr>
        </thead>
        <tbody>
          {(rows || []).slice(0, 10).map((r) => (
            <tr key={r.symbol} className="clickable" onClick={() => onSelectStock(r.symbol)}>
              <td>{r.symbol}</td>
              <td>{fmtNum(r.ltp)}</td>
              <td className={pctClass(r.perChange)}>{fmtPct(r.perChange)}</td>
              <td className="muted">{r.trade_quantity || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function MarketTab({ onSelectStock }) {
  const [indices, setIndices] = useState(null);
  const [gainers, setGainers] = useState(null);
  const [losers, setLosers] = useState(null);
  const [stamp, setStamp] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [idxResults, g, l] = await Promise.all([
        Promise.all(STRIP_INDICES.map((name) => callTool('cmmkt', 'cm_get_index_quote', { indexName: name }))),
        callTool('cmmkt', 'cm_get_live_gainers'),
        callTool('cmmkt', 'cm_get_live_losers'),
      ]);
      setIndices(idxResults.map((r) => r.index));
      setGainers(g?.data?.NIFTY?.data || []);
      setLosers(l?.data?.NIFTY?.data || []);
      setStamp(idxResults[0]?.nseTimestamp || g?.updatedAt || '');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);

  if (error) return <div className="error">Failed to load market data: {error}</div>;
  if (loading && !indices) return <div className="loading">Loading market data…</div>;

  return (
    <div>
      <div className="panel">
        <h2>
          Key Indices
          {stamp && <span className="stamp">as of {stamp}</span>}
          <button className="btn" style={{ float: 'right' }} onClick={load} disabled={loading}>
            {loading ? '…' : 'Refresh'}
          </button>
        </h2>
        <div className="strip">
          {(indices || []).map((ix) => (
            <div key={ix.indexName} className="index-card">
              <div className="name">{ix.indexName}</div>
              <div className="last">{fmtNum(ix.last)}</div>
              <div className={pctClass(ix.percChange)}>
                {fmtNum(ix.change)} ({fmtPct(ix.percChange)})
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="grid-2">
        <MoversTable title="NIFTY 50 — Top Gainers" rows={gainers} onSelectStock={onSelectStock} />
        <MoversTable title="NIFTY 50 — Top Losers" rows={losers} onSelectStock={onSelectStock} />
      </div>
    </div>
  );
}
