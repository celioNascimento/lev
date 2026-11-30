import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Extratos importados viajam como texto na ação do servidor (padrão: 1 MB). Só quem está logado chega lá.
  experimental: { serverActions: { bodySizeLimit: '8mb' } },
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
