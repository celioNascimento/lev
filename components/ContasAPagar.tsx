import { redirect } from 'next/navigation'
import type { PedidoContas } from '@/components/ContasDoMes'
import { PainelContasAPagar } from '@/components/PainelContasAPagar'
import { carregarAvisosDaPessoa } from '@/app/contas/configuracoes/avisos/dados'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { faturaDoCartao, valorDaFatura } from '@/lib/financas/cartao-fatura'
import { acharCorrespondencias, candidatasParaVincular, saidasDoExtrato, type Candidata } from '@/lib/financas/contas-a-pagar-extrato'
import { atrasadasAntes, linhaDeFatura, ocorrenciasDoMes, ordenarPorVencimento, resumirContas, type LinhaPagar, type OcorrenciaConta } from '@/lib/financas/contas-a-pagar'
import { comFechamentos, configEfetiva, proximoVencimento, vencimentoDaFatura } from '@/lib/financas/fatura'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje, mesValido } from '@/lib/financas/periodo'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { chavesDoPapel } from '@/services/avisos-preferencias'
import { listarContasAPagar, listarContasManuais, listarPagamentosConta, listarSugestoesRecusadas } from '@/services/contas-a-pagar-repo'
import { listarCartoes, listarConfigCartoes, listarFaturasMes, listarFaturasPagas, listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarConfigCartao } from '@/services/personalizacao-repo'

// Mais que isso à frente não ajuda (a lista é de contas a vencer, não uma previsão).
const MESES_A_FRENTE = 12

// A aba Contas a pagar: o que vence no mês escolhido, o que ficou atrasado de meses anteriores e as faturas dos cartões.
export async function ContasAPagar({ searchParams }: { searchParams: PedidoContas }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hojeMes = mesDeHoje()
  const hoje = diaDeHoje()
  const pedido = await searchParams
  const limite = deslocarMes(hojeMes, MESES_A_FRENTE)
  const mes = mesValido(pedido.mes) && pedido.mes <= limite ? pedido.mes : hojeMes

  const db = await criarClienteDoEspaco()
  const [avisosDaPessoa, contas, pagamentos, manuais, recusadas, categorias, cartoes, casa, porCartao, faturas, pagas] = await Promise.all([
    carregarAvisosDaPessoa(usuario.id),
    listarContasAPagar(db),
    listarPagamentosConta(db),
    listarContasManuais(db),
    listarSugestoesRecusadas(db),
    carregarCategorias(db),
    listarCartoes(db),
    listarConfigCartao(db),
    listarConfigCartoes(db),
    listarFaturasMes(db),
    listarFaturasPagas(db),
  ])

  // Fatura de cada cartão que vence no mês escolhido (só até a que está aberta: depois dela ainda não há fatura).
  const comDatas = cartoes.flatMap((c) => {
    if (!c.id) return []
    const config = comFechamentos(configEfetiva(porCartao[c.id] ?? casa, { fechamentoISO: c.fechamento, vencimentoISO: c.vencimento }), faturas.filter((f) => f.contaId === c.id))
    return [{ cartao: c, id: c.id, config, aberta: proximoVencimento(hoje, config).slice(0, 7) }]
  })
  const comFatura = comDatas.filter((c) => mes <= c.aberta)
  // As compras servem às faturas e ao casamento das contas com o extrato.
  const transacoes = comFatura.length > 0 || contas.length > 0 ? await listarTransacoes(db, inicioBusca(deslocarMes(mes < hojeMes ? mes : hojeMes, -3))) : []
  const faturasDoMes = comFatura.flatMap(({ cartao, id, config }) => {
    const digitada = faturas.find((f) => f.contaId === id && f.mes === mes) ?? null
    const conferencia = faturaDoCartao({ transacoes, cartaoId: id, totalCartoes: cartoes.length, mes, hoje, config, digitada, pagaManual: pagas.some((p) => p.contaId === id && p.mes === mes) })
    const valor = valorDaFatura(conferencia, mes === proximoVencimento(hoje, config).slice(0, 7) ? cartao.faturaAtual : null).valor
    // Fatura sem nada a pagar (cartão parado) não entra na lista.
    if (!(valor > 0)) return []
    return [linhaDeFatura({ cartaoId: id, nome: `Fatura ${cartao.nome}`, competencia: mes, vencimento: vencimentoDaFatura(mes, config), valor, paga: conferencia.status === 'paga' }, hoje)]
  })

  const doMes: LinhaPagar[] = ordenarPorVencimento([...ocorrenciasDoMes(contas, pagamentos, mes, hoje), ...faturasDoMes])
  const atrasadas = atrasadasAntes(contas, pagamentos, mes, hoje)
  const resumo = resumirContas([...atrasadas, ...doMes])

  // O que o extrato trouxe de parecido: "parece paga" (conta aberta) e "parece o mesmo pagamento" (paga em dinheiro).
  const ocorrencias = [...atrasadas, ...doMes.filter((l): l is OcorrenciaConta => l.tipo === 'conta')]
  const saidas = saidasDoExtrato(transacoes, categorias.regras)
  const vinculadas = new Set(pagamentos.flatMap((p) => (p.transacaoId ? [p.transacaoId] : [])))
  const correspondencias = acharCorrespondencias({ ocorrencias, saidas, vinculadas, recusadas })

  // Para "Vincular a um lançamento": só contas ainda abertas ou já pagas pelo banco sem ligação com o extrato.
  const candidatas: Record<string, Candidata[]> = {}
  for (const o of ocorrencias) {
    if (o.pagamento && (o.pagamento.forma !== 'banco' || o.pagamento.transacaoId)) continue
    candidatas[`${o.contaId}|${o.competencia}`] = candidatasParaVincular(o, saidas, vinculadas)
  }

  return <PainelContasAPagar mes={{ atual: mes, hoje: hojeMes, limite }} doMes={doMes} atrasadas={atrasadas} resumo={resumo} grupos={categorias.grupos} manuais={manuais} hoje={hoje} correspondencias={correspondencias} candidatas={candidatas} avisos={{ preferencias: avisosDaPessoa.preferencias, chaves: chavesDoPapel(avisosDaPessoa.papel) }} />
}
