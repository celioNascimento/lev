import { ResumoHome } from '@/components/ResumoHome'
import { avisosDeContas } from '@/lib/financas/contas-a-pagar'
import { faturaEmAbertoDaCasa } from '@/lib/financas/cartao-fatura'
import { comFechamentos, configEfetiva, proximoVencimento } from '@/lib/financas/fatura'
import { montarPainelInvestimentos } from '@/lib/financas/investimentos'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje } from '@/lib/financas/periodo'
import { resumoProjetosHome } from '@/lib/projetos/resumo-home'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarContasAPagar, listarPagamentosConta } from '@/services/contas-a-pagar-repo'
import { listarCartoes, listarContas, listarFaturasMes, listarFaturasPagas, listarInvestimentos, listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarConfigCartao } from '@/services/personalizacao-repo'
import { listarItensProjeto, listarPrevistos, listarProjetos } from '@/services/projetos-repo'

type Db = Awaited<ReturnType<typeof criarClienteDoEspaco>>

// Um pedaço que falha (ex.: tabela que ainda não existe neste ambiente) some do resumo em vez de derrubar a tela inicial.
async function tentar<T>(ler: () => Promise<T>): Promise<T | null> {
  try {
    return await ler()
  } catch {
    return null
  }
}

async function resumoDasContas(db: Db) {
  const hoje = mesDeHoje()
  const hojeDia = diaDeHoje()
  const [contas, cartoes, configUsuario, digitadas, pagas, investimentos, transacoes] = await Promise.all([
    tentar(() => listarContas(db)),
    tentar(() => listarCartoes(db)),
    tentar(() => listarConfigCartao(db)),
    tentar(() => listarFaturasMes(db)),
    tentar(() => listarFaturasPagas(db)),
    tentar(() => listarInvestimentos(db)),
    tentar(() => listarTransacoes(db, inicioBusca(deslocarMes(hoje, -3)))),
  ])

  const saldoContas = contas && contas.length > 0 ? contas.reduce((s, c) => s + c.saldo, 0) : null
  const totalInvestimentos = investimentos && investimentos.length > 0 ? montarPainelInvestimentos(investimentos).total : null

  let fatura: number | null = null
  if (cartoes && cartoes.length > 0 && transacoes) {
    const config = comFechamentos(
      configEfetiva(configUsuario ?? null, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento }),
      (digitadas ?? []).filter((f) => f.contaId === cartoes[0]?.id),
    )
    fatura = faturaEmAbertoDaCasa({
      transacoes,
      cartoes: cartoes.flatMap((c) => (c.id ? [{ id: c.id, faturaAtual: c.faturaAtual }] : [])),
      mes: proximoVencimento(hojeDia, config).slice(0, 7),
      hoje: hojeDia,
      config,
      digitadas: digitadas ?? [],
      pagas: pagas ?? [],
    })
  }
  return { saldoContas, fatura, investimentos: totalInvestimentos }
}

// Quanto falta pagar das contas cadastradas. Sem nenhuma conta cadastrada, o bloco não aparece.
async function resumoDasContasAPagar(db: Db) {
  const [contas, pagamentos] = await Promise.all([listarContasAPagar(db), listarPagamentosConta(db)])
  const a = avisosDeContas(contas, pagamentos, diaDeHoje())
  return a.temContas ? { falta: a.falta, atrasadas: a.atrasadas } : null
}

async function resumoDosProjetos(db: Db) {
  const [projetos, itens, previstos] = await Promise.all([listarProjetos(db), listarItensProjeto(db), listarPrevistos(db)])
  if (!projetos.some((p) => p.status === 'planejando' || p.status === 'andando')) return null
  const hoje = mesDeHoje()
  // Compras marcadas podem ser de meses atrás (como na tela do projeto): lê dois anos, só quando há projeto ativo.
  const [transacoes, categorias, casa] = await Promise.all([listarTransacoes(db, inicioBusca(deslocarMes(hoje, -24))), carregarCategorias(db), listarConfigCartao(db)])
  return resumoProjetosHome({ projetos, itens, previstos, transacoes, mes: hoje, regras: categorias.regras, caixa: casa ?? undefined })
}

// O topo da tela inicial: o consolidado das contas e o resumo dos projetos ativos. Lê no servidor a cada visita.
export async function HomeResumo() {
  const db = await criarClienteDoEspaco()
  const [contas, projetos, contasAPagar] = await Promise.all([tentar(() => resumoDasContas(db)), tentar(() => resumoDosProjetos(db)), tentar(() => resumoDasContasAPagar(db))])
  return <ResumoHome saldoContas={contas?.saldoContas ?? null} fatura={contas?.fatura ?? null} investimentos={contas?.investimentos ?? null} projetos={projetos} contasAPagar={contasAPagar} />
}
