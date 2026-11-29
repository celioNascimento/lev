import { timingSafeEqual } from 'node:crypto'

// Confere a chamada do cron da Vercel: ela manda "Authorization: Bearer <CRON_SECRET>".
// Devolve a resposta de recusa (500 sem segredo configurado, 401 se não bater) ou null se pode seguir.
// Sem CRON_SECRET configurado, recusa tudo.
export function recusarSeNaoForCron(request: Request, segredo = process.env.CRON_SECRET): Response | null {
  if (!segredo) return Response.json({ ok: false, erro: 'CRON_SECRET não configurado' }, { status: 500 })
  const a = Buffer.from(request.headers.get('authorization') ?? '')
  const b = Buffer.from(`Bearer ${segredo}`)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return Response.json({ ok: false, erro: 'não autorizado' }, { status: 401 })
  return null
}
