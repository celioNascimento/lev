import type { SupabaseClient } from '@supabase/supabase-js'
import { agendaDaAnalise, contasDaAnalise, diaDaComparacao, montarAnalise, tetosDaAnalise, type Analise } from '@/lib/analises/analise'
import { folhasAteODia } from '@/lib/analises/gastos'
import { semPresenteOculto } from '@/lib/muse/exclusoes'
import { folhasDoMes, orcamentosParaOMuse } from '@/lib/muse/orcamento'
import { somarDias } from '@/lib/quadro/agenda'
import { comFiltroDeEspaco } from '@/lib/supabase/filtro-espaco'
import { lerCaixaDoMes } from './home-mes'
import { lerAgendaDoMuse, lerContasDoMuse } from './muse-leitores'
import { lerBase } from './muse-orcamento-leitores'
import { listarOrcamentosSub } from './orcamentos-repo'
import { listarOrcamentos } from './personalizacao-repo'

// A análise da casa (docs/passagem-analises.md). Uma só leitura serve à tela e à rota do Muse: lê com a chave de SERVIÇO, presa à casa
// (casa_id vem da sessão ou da chave, nunca de um pedido), pelos mesmos leitores do Muse. Por isso o que o Muse não vê (presente oculto,
// menores, veículos, projetos, investimentos) também não chega aqui. Nada é gravado.
export async function lerAnaliseDaCasa(admin: SupabaseClient, e: { casaId: string; userId: string; hoje: string }): Promise<Analise> {
  const db = comFiltroDeEspaco(admin, [e.casaId])
  const { mes, mesAnterior, ateODia, ateODiaAnterior } = diaDaComparacao(e.hoje)
  const mesDoFim = somarDias(e.hoje, 7).slice(0, 7)
  const [base, orcamentos, orcamentosSub, caixa, caixaAnterior, contasDoMes, contasDoFim, agenda] = await Promise.all([
    lerBase(db, mes),
    listarOrcamentos(db),
    listarOrcamentosSub(db),
    lerCaixaDoMes(db, mes, e.hoje, semPresenteOculto),
    lerCaixaDoMes(db, mesAnterior, e.hoje, semPresenteOculto),
    lerContasDoMuse(admin, { casaId: e.casaId, mes, hoje: e.hoje }),
    // O fim da janela de 7 dias pode cair no mês seguinte.
    mesDoFim !== mes ? lerContasDoMuse(admin, { casaId: e.casaId, mes: mesDoFim, hoje: e.hoje }) : Promise.resolve([]),
    lerAgendaDoMuse(admin, { casaId: e.casaId, userId: e.userId, hoje: e.hoje, dias: 7 }),
  ])
  const tetos = tetosDaAnalise(orcamentosParaOMuse(folhasDoMes(base.transacoes, mes, base.regras), { orcamentos, orcamentosSub }))
  return montarAnalise({
    hoje: e.hoje,
    tetos,
    atual: folhasAteODia(base.transacoes, mes, ateODia, base.regras),
    anterior: folhasAteODia(base.transacoes, mesAnterior, ateODiaAnterior, base.regras),
    contas: contasDaAnalise([...contasDoMes, ...contasDoFim]),
    agenda: agendaDaAnalise(agenda),
    sobraDoMes: caixa.sobrou,
    caixa: { entrou: caixa.entrou, saiu: caixa.saiu, fatura: caixa.fatura, faturaAberta: caixa.faturaAberta },
    entrouNoMesAnterior: caixaAnterior.entrou,
  })
}
