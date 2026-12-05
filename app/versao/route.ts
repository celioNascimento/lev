// Mostra qual versão do Levia está no ar (commit, ambiente e dia do deploy). Aberta a todos, sem dado de pessoa: serve para conferir, de fora, se um deploy chegou ao endereço.
export function GET() {
  const commit = process.env.VERCEL_GIT_COMMIT_SHA
  return Response.json(
    {
      commit: commit ? commit.slice(0, 7) : null,
      ramo: process.env.VERCEL_GIT_COMMIT_REF ?? null,
      ambiente: process.env.VERCEL_ENV ?? null,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
