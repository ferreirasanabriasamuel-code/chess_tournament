import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // La demo de GitHub Pages vive bajo /chess_tournament; el sitio Node
  // normal conserva la raíz del dominio.
  basePath: process.env.GITHUB_PAGES === "true" ? "/chess_tournament" : undefined,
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
