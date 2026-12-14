import { after } from 'next/server'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { avisarLeituraDoMuseAgora } from '@/services/avisos-muse-agora'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { receberLeitura } from '@/services/muse-leitura'
import { criarLeituraRepo } from '@/services/muse-leitura-repo'
import { jsonDoMuse, responderMuse } from '@/services/muse-rotas'

// O Muse DEVOLVE ao Levia a leitura dele (só chave com escopo "agenda"). Só a mais recente fica, por 7 dias; aparece para o dono da chave na tela Análises.
export const maxDuration = 30

export async function POST(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(
    request,
    { repo: criarChavesRepo(admin), agora: () => new Date() },
    async (ctx, _params, agora, corpo) => {
      const r = await receberLeitura(criarLeituraRepo(admin), ctx, corpo, agora)
      if (!r.ok) return jsonDoMuse({ erro: r.erro, detalhe: r.detalhe }, r.status)
      after(() => avisarLeituraDoMuseAgora(admin, ctx.userId, r.achados))
      return jsonDoMuse({ ok: true, achados: r.achados, expiraEm: r.expiraEm }, 201)
    },
    { exigeAgenda: true, comCorpo: true },
  )
}
