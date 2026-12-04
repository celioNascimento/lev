import type { NextConfig } from "next";
import { cabecalhosDoCofre } from "./lib/cofre/cabecalhos";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Extratos importados viajam como texto na ação do servidor (padrão: 1 MB). Só quem está logado chega lá.
  experimental: { serverActions: { bodySizeLimit: '8mb' } },
  // O cofre guarda chaves na memória da página: só o próprio site pode carregar script ou receber conexões (lib/cofre/cabecalhos.ts).
  async headers() {
    return [{ source: "/cofre", headers: cabecalhosDoCofre(process.env.NODE_ENV === "production") }];
  },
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
