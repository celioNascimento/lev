import { montarPainelCartao, type DiaCompras } from './cartao'
import { fechamentoDaFatura, proximoVencimento, vencimentoDaFatura, type ConfigFatura } from './fatura'
import { deslocarMes } from './periodo'
import type { RegraUsuario, TransacaoBruta } from './tipos'

// A fatura que está recebendo as compras de agora: a primeira, a partir da que vence no próximo vencimento, que ainda não fechou.
// Entre o fechamento e o vencimento, a "aberta" do calendário (já fechada) é a de agora menos uma; as compras novas vão para a seguinte.
export function mesEmAndamento(hojeDia: string, config: ConfigFatura): string {
  let mes = proximoVencimento(hojeDia, config).slice(0, 7)
  for (let i = 0; i < 3 && fechamentoDaFatura(mes, config) <= hojeDia; i++) mes = deslocarMes(mes, 1)
  return mes
}

export type CartaoEmAndamento = {
  mes: string // mês do vencimento da fatura em andamento
  fecha: string // AAAA-MM-DD
  vence: string // AAAA-MM-DD
  total: number
  quantidade: number
  porDia: DiaCompras[] // do dia mais recente para o mais antigo
}

// O que já foi comprado no cartão para a fatura em andamento (não entra nos números do caixa do mês atual, que mostram a fatura que vence nele).
export function cartaoEmAndamento(transacoes: TransacaoBruta[], hojeDia: string, config: ConfigFatura, regras: RegraUsuario[] = []): CartaoEmAndamento {
  const mes = mesEmAndamento(hojeDia, config)
  const painel = montarPainelCartao(transacoes, mes, null, regras, config)
  return { mes, fecha: fechamentoDaFatura(mes, config), vence: vencimentoDaFatura(mes, config), total: painel.total, quantidade: painel.quantidade, porDia: painel.porDia }
}
