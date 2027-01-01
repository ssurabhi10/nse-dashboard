// Minimal MCP (streamable-HTTP) JSON-RPC client for the NSE MCP servers.
// Talks to the Vite dev-proxy paths; the proxy forwards to mcp.nseindia.in.

const ENDPOINTS = {
  bhavcopy: '/mcp/bhavcopy',
  cmmkt: '/mcp/cmmkt',
};

const sessions = {}; // server -> Mcp-Session-Id
let idCounter = 0;

function parseSse(text) {
  // Server may answer with an SSE stream; take the last JSON data frame.
  const frames = text.split('\n').filter((l) => l.startsWith('data:'));
  for (let i = frames.length - 1; i >= 0; i--) {
    try {
      return JSON.parse(frames[i].slice(5).trim());
    } catch {
      /* keep looking */
    }
  }
  throw new Error('No JSON frame in SSE response');
}

async function rpc(server, method, params) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };
  if (sessions[server]) headers['Mcp-Session-Id'] = sessions[server];

  const isNotification = method.startsWith('notifications/');
  const body = { jsonrpc: '2.0', method, params };
  if (!isNotification) body.id = ++idCounter;

  const res = await fetch(ENDPOINTS[server], {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  const sid = res.headers.get('Mcp-Session-Id');
  if (sid) sessions[server] = sid;

  if (isNotification || res.status === 202) return null;
  if (!res.ok) throw new Error(`MCP ${server}: HTTP ${res.status}`);

  const ct = res.headers.get('content-type') || '';
  const payload = ct.includes('text/event-stream')
    ? parseSse(await res.text())
    : await res.json();

  if (payload.error) throw new Error(payload.error.message || 'MCP error');
  return payload.result;
}

async function ensureInit(server) {
  if (sessions[server]) return;
  await rpc(server, 'initialize', {
    protocolVersion: '2025-03-26',
    capabilities: {},
    clientInfo: { name: 'nse-dashboard', version: '0.1.0' },
  });
  try {
    await rpc(server, 'notifications/initialized');
  } catch {
    /* some servers skip the ack; harmless */
  }
}

/**
 * Call an MCP tool. Returns the parsed payload (tool results are JSON strings
 * inside content[0].text) or the raw string when it is not JSON.
 */
export async function callTool(server, name, args = {}) {
  await ensureInit(server);
  const result = await rpc(server, 'tools/call', { name, arguments: args });
  if (result?.isError) {
    throw new Error(result.content?.[0]?.text || `Tool ${name} failed`);
  }
  const text = result?.content?.[0]?.text;
  if (text == null) return result;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export const fmtNum = (n, digits = 2) =>
  n == null || Number.isNaN(Number(n))
    ? '—'
    : Number(n).toLocaleString('en-IN', {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });

export const fmtPct = (n) =>
  n == null || Number.isNaN(Number(n)) ? '—' : `${Number(n) > 0 ? '+' : ''}${Number(n).toFixed(2)}%`;

export const pctClass = (n) => (Number(n) > 0 ? 'up' : Number(n) < 0 ? 'down' : '');
