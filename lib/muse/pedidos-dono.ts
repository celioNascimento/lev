// Como o dono da chave vê os pedidos do Muse (docs/passagem-muse-agenda.md, PR 4). Só regras puras: textos e formato, sem banco e sem React.
// O pedido mostra o texto INTEIRO que o Muse mandou, porque é isso que o dono vai confirmar.

import type { DecisaoDoPedido } from './agenda-pedidos'
import { AVISO_GASTO_PARECIDO } from './gasto-pedidos'
import { nomeDoVencimento } from '@/lib/veiculos/vencimentos'
import { SELO_DO_CLAUDE } from '@/lib/mcp/origem'

export type PedidoDoDono = {
  id: string
  userId: string
  casaId: string
  acao: 'criar' | 'excluir' | 'conta' | 'gasto' | 'plano' | 'km' | 'abastecimento' | 'servico' | 'vencimento' | 'valor_conta'
  // Em pedido de conta: titulo = nome da conta e dia = vencimento. Em pedido de gasto: titulo = descrição e dia = data do gasto.
  titulo: string | null
  dia: string | null
  horaInicio: string | null
  horaFim: string | null
  local: string | null
  compromissoId: string | null
  // Só nos pedidos de conta e de gasto (grupo e sub podem faltar no gasto). Nos de veículo é o valor opcional em R$.
  valor: number | null
  grupo: string | null
  sub: string | null
  // Só no pedido de gasto.
  nota: string | null
  // Só nos pedidos de veículo (docs/passagem-muse-veiculos-escrita.md). `dia` é a data do registro (ou a NOVA data do vencimento).
  // `veiculoId` e `casaId` NUNCA vão para a tela nem para o Muse; só o apelido. `unidade` é kWh no elétrico e L nos demais.
  veiculoId?: string | null
  apelido?: string | null
  unidade?: 'L' | 'kWh'
  km?: number | null
  quantidade?: number | null
  tanqueCheio?: boolean | null
  itens?: readonly string[] | null
  tipoVencimento?: string | null
  // Só no pedido de novo valor de conta (docs/passagem-contas-valor-do-mes.md). `titulo` = nome da conta, `valor` = novo valor.
  // `contaId` NUNCA vai para a tela.
  contaId?: string | null
  competencia?: string | null
  alcance?: string | null
  valorAnterior?: number | null
  criadoEm: string
  expiraEm: string
  decisao: DecisaoDoPedido | null
  // Quem pediu (docs/passagem-mcp.md, PR 4). Sem valor = Muse.
  origem?: 'muse' | 'claude'
}

// O compromisso que um pedido de excluir aponta (nulo = já não existe ou é de outra casa).
export type CompromissoVisto = { titulo: string; dia: string; horaInicio: string | null; horaFim: string | null; local: string | null; origem: 'muse' | 'claude' | null }

export type PedidoNaTela = {
  id: string
  acao: 'criar' | 'excluir' | 'conta' | 'gasto' | 'plano' | 'km' | 'abastecimento' | 'servico' | 'vencimento' | 'valor_conta'
  // "Criar compromisso" / "Excluir compromisso" / "Criar conta a pagar" / "Lançar gasto".
  rotulo: string
  // O texto inteiro do compromisso (ou do que será excluído), uma informação por linha.
  titulo: string
  quando: string
  local: string | null
  // Nos pedidos de conta e de gasto: "R$ 80,00 · Lazer › Cinema" (o gasto sem categoria mostra "Outros").
  detalhe?: string | null
  // "Vence em 5 h": até quando dá para confirmar.
  validade: string
  // O que o dono precisa saber antes de tocar em Confirmar. Vazio quando não há aviso.
  aviso: string | null
  // Destaque quando o pedido pede atenção extra antes de confirmar (hoje: gasto que parece já lançado). Nulo quando não há.
  alerta?: string | null
  // Só no plano: o dono escolhe, ao confirmar, quem vê (só ele ou os dois adultos).
  escolheQuemVe?: boolean
  // Falso quando só dá para recusar (o compromisso do pedido de excluir já não existe).
  podeConfirmar: boolean
  // "via Claude" no pedido feito pelo Claude conectado (docs/passagem-mcp.md, PR 4). Ausente nos do Muse.
  selo?: string
}

export const AVISO_CRIAR = 'Todos da família, inclusive os filhos, vão ver este compromisso na agenda.'
export const AVISO_EXCLUIR = 'O compromisso será apagado para toda a família.'
export const AVISO_CONTA = 'Entra nas contas a pagar da família como conta avulsa, sem ligação com nenhum compromisso. Não paga nada.'
export const AVISO_GASTO = 'Entra como gasto manual da família, em dinheiro ou débito. Não mexe na fatura do cartão.'
export const AVISO_PLANO = 'Entra na agenda como compromisso só de adultos, com o custo previsto. Você escolhe quem vê. Filhos nunca veem, e o valor não soma nos totais do mês.'
// Pedidos de veículo (docs/passagem-muse-veiculos-escrita.md): o dono confirma ou recusa; confirmar grava pelos mesmos serviços do app.
export const AVISO_VEICULO_SUMIU = 'Este veículo já não existe. Só dá para recusar o pedido.'
export const AVISO_KM = 'Entra no histórico de km do veículo, com o dia do pedido. O km só pode crescer.'
export const AVISO_ABASTECIMENTO = 'Entra nos abastecimentos do veículo. Com valor, também lança o gasto em dinheiro (Combustível); sem valor, fica em "Para completar".'
export const AVISO_SERVICO = 'Entra nos serviços feitos do veículo e atualiza os itens da manutenção. Com valor, também lança o gasto em dinheiro (Manutenção).'
export const AVISO_VENCIMENTO = 'Renova o vencimento para a nova data e guarda a data antiga no histórico. Com valor, também lança o gasto em dinheiro.'
export const AVISO_VALOR_DO_MES = 'Muda só o valor esperado deste mês. Os outros meses continuam com o estimado. Não paga nada.'
export const AVISO_VALOR_DA_CONTA = 'Muda o valor estimado da conta, que vale para todos os meses sem valor próprio. Meses já pagos não mudam. Não paga nada.'
export const AVISO_SUMIU = 'Este compromisso já não existe ou não foi criado pelo Muse. Só dá para recusar o pedido.'
export const AVISO_SUMIU_CLAUDE = 'Este compromisso já não existe ou não foi criado pelo Claude. Só dá para recusar o pedido.'

const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

// "Sex 18/12" a partir de AAAA-MM-DD. Data ilegível volta como veio (nunca esconde o que o Muse mandou).
export function rotuloDoDia(dia: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dia)
  if (!m) return dia
  const t = new Date(`${dia}T12:00:00Z`)
  if (Number.isNaN(t.getTime()) || t.toISOString().slice(0, 10) !== dia) return dia
  return `${SEMANA[t.getUTCDay()]} ${m[3]}/${m[2]}`
}

export function rotuloDaHora(inicio: string | null, fim: string | null): string {
  if (!inicio) return 'sem hora'
  return fim ? `${inicio} às ${fim}` : inicio
}

// Quanto falta para o pedido vencer: "Vence em 5 h", "Vence em 40 min" ou "Venceu". Data ilegível conta como vencido.
export function validadeDoPedido(expiraEm: string, agora: Date): string {
  const t = new Date(expiraEm).getTime()
  if (Number.isNaN(t) || t <= agora.getTime()) return 'Venceu'
  const min = Math.ceil((t - agora.getTime()) / 60_000)
  if (min < 60) return `Vence em ${min} min`
  return `Vence em ${Math.ceil(min / 60)} h`
}

const REAIS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
// Valor ilegível volta como "valor inválido" (nunca esconde o que o Muse mandou nem inventa um número).
export const rotuloDoValor = (v: number | null): string => (v === null || !Number.isFinite(v) ? 'valor inválido' : REAIS.format(v).replace(/\u00a0/g, ' '))

const milhar = (n: number): string => n.toLocaleString('pt-BR')

const MESES_DO_ANO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
// "janeiro de 2027" a partir de AAAA-MM. Mês ilegível volta como veio.
export function rotuloDoMesDoPedido(mes: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})$/.exec(mes ?? '')
  const n = m ? Number(m[2]) : 0
  return m && n >= 1 && n <= 12 ? `${MESES_DO_ANO[n - 1]} de ${m[1]}` : (mes ?? '')
}

// Pedidos de veículo: o dono vê o apelido, o dia e o texto inteiro que o Muse mandou. `parecidos` só vale quando o pedido tem valor (vira gasto).
function descreverPedidoDeVeiculo(p: PedidoDoDono, validade: string, parecidos: number): PedidoNaTela {
  const apelido = p.apelido ?? 'Veículo que não existe mais'
  const valor = p.valor === null ? null : rotuloDoValor(p.valor)
  const sumiu = p.apelido === null || p.apelido === undefined
  const alerta = !sumiu && p.valor !== null && parecidos > 0 ? AVISO_GASTO_PARECIDO : null
  const base = { id: p.id, local: null, validade, podeConfirmar: !sumiu, alerta } as const
  const com = (aviso: string) => (sumiu ? AVISO_VEICULO_SUMIU : aviso)
  if (p.acao === 'km') {
    return { ...base, acao: 'km', rotulo: 'Registrar km', titulo: apelido, quando: rotuloDoDia(p.dia ?? ''), detalhe: p.km === null || p.km === undefined ? 'km inválido' : `${milhar(p.km)} km`, aviso: com(AVISO_KM) }
  }
  if (p.acao === 'abastecimento') {
    const qtd = p.quantidade === null || p.quantidade === undefined ? 'quantidade inválida' : `${milhar(p.quantidade)} ${p.unidade ?? 'L'}`
    const km = p.km === null || p.km === undefined ? 'km inválido' : `${milhar(p.km)} km`
    const tanque = p.tanqueCheio ? 'tanque cheio' : 'tanque parcial'
    return { ...base, acao: 'abastecimento', rotulo: 'Registrar abastecimento', titulo: apelido, quando: rotuloDoDia(p.dia ?? ''), detalhe: [qtd, km, tanque, valor].filter(Boolean).join(' · '), aviso: com(AVISO_ABASTECIMENTO) }
  }
  if (p.acao === 'servico') {
    const km = p.km === null || p.km === undefined ? 'km inválido' : `${milhar(p.km)} km`
    return { ...base, acao: 'servico', rotulo: 'Registrar serviço feito', titulo: apelido, quando: rotuloDoDia(p.dia ?? ''), detalhe: [(p.itens ?? []).join(', '), km, valor].filter(Boolean).join(' · '), aviso: com(AVISO_SERVICO) }
  }
  const nome = nomeDoVencimento({ tipo: p.tipoVencimento === 'ipva' || p.tipoVencimento === 'licenciamento' || p.tipoVencimento === 'seguro' ? p.tipoVencimento : 'outro', nome: p.titulo })
  return { ...base, acao: 'vencimento', rotulo: 'Renovar vencimento', titulo: `${nome} · ${apelido}`, quando: `Nova data ${rotuloDoDia(p.dia ?? '')}`, detalhe: valor, aviso: com(AVISO_VENCIMENTO) }
}

// `parecidos`: quantos gastos já lançados parecem ser o mesmo do pedido de gasto (só avisa; nunca bloqueia).
// O pedido do Claude sai com o selo "via Claude"; o texto é o mesmo.
export function descreverPedido(p: PedidoDoDono, compromisso: CompromissoVisto | null, agora: Date, parecidos = 0): PedidoNaTela {
  const r = descreverConteudo(p, compromisso, agora, parecidos)
  return p.origem === 'claude' ? { ...r, selo: SELO_DO_CLAUDE } : r
}

function descreverConteudo(p: PedidoDoDono, compromisso: CompromissoVisto | null, agora: Date, parecidos: number): PedidoNaTela {
  const validade = validadeDoPedido(p.expiraEm, agora)
  if (p.acao === 'km' || p.acao === 'abastecimento' || p.acao === 'servico' || p.acao === 'vencimento') return descreverPedidoDeVeiculo(p, validade, parecidos)
  if (p.acao === 'valor_conta') {
    const doMes = p.alcance === 'mes'
    return {
      id: p.id,
      acao: 'valor_conta',
      rotulo: doMes ? 'Mudar o valor do mês' : 'Mudar o valor estimado',
      titulo: p.titulo ?? '',
      quando: doMes ? `Só ${rotuloDoMesDoPedido(p.competencia)}` : 'Todos os meses sem valor próprio',
      local: null,
      detalhe: `De ${rotuloDoValor(p.valorAnterior ?? null)} para ${rotuloDoValor(p.valor)}`,
      validade,
      aviso: doMes ? AVISO_VALOR_DO_MES : AVISO_VALOR_DA_CONTA,
      podeConfirmar: true,
    }
  }
  if (p.acao === 'conta') {
    return {
      id: p.id,
      acao: 'conta',
      rotulo: 'Criar conta a pagar',
      titulo: p.titulo ?? '',
      quando: `Vence ${rotuloDoDia(p.dia ?? '')}`,
      local: null,
      detalhe: `${rotuloDoValor(p.valor)} · ${p.sub ? `${p.grupo ?? ''} › ${p.sub}` : (p.grupo ?? '')}`,
      validade,
      aviso: AVISO_CONTA,
      podeConfirmar: true,
    }
  }
  if (p.acao === 'gasto') {
    const categoria = p.grupo ? (p.sub ? `${p.grupo} › ${p.sub}` : p.grupo) : 'Outros'
    return {
      id: p.id,
      acao: 'gasto',
      rotulo: 'Lançar gasto',
      titulo: p.titulo ?? '',
      quando: rotuloDoDia(p.dia ?? ''),
      local: null,
      detalhe: `${rotuloDoValor(p.valor)} · ${categoria}${p.nota ? ` · ${p.nota}` : ''}`,
      validade,
      aviso: AVISO_GASTO,
      alerta: parecidos > 0 ? AVISO_GASTO_PARECIDO : null,
      podeConfirmar: true,
    }
  }
  if (p.acao === 'plano') {
    return {
      id: p.id,
      acao: 'plano',
      rotulo: 'Propor plano do casal',
      titulo: p.titulo ?? '',
      quando: `${rotuloDoDia(p.dia ?? '')} · ${rotuloDaHora(p.horaInicio, p.horaFim)}`,
      local: p.local,
      detalhe: `${rotuloDoValor(p.valor)} · ${p.grupo ?? ''}`,
      validade,
      aviso: AVISO_PLANO,
      escolheQuemVe: true,
      podeConfirmar: true,
    }
  }
  if (p.acao === 'criar') {
    return {
      id: p.id,
      acao: 'criar',
      rotulo: 'Criar compromisso',
      titulo: p.titulo ?? '',
      quando: `${rotuloDoDia(p.dia ?? '')} · ${rotuloDaHora(p.horaInicio, p.horaFim)}`,
      local: p.local,
      validade,
      aviso: AVISO_CRIAR,
      podeConfirmar: true,
    }
  }
  const origem = p.origem ?? 'muse'
  if (!compromisso || compromisso.origem !== origem) {
    return { id: p.id, acao: 'excluir', rotulo: 'Excluir compromisso', titulo: compromisso?.titulo ?? 'Compromisso que não existe mais', quando: '', local: null, validade, aviso: origem === 'claude' ? AVISO_SUMIU_CLAUDE : AVISO_SUMIU, podeConfirmar: false }
  }
  return {
    id: p.id,
    acao: 'excluir',
    rotulo: 'Excluir compromisso',
    titulo: compromisso.titulo,
    quando: `${rotuloDoDia(compromisso.dia)} · ${rotuloDaHora(compromisso.horaInicio, compromisso.horaFim)}`,
    local: compromisso.local,
    validade,
    aviso: AVISO_EXCLUIR,
    podeConfirmar: true,
  }
}
