import { useState, useCallback } from 'react';
import MarketTab from './components/MarketTab.jsx';
import WatchlistTab from './components/WatchlistTab.jsx';
import StockTab from './components/StockTab.jsx';
import CompareTab from './components/CompareTab.jsx';

const TABS = [
  { id: 'market', label: 'Market' },
  { id: 'watchlist', label: 'Watchlist' },
  { id: 'stock', label: 'Stock' },
  { id: 'compare', label: 'Compare' },
];

export default function App() {
  const [tab, setTab] = useState('market');
  const [symbol, setSymbol] = useState('RELIANCE');

  const viewStock = useCallback((sym) => {
    setSymbol(sym);
    setTab('stock');
  }, []);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">NSE</span> Dashboard
        </div>
        <nav>
          {TABS.map((t) => (
            <button
              key={t.id}
              className={tab === t.id ? 'tab active' : 'tab'}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>
      <main>
        {tab === 'market' && <MarketTab onSelectStock={viewStock} />}
        {tab === 'watchlist' && <WatchlistTab onSelectStock={viewStock} />}
        {tab === 'stock' && <StockTab symbol={symbol} onSymbolChange={setSymbol} />}
        {tab === 'compare' && <CompareTab onSelectStock={viewStock} />}
      </main>
      <footer className="disclaimer">
        Data: NSE MCP servers (bhavcopy + live cash market). For personal educational/research use
        only — not investment advice. Live data refreshes only during NSE market hours
        (09:15–15:30 IST, Mon–Fri).
      </footer>
    </div>
  );
}
