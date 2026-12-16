import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { marcarAvisoEntregue } from '@/services/muse-avisos'
import { criarAvisosRepo } from '@/services/muse-avisos-repo'
import { jsonDoMuse, responderMuse } from '@/services/muse-rotas'

// O Muse marca um aviso como entregue. Só chave com escopo "agenda" (chave só de leitura recebe 403). Idempotente.
// Aviso de outra pessoa, inexistente ou com id inválido: o mesmo 404, sem dado.
export const maxDuration = 30

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const admin = criarClienteAdmin()
  return responderMuse(
    request,
    { repo: criarChavesRepo(admin), agora: () => new Date() },
    async (ctx, _p, agora) => {
      const r = await marcarAvisoEntregue(criarAvisosRepo(admin), ctx, id, agora)
      return r.ok ? { ok: true } : jsonDoMuse({ erro: 'nao-encontrado' }, r.status)
    },
    { exigeAgenda: true },
  )
}
