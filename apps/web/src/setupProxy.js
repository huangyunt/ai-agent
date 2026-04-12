const { createProxyMiddleware } = require("http-proxy-middleware");

/** 开发环境转发 /api（含 WebSocket Upgrade），需显式 ws:true */
module.exports = function setupProxy(app) {
  app.use(
    "/api",
    createProxyMiddleware({
      target: "http://127.0.0.1:8000",
      changeOrigin: true,
      ws: true,
    })
  );
};
