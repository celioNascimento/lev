<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Mapa de processos (regra do projeto)

Antes de mudar um fluxo, leia o processo dele em [`docs/mapa`](docs/mapa/README.md). Toda PR que muda um fluxo atualiza, na mesma PR, os arquivos de `docs/mapa` e o mapa visual (`node docs/mapa/montar.mjs`, depois publicar na página do mapa). O teste `tests/mapa-de-processos.test.ts` confere o mapa contra o código e as migrations.
