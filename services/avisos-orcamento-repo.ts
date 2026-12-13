import type { SupabaseClient } from '@supabase/supabase-js'
import { deslocarMes, inicioBusca } from '@/lib/financas/periodo'
import { semPresenteOculto } from '@/lib/muse/exclusoes'
import { folhasDoMes } from '@/lib/muse/orcamento'
import { comFiltroDeEspaco } from '@/lib/supabase/filtro-espaco'
import { lerCasasComAviso } from './avisos-cartao-repo'
import type { AvisosOrcamentoRepo } from './avisos-orcamento'
import type { Envio } from './avisos-compromissos'
import { listarTransacoes } from './financas-repo'
import { listarOrcamentosSub } from './orcamentos-repo'
import { carregarCategorias, listarOrcamentos } from './personalizacao-repo'

// Cliente de SERVIÇO (cron e ações, sem a pessoa na leitura). Lê UMA casa por vez com o cliente embrulhado no filtro de espaço
// (toda leitura ganha "casa_id in (a casa)"), com as mesmas funções das telas. O presente oculto sai antes de qualquer soma.
// Três meses para trás, o mesmo alcance das telas, para pegar compras de cartão cujo gasto cai no mês atual.
const MESES_ANTES = 3

export function criarAvisosOrcamentoRepo(
  db: SupabaseClient,
  base: { preferencias: AvisosOrcamentoRepo['preferencias']; reservar: (envios: Envio[]) => Promise<Envio[]> },
): AvisosOrcamentoRepo {
  return {
    casas: () => lerCasasComAviso(db),

    async casa(casaId) {
      return (await lerCasasComAviso(db, casaId))[0] ?? null
    },

    async dados(casaId, hoje) {
      const casa = comFiltroDeEspaco(db, [casaId])
      const mes = hoje.slice(0, 7)
      const [transacoes, categorias, orcamentos, orcamentosSub] = await Promise.all([
        listarTransacoes(casa, inicioBusca(deslocarMes(mes, -MESES_ANTES))),
        carregarCategorias(casa),
        listarOrcamentos(casa),
        listarOrcamentosSub(casa),
      ])
      return { folhas: folhasDoMes(semPresenteOculto(transacoes), mes, categorias.regras), tetos: { orcamentos, orcamentosSub } }
    },

    preferencias: base.preferencias,
    reservar: base.reservar,
  }
}
