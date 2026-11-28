import { redirect } from 'next/navigation'
import { PainelSaude } from '@/components/PainelSaude'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { montarPainelCartao } from '@/lib/financas/cartao'
import { gruposDisponiveis } from '@/lib/financas/categorias'
import { montarPainelInvestimentos } from '@/lib/financas/investimentos'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje } from '@/lib/financas/periodo'
import { resumoDoMes } from '@/lib/financas/resumo-mes'
import { avaliarSaude, diasNoMes, mediaGastoMensal } from '@/lib/financas/saude'
import { rendaDoMes } from '@/lib/financas/validar'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes, listarInvestimentos, listarTransacoes } from '@/services/financas-repo'
import { configEfetiva } from '@/lib/financas/fatura'
import { listarConfigCartao, listarOrcamentos, listarRegras, listarRenda } from '@/services/personalizacao-repo'

export async function ContasSaude() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const mes = mesDeHoje()
  const dia = Number(diaDeHoje().slice(8, 10))
  const db = await criarClienteServidor()
  const [transacoes, cartoes, regras, rendas, orcamentos, investimentos, configUsuario] = await Promise.all([
    listarTransacoes(db, inicioBusca(deslocarMes(mes, -3))),
    listarCartoes(db),
    listarRegras(db),
    listarRenda(db),
    listarOrcamentos(db),
    listarInvestimentos(db),
    listarConfigCartao(db),
  ])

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
    investido,
    mediaMensal: mediaGastoMensal(transacoes, mes, regras),
    fatura: cartoes.length > 0 ? cartoes.reduce((s, c) => s + c.faturaAtual, 0) : null,
    parcelasFuturas: montarPainelCartao(transacoes, mes, null, regras).parcelasFuturas,
  })

  return <PainelSaude saude={saude} renda={renda} investido={investido} grupos={[...gruposDisponiveis(regras), 'Outros']} mesAtual={mes} configFatura={configEfetiva(configUsuario, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento })} />
}
