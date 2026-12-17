import type { NextConfig } from "next";

// La versión pública de GitHub Pages vive bajo /chess_tournament; el sitio
// Node normal conserva la raíz del dominio. El basePath se define EN COMPILACIÓN:
// el router cliente del build de Pages necesita conocerlo para hidratar y
// navegar correctamente bajo ese prefijo (los enlaces de next/link lo aplican
// solos; el tablero lo lee de NEXT_PUBLIC_BASE_PATH).
const basePath = process.env.GITHUB_PAGES === "true" ? "/chess_tournament" : undefined;

const nextConfig: NextConfig = {
  basePath,
  // Stockfish (WASM) se carga en runtime desde node_modules — nunca debe ser
  // empaquetado por el bundler (su findEngine resuelve rutas relativas a
  // __dirname del paquete). Prisma queda igualmente fuera del bundle.
  serverExternalPackages: ["stockfish"],
  env: {
    // Rutas de recursos estáticos propios (piezas del tablero) para que
    // respeten el basePath en el build de Pages. Vacío en el sitio normal.
    NEXT_PUBLIC_BASE_PATH: basePath ?? "",
  },
  // Chess Tournament consulta la base de datos en cada visita (archivo vivo
  // con mutaciones desde el panel), así que se desactiva el caché de
  // componentes y se sirven páginas dinámicas.
  cacheComponents: false,
  // Ocultar el indicador flotante de desarrollo (se superponía al pie del sidebar)
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
