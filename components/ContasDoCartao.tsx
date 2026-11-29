import { redirect } from 'next/navigation'
import { PainelCartao } from '@/components/PainelCartao'
import { PainelCartaoPrevisto } from '@/components/PainelCartaoPrevisto'
import type { PedidoContas } from '@/components/ContasDoMes'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { pagamentosDeFatura } from '@/lib/financas/caixa'
import { montarPainelCartao } from '@/lib/financas/cartao'
import { configEfetiva, proximoVencimento } from '@/lib/financas/fatura'
import { conferirFatura } from '@/lib/financas/fatura-exata'
import { deslocarMes, diaDeHoje, inicioBusca, mesDeHoje, mesValido } from '@/lib/financas/periodo'
import { limiteFuturo, montarPrevisao } from '@/lib/financas/previsao'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCartoes, listarFaturasMes, listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarConfigCartao } from '@/services/personalizacao-repo'

export async function ContasDoCartao({ searchParams }: { searchParams: PedidoContas }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = mesDeHoje()
  const hojeDia = diaDeHoje()
  const pedido = await searchParams
  const grupoPedido = typeof pedido.grupo === 'string' ? pedido.grupo : null

  const db = await criarClienteServidor()
  const [cartoes, configUsuario] = await Promise.all([listarCartoes(db), listarConfigCartao(db)])
  const config = configEfetiva(configUsuario, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento })
  // A fatura aberta hoje (a que vence no próximo vencimento) é a que a aba abre; os meses são os do VENCIMENTO.
  const aberta = proximoVencimento(hojeDia, config).slice(0, 7)
  const mes = mesValido(pedido.mes) && pedido.mes <= limiteFuturo(hoje) ? pedido.mes : aberta

  if (mes > aberta) {
    const [transacoes, { regras }] = await Promise.all([listarTransacoes(db, inicioBusca(deslocarMes(hoje, -3))), carregarCategorias(db)])
    return <PainelCartaoPrevisto previsao={montarPrevisao(transacoes, mes, hoje, regras)} mes={mes} mesAtual={aberta} />
  }

  const [transacoes, categorias, faturas] = await Promise.all([listarTransacoes(db, inicioBusca(deslocarMes(mes < deslocarMes(aberta, -3) ? mes : deslocarMes(aberta, -3), -3))), carregarCategorias(db), listarFaturasMes(db)])
  const { regras } = categorias

  let painel = montarPainelCartao(transacoes, mes, grupoPedido, regras, config)
  // Categoria que não existe neste mês (link antigo, por exemplo): volta para "Tudo".
  const grupo = grupoPedido && painel.grupos.some((g) => g.grupo === grupoPedido) ? grupoPedido : null
  if (grupo !== grupoPedido) painel = montarPainelCartao(transacoes, mes, null, regras, config)

  // A conferência usa o primeiro (e hoje único) cartão: o Nubank.
  const cartao = cartoes[0]
  const digitada = cartao?.id ? (faturas.find((f) => f.contaId === cartao.id && f.mes === mes) ?? null) : null
  const paga = pagamentosDeFatura(transacoes, config).some((p) => p.mesFatura === mes)
  const fatura = cartao?.id
    ? {
        conferencia: conferirFatura(transacoes, mes, hojeDia, config, digitada, paga),
        contaId: cartao.id,
        digitada: digitada ? { total: digitada.total, fechamento: digitada.fechamento, vencimento: digitada.vencimento } : null,
        sugestaoPluggy: mes === aberta ? cartao.faturaAtual : null,
      }
    : null

  // As últimas quatro faturas até a aberta, para abrir com um toque; o mês aberto pela pessoa entra se for mais antigo.
  const pagos = pagamentosDeFatura(transacoes, config)
  const mesesDaFaixa = [...new Set([-3, -2, -1, 0].map((d) => deslocarMes(aberta, d)).concat(mes))].sort()
  const faixa = cartao?.id
    ? mesesDaFaixa.map((m) => {
        const c = conferirFatura(transacoes, m, hojeDia, config, faturas.find((f) => f.contaId === cartao.id && f.mes === m) ?? null, pagos.some((p) => p.mesFatura === m))
        return { mes: m, valor: c.totalApp ?? c.soma, status: c.status }
      })
    : []

  return <PainelCartao painel={painel} cartoes={cartoes} mes={mes} mesAtual={aberta} grupo={grupo} grupos={categorias.grupos} fatura={fatura} faturas={faixa} />
}
