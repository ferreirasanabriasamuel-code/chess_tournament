import type { NextConfig } from "next";

// ---------------------------------------------------------------------------
// Chess Tournament — configuración de Next.js
//
// La aplicación es un SITIO ESTÁTICO desplegado en GitHub Pages bajo
// /soldedama_community/ (no hay servidor Node.js en producción: los datos viven
// en Supabase y se leen/escriben desde el navegador con supabase-js + RLS).
//
// GITHUB_PAGES=true (workflow de publicación) → export estático con basePath
// /soldedama_community. En desarrollo (npm run dev) la app se sirve en la raíz.
// La ruta base se define EN COMPILACIÓN: el router cliente necesita conocerla
// para hidratar y navegar bajo ese prefijo (los enlaces de next/link la
// aplican solos; el tablero lee NEXT_PUBLIC_BASE_PATH).
// ---------------------------------------------------------------------------

const isPages = process.env.GITHUB_PAGES === "true";
const basePath = isPages ? "/soldedama_community" : undefined;

const nextConfig: NextConfig = {
  basePath,
  // Exportación estática completa: HTML+JS+CSS generados en `out/`. Sin
  // rutas dinámicas (los detalles van por query params) y sin API Routes.
  output: "export",
  // Las imágenes externas no se optimizan en build (no hay servidor que las
  // sirva); las piezas del tablero son SVG estáticos propios.
  images: { unoptimized: true },
  // Stockfish (WASM) se ejecuta SOLO en el worker de GitHub Actions: nada
  // del motor llega al bundle. Prisma queda igualmente fuera.
  serverExternalPackages: ["stockfish"],
  env: {
    // Rutas de recursos estáticos propios (piezas del tablero) para que
    // respeten el basePath en el build de Pages. Vacío en desarrollo.
    NEXT_PUBLIC_BASE_PATH: basePath ?? "",
  },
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
