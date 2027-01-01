import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The MCP endpoints are single-URL JSON-RPC services. The dev-server proxy
// avoids browser CORS quirks (the server sends duplicate ACAO headers).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/mcp/bhavcopy': {
        target: 'https://mcp.nseindia.in',
        changeOrigin: true,
        rewrite: () => '/bhavcopy/cm/mcp',
      },
      '/mcp/cmmkt': {
        target: 'https://mcp.nseindia.in',
        changeOrigin: true,
        rewrite: () => '/cmmkt/mcp',
      },
    },
  },
});
