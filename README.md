# NSE Dashboard

Personal stock-analysis dashboard for NSE equities, built on the NSE MCP servers
(`nse-bhavcopy` historical data + `nse-cmmkt` live cash-market data).

**For personal educational/research use only — not investment advice.**

## Run

```bash
npm install
npm run dev   # → http://localhost:5173
```

## Features

- **Market** — key index strip (NIFTY 50, BANK, IT, VIX), NIFTY 50 top gainers/losers, 60s auto-refresh
- **Watchlist** — your symbols (persisted in localStorage), bulk quotes, search-to-add
- **Stock** — candlestick chart with volume + 50/200-DMA overlays (3–24 months), live quote,
  period stats, 52-week high/low, annualized volatility
- **Compare** — side-by-side stocks (return, drawdown) and indices (return, volatility,
  P/E, P/B, dividend yield)

## Architecture

```
Browser (React + lightweight-charts)
   │  fetch /mcp/bhavcopy · /mcp/cmmkt
   ▼
Vite dev-server proxy  (avoids browser CORS quirks)
   │  JSON-RPC over streamable HTTP
   ▼
mcp.nseindia.in  (MCP endpoints — plain tools/call, no SDK needed)
```

- `src/mcp.js` — minimal MCP client: `initialize` handshake, `Mcp-Session-Id` handling,
  SSE/JSON response parsing, `tools/call` with payload unwrapping
- `src/components/` — one React component per tab

## Notes

- Live data refreshes only during NSE market hours (09:15–15:30 IST, Mon–Fri); outside those
  hours it shows the last session.
- The MCP endpoints are third-party servers repackaging official NSE data — fine for a
  personal dashboard, but not something to build a redistributed/commercial product on
  (NSE data licensing applies).
- `npm run build` produces a static bundle in `dist/`, but the MCP proxy is dev-server only —
  keep using `npm run dev`.
