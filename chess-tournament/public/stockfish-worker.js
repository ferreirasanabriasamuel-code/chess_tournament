/* Same-origin worker wrapper for Stockfish.js. The WASM binary is fetched from jsDelivr. */
const ENGINE_BASE = "https://cdn.jsdelivr.net/npm/stockfish@19.0.2/bin/";
self.Module = {
  locateFile: (path) => ENGINE_BASE + path,
};
importScripts(ENGINE_BASE + "stockfish-19-lite-single.js");
