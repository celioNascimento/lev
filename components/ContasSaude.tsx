import { redirect } from 'next/navigation'
import { PainelSaude } from '@/components/PainelSaude'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { conferirLancamentos } from '@/lib/financas/conferencia'
import { montarPainelCartao } from '@/lib/financas/cartao'
import { montarPainelInvestimentos } from '@/lib/financas/investimentos'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje } from '@/lib/financas/periodo'
import { resumoDoMes } from '@/lib/financas/resumo-mes'
import { avaliarSaude, diasNoMes, gastosPorSub, mediaGastoMensal } from '@/lib/financas/saude'
import { rendaDoMes } from '@/lib/financas/validar'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarCartoes, listarInvestimentos, listarTransacoes } from '@/services/financas-repo'
import { listarOrcamentosSub } from '@/services/orcamentos-repo'
import { carregarCategorias, listarOrcamentos, listarRenda } from '@/services/personalizacao-repo'

export async function ContasSaude() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const mes = mesDeHoje()
  const dia = Number(diaDeHoje().slice(8, 10))
  const db = await criarClienteDoEspaco()
  const [transacoes, cartoes, categorias, rendas, orcamentos, orcamentosSub, investimentos] = await Promise.all([
    listarTransacoes(db, inicioBusca(deslocarMes(mes, -3))),
    listarCartoes(db),
    carregarCategorias(db),
    listarRenda(db),
    listarOrcamentos(db),
    listarOrcamentosSub(db),
    listarInvestimentos(db),
  ])

  const { regras } = categorias
  const resumo = resumoDoMes(transacoes, mes, regras)
  const renda = rendaDoMes(rendas, mes)
  const investido = montarPainelInvestimentos(investimentos).total
  const saude = avaliarSaude({
    renda,
    gastoDoMes: resumo.gastou,
    gastosPorGrupo: resumo.porGrupo,
    diaDoMes: dia,
    diasNoMes: diasNoMes(mes),
    orcamentos,
    orcamentosSub,
    gastosPorSub: gastosPorSub(transacoes, mes, regras),
    investido,
    mediaMensal: mediaGastoMensal(transacoes, mes, regras),
    fatura: cartoes.length > 0 ? cartoes.reduce((s, c) => s + c.faturaAtual, 0) : null,
    parcelasFuturas: montarPainelCartao(transacoes, mes, null, regras).parcelasFuturas,
  })

  return <PainelSaude saude={saude} renda={renda} investido={investido} mesAtual={mes} conferir={conferirLancamentos(transacoes, diaDeHoje()).length} />
}
