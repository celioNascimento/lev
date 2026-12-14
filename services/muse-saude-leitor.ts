import type { SupabaseClient } from '@supabase/supabase-js'
import { conferirLancamentos } from '@/lib/financas/conferencia'
import { montarPainelCartao } from '@/lib/financas/cartao'
import { montarPainelInvestimentos } from '@/lib/financas/investimentos'
import { resumoDoMes } from '@/lib/financas/resumo-mes'
import { avaliarSaude, diasNoMes, gastosPorSub, mediaGastoMensal } from '@/lib/financas/saude'
import { rendaDoMes } from '@/lib/financas/validar'
import { saudeParaOMuse } from '@/lib/muse/saude'
import { comFiltroDeEspaco } from '@/lib/supabase/filtro-espaco'
import { listarCartoes, listarInvestimentos } from './financas-repo'
import { lerBase } from './muse-orcamento-leitores'
import { listarOrcamentosSub } from './orcamentos-repo'
import { listarOrcamentos, listarRenda } from './personalizacao-repo'

// Saúde financeira para o Muse (docs/passagem-muse-saude-veiculos.md). Mesma montagem da aba Saúde (components/ContasSaude.tsx), mas com a chave de SERVIÇO
// presa à casa da chave (casa_id nunca vem do pedido) e sem presente oculto (lerBase já o tira antes de qualquer soma). O valor investido só serve
// para calcular os meses de reserva e não sai.
export async function lerSaudeDoMuse(admin: SupabaseClient, e: { casaId: string; hoje: string }): Promise<Record<string, unknown>> {
  const db = comFiltroDeEspaco(admin, [e.casaId])
  const mes = e.hoje.slice(0, 7)
  const dia = Number(e.hoje.slice(8, 10))
  const [base, cartoes, rendas, orcamentos, orcamentosSub, investimentos] = await Promise.all([lerBase(db, mes), listarCartoes(db), listarRenda(db), listarOrcamentos(db), listarOrcamentosSub(db), listarInvestimentos(db)])
  const resumo = resumoDoMes(base.transacoes, mes, base.regras)
  const saude = avaliarSaude({
    renda: rendaDoMes(rendas, mes),
    gastoDoMes: resumo.gastou,
    gastosPorGrupo: resumo.porGrupo,
    diaDoMes: dia,
    diasNoMes: diasNoMes(mes),
    orcamentos,
    orcamentosSub,
    gastosPorSub: gastosPorSub(base.transacoes, mes, base.regras),
    investido: montarPainelInvestimentos(investimentos).total,
    mediaMensal: mediaGastoMensal(base.transacoes, mes, base.regras),
    fatura: cartoes.length > 0 ? cartoes.reduce((s, c) => s + c.faturaAtual, 0) : null,
    parcelasFuturas: montarPainelCartao(base.transacoes, mes, null, base.regras).parcelasFuturas,
  })
  return saudeParaOMuse(saude, { mes, conferirPendentes: conferirLancamentos(base.transacoes, e.hoje).length })
}
