/* Stockfish 19 Lite single-threaded, served from this GitHub Pages site. */
const BASE_PATH = self.location.pathname.startsWith("/soldedama_community/") ? "/soldedama_community/" : "/";
const ENGINE_FILE = "stockfish-19-lite-single.js";
self.Module = {
  locateFile: (path) => BASE_PATH + path,
};
importScripts(BASE_PATH + ENGINE_FILE);
