import {
  acharPedidoIgual,
  expiracaoDoPedido,
  podeCriarPedido,
  podeExcluirPelaOrigem,
  validarPedidoDeCriar,
  validarPedidoDeExcluir,
  type PedidoComConteudo,
  type PedidoDeCriar,
} from '@/lib/muse/agenda-pedidos'
import { validarPedidoDeConta, type CategoriasConhecidas, type PedidoDeConta } from '@/lib/muse/conta-pedidos'
import { resolverPedidoDeValor, validarFormaDoPedidoDeValor, type PedidoDeValorDaConta } from '@/lib/muse/conta-valor-pedidos'
import type { ContaAPagar } from '@/lib/financas/contas-a-pagar'
import { validarPedidoDeGasto, type PedidoDeGasto } from '@/lib/muse/gasto-pedidos'
import { validarPedidoDePlano, type PedidoDePlano } from '@/lib/muse/plano-pedidos'
import {
  acharVeiculoPorApelido,
  resolverItensDoServico,
  resolverVencimentoDoPedido,
  validarFormaDoPedidoDeAbastecimento,
  validarFormaDoPedidoDeKm,
  validarFormaDoPedidoDeServico,
  validarFormaDoPedidoDeVencimento,
  type ItemDoPlano,
  type PedidoDeAbastecimento,
  type PedidoDeKm,
  type PedidoDeServico,
  type PedidoDeVencimento,
  type VencimentoDoVeiculo,
} from '@/lib/muse/veiculo-pedidos'
import { conferirKm, type RegistroKm } from '@/lib/veiculos/km'
import { criadosParaOMuse, pedidoParaOMuse, type PedidoDeAgenda } from '@/lib/muse/respostas'
import { ehUuid } from '@/lib/widget/aparelhos'

// Pedidos do Muse para criar e excluir compromissos (docs/passagem-muse-agenda.md, PR 3).
// A chave do Muse NUNCA grava no Quadro: aqui só nasce um pedido pendente (24 h). Quem cria ou apaga é o dono da chave, no app (PR 4).
// A pessoa, a casa e a chave vêm sempre da chave autenticada, nunca do corpo do pedido.

// `chaveId` é o id de QUEM PEDE: a chave do Muse ou, no conector do Claude (docs/passagem-mcp.md, PR 4), a conexão. O repositório
// sabe qual das duas colunas usar (services/muse-pedidos-repo.ts).
export type ContextoDoPedido = { chaveId: string; userId: string; casaId: string }

export type NovoPedido = ContextoDoPedido & {
  acao: 'criar' | 'excluir' | 'conta' | 'gasto' | 'plano' | 'km' | 'abastecimento' | 'servico' | 'vencimento' | 'valor_conta'
  dados: PedidoDeCriar | null
  compromissoId: string | null
  // Só no pedido de conta (nome vai em `titulo` e o vencimento em `dia`, no banco).
  conta: PedidoDeConta | null
  // Só no pedido de gasto (descrição em `titulo`, data em `dia`, no banco).
  gasto: PedidoDeGasto | null
  // Só no pedido de plano (compromisso com valor previsto).
  plano: PedidoDePlano | null
  // Só nos pedidos de veículo: o veículo (já conferido, da casa da chave) e o pedido com o apelido OFICIAL dele.
  veiculo: PedidoDeVeiculoParaGravar | null
  // Só no pedido de novo valor de uma conta que já existe (só o Claude).
  valorDaConta?: PedidoDeValorDaConta | null
  expiraEm: string
}

export type PedidoDeVeiculoParaGravar =
  | { acao: 'km'; veiculoId: string; dados: PedidoDeKm }
  | { acao: 'abastecimento'; veiculoId: string; dados: PedidoDeAbastecimento }
  | { acao: 'servico'; veiculoId: string; dados: PedidoDeServico }
  | { acao: 'vencimento'; veiculoId: string; dados: PedidoDeVencimento }

// O veículo como o Muse pode pedir: só os ativos da casa Família. `combustivel` só decide a unidade (kWh no elétrico).
export type VeiculoDoPedido = { id: string; apelido: string; combustivel: string | null; arquivado: boolean }
export type CompromissoDoMuse = { id: string; titulo: string; dia: string; horaInicio: string | null }
// Chamado só quando nasce um pedido NOVO (nunca para o pedido igual que já estava pendente). Roda sem esperar e nunca atrapalha a resposta.
export type AoCriarPedido = (pedido: PedidoDeAgenda) => void

export interface PedidosRepo {
  // De onde vem o pedido. Sem valor = Muse. Decide qual compromisso pode ser excluído: só os que entraram por pedido da mesma origem.
  readonly origem?: 'muse' | 'claude'
  // Pedidos da chave ainda sem decisão e que não venceram.
  pendentesDaChave(chaveId: string, agora: Date): Promise<PedidoDeAgenda[]>
  // Quantos pedidos a chave criou desde o instante dado (de qualquer situação).
  contarDesde(chaveId: string, desde: Date): Promise<number>
  criar(dados: NovoPedido): Promise<PedidoDeAgenda>
  // Só devolve o pedido se for desta chave.
  porId(chaveId: string, id: string): Promise<PedidoDeAgenda | null>
  // Compromissos futuros da casa criados pela origem do repositório (Muse ou Claude).
  compromissosDoMuse(casaId: string, hoje: string): Promise<CompromissoDoMuse[]>
  // O compromisso da casa (nulo se não existe ou é de outra casa), com a origem.
  // `titulo` só serve para o aviso "o Muse propõe excluir".
  compromissoDaCasa(casaId: string, id: string): Promise<{ origem: string | null; titulo?: string | null } | null>
  // As categorias que o Levia conhece para a casa (grupos e as regras de onde vêm as subcategorias). Só para conferir o pedido de conta.
  categoriasDaCasa(casaId: string): Promise<CategoriasConhecidas>
  // Veículos da casa (lidos com a chave de serviço, presos à casa da chave). Só para identificar o veículo do pedido pelo apelido.
  veiculosDaCasa(casaId: string): Promise<VeiculoDoPedido[]>
  // Registros de km do veículo (leituras, abastecimentos e serviços), para a regra "o km só cresce".
  registrosDeKm(casaId: string, veiculoId: string): Promise<RegistroKm[]>
  // Itens do plano de manutenção do veículo.
  planosDoVeiculo(casaId: string, veiculoId: string): Promise<ItemDoPlano[]>
  // Vencimentos do veículo, com `contaAberta` (tem conta a pagar ligada e ela ainda não foi paga).
  vencimentosDoVeiculo(casaId: string, veiculoId: string): Promise<VencimentoDoVeiculo[]>
  // A conta a pagar da casa (lida com a chave de serviço, presa à casa), já com os valores de cada mês, e se o mês dado já foi pago.
  // Nulo se não existe ou é de outra casa. Só para o pedido de novo valor de conta.
  contaDaCasa(casaId: string, contaId: string, competencia: string): Promise<{ conta: ContaAPagar; paga: boolean } | null>
}

export type ResultadoDoPedido =
  | { ok: true; criado: boolean; pedido: Record<string, unknown> }
  | { ok: false; status: 400 | 404 | 429; erro: 'pedido-invalido' | 'nao-encontrado' | 'limite-de-pedidos'; detalhe?: string }

const UMA_HORA_MS = 60 * 60 * 1000

const conteudo = (p: PedidoDeAgenda): PedidoComConteudo | null => {
  if (p.acao === 'excluir') return p.compromissoId ? { acao: 'excluir', compromissoId: p.compromissoId } : null
  if (p.acao === 'valor_conta') {
    const alcance = p.alcance === 'mes' || p.alcance === 'conta' ? p.alcance : null
    return p.contaId && alcance && p.valor !== null && p.valorAnterior != null ? { acao: 'valor_conta', dados: { contaId: p.contaId, competencia: p.competencia ?? null, alcance, valor: p.valor, valorAnterior: p.valorAnterior, nome: p.titulo ?? '' } } : null
  }
  if (p.acao === 'conta') return p.titulo && p.dia && p.valor !== null && p.grupo ? { acao: 'conta', dados: { nome: p.titulo, valor: p.valor, vencimento: p.dia, grupo: p.grupo, sub: p.sub } } : null
  if (p.acao === 'plano') return p.titulo && p.dia && p.valor !== null && p.grupo ? { acao: 'plano', dados: { titulo: p.titulo, dia: p.dia, horaInicio: p.horaInicio, horaFim: p.horaFim, local: p.local, valor: p.valor, grupo: p.grupo } } : null
  if (p.acao === 'gasto') return p.titulo && p.dia && p.valor !== null ? { acao: 'gasto', dados: { descricao: p.titulo, valor: p.valor, data: p.dia, grupo: p.grupo, sub: p.sub, nota: p.nota ?? '' } } : null
  if (p.acao === 'km') return p.apelido && p.dia && p.km != null ? { acao: 'km', dados: { apelido: p.apelido, km: p.km, data: p.dia } } : null
  if (p.acao === 'abastecimento') {
    return p.apelido && p.dia && p.km != null && p.quantidade != null && p.tanqueCheio != null ? { acao: 'abastecimento', dados: { apelido: p.apelido, data: p.dia, quantidade: p.quantidade, km: p.km, tanqueCheio: p.tanqueCheio, valor: p.valor } } : null
  }
  if (p.acao === 'servico') return p.apelido && p.dia && p.km != null && p.itens ? { acao: 'servico', dados: { apelido: p.apelido, data: p.dia, km: p.km, itens: [...p.itens], valor: p.valor } } : null
  if (p.acao === 'vencimento') {
    const tipo = p.tipoVencimento === 'ipva' || p.tipoVencimento === 'licenciamento' || p.tipoVencimento === 'seguro' || p.tipoVencimento === 'outro' ? p.tipoVencimento : null
    return p.apelido && p.dia && tipo ? { acao: 'vencimento', dados: { apelido: p.apelido, tipo, nome: tipo === 'outro' ? p.titulo : null, novaData: p.dia, valor: p.valor } } : null
  }
  return p.titulo && p.dia ? { acao: 'criar', dados: { titulo: p.titulo, dia: p.dia, horaInicio: p.horaInicio, horaFim: p.horaFim, local: p.local } } : null
}

// Pedido igual já pendente: devolve o que existe. Senão confere os limites e cria.
const ehDeVeiculo = (p: PedidoComConteudo): p is Extract<PedidoComConteudo, { acao: 'km' | 'abastecimento' | 'servico' | 'vencimento' }> => p.acao === 'km' || p.acao === 'abastecimento' || p.acao === 'servico' || p.acao === 'vencimento'

// Pedido de veículo sem o veículo conferido é erro de programação: nunca grava um pedido solto.
function veiculoDoPedido(_p: PedidoComConteudo, veiculoId: string | undefined): string {
  if (!veiculoId) throw new Error('Pedido de veículo sem veículo conferido.')
  return veiculoId
}

async function registrar(repo: PedidosRepo, ctx: ContextoDoPedido, novo: PedidoComConteudo, agora: Date, aoCriar?: AoCriarPedido, veiculoId?: string): Promise<ResultadoDoPedido> {
  const pendentes = await repo.pendentesDaChave(ctx.chaveId, agora)
  const existentes = pendentes.flatMap((p) => {
    const c = conteudo(p)
    return c ? [{ ...c, pedido: p }] : []
  })
  const igual = acharPedidoIgual(existentes, novo)
  if (igual) return { ok: true, criado: false, pedido: pedidoParaOMuse(igual.pedido, agora) }

  const limite = podeCriarPedido({ pendentes: pendentes.length, naUltimaHora: await repo.contarDesde(ctx.chaveId, new Date(agora.getTime() - UMA_HORA_MS)) })
  if (!limite.ok) return { ok: false, status: 429, erro: 'limite-de-pedidos', detalhe: limite.erro }

  const criado = await repo.criar({
    ...ctx,
    acao: novo.acao,
    dados: novo.acao === 'criar' ? novo.dados : null,
    compromissoId: novo.acao === 'excluir' ? novo.compromissoId : null,
    conta: novo.acao === 'conta' ? novo.dados : null,
    gasto: novo.acao === 'gasto' ? novo.dados : null,
    plano: novo.acao === 'plano' ? novo.dados : null,
    valorDaConta: novo.acao === 'valor_conta' ? novo.dados : null,
    veiculo: ehDeVeiculo(novo) ? ({ acao: novo.acao, veiculoId: veiculoDoPedido(novo, veiculoId), dados: novo.dados } as PedidoDeVeiculoParaGravar) : null,
    expiraEm: expiracaoDoPedido(agora).toISOString(),
  })
  try {
    aoCriar?.(criado)
  } catch {
    // O aviso nunca atrapalha: o pedido já está gravado.
  }
  return { ok: true, criado: true, pedido: pedidoParaOMuse(criado, agora) }
}

export async function proporCriarCompromisso(repo: PedidosRepo, ctx: ContextoDoPedido, corpo: unknown, hoje: string, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const v = validarPedidoDeCriar(corpo, hoje)
  if (!v.ok) return { ok: false, status: 400, erro: 'pedido-invalido', detalhe: v.erro }
  return registrar(repo, ctx, { acao: 'criar', dados: v.valor }, agora, aoCriar)
}

// O Muse propõe uma conta a pagar avulsa. O grupo e a sub têm de existir no Levia (nome oficial é gravado); nada vira conta antes de o dono confirmar.
export async function proporContaAPagar(repo: PedidosRepo, ctx: ContextoDoPedido, corpo: unknown, hoje: string, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const v = validarPedidoDeConta(corpo, hoje, await repo.categoriasDaCasa(ctx.casaId))
  if (!v.ok) return { ok: false, status: 400, erro: 'pedido-invalido', detalhe: v.erro }
  return registrar(repo, ctx, { acao: 'conta', dados: v.valor }, agora, aoCriar)
}

// O Claude propõe mudar o valor de uma conta que já existe: só aquele mês ("mes") ou o valor estimado da conta ("conta").
// A conta é lida presa à casa de quem pede; conta de outra casa, que não existe ou id errado respondem igual ("não encontrado").
export async function proporValorDaConta(repo: PedidosRepo, ctx: ContextoDoPedido, corpo: unknown, hoje: string, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const f = validarFormaDoPedidoDeValor(corpo)
  if (!f.ok) return recusa(f.erro)
  const achada = await repo.contaDaCasa(ctx.casaId, f.valor.contaId, f.valor.competencia)
  if (!achada) return { ok: false, status: 404, erro: 'nao-encontrado' }
  const v = resolverPedidoDeValor(f.valor, achada.conta, { paga: achada.paga, hoje })
  if (!v.ok) return recusa(v.erro)
  return registrar(repo, ctx, { acao: 'valor_conta', dados: v.valor }, agora, aoCriar)
}

// O Muse propõe lançar um gasto manual. A categoria (se vier) tem de existir no Levia; nada vira gasto antes de o dono confirmar.
export async function proporGasto(repo: PedidosRepo, ctx: ContextoDoPedido, corpo: unknown, hoje: string, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const v = validarPedidoDeGasto(corpo, hoje, await repo.categoriasDaCasa(ctx.casaId))
  if (!v.ok) return { ok: false, status: 400, erro: 'pedido-invalido', detalhe: v.erro }
  return registrar(repo, ctx, { acao: 'gasto', dados: v.valor }, agora, aoCriar)
}

// O Muse propõe um plano do casal: compromisso com valor e categoria. A categoria tem de existir no Levia; nada vira compromisso nem custo antes de o dono confirmar.
export async function proporPlano(repo: PedidosRepo, ctx: ContextoDoPedido, corpo: unknown, hoje: string, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const v = validarPedidoDePlano(corpo, hoje, await repo.categoriasDaCasa(ctx.casaId))
  if (!v.ok) return { ok: false, status: 400, erro: 'pedido-invalido', detalhe: v.erro }
  return registrar(repo, ctx, { acao: 'plano', dados: v.valor }, agora, aoCriar)
}

// ---------- Pedidos de veículo (docs/passagem-muse-veiculos-escrita.md) ----------
// O Muse só conhece o apelido. Ele tem de casar com UM veículo ativo da casa da chave (a casa vem da chave, nunca do corpo). O pedido é gravado com o apelido
// OFICIAL do veículo, para o "pedido igual" funcionar mesmo que o Muse escreva o apelido de outro jeito. Nada é gravado no veículo antes de o dono confirmar.

const recusa = (detalhe: string): ResultadoDoPedido => ({ ok: false, status: 400, erro: 'pedido-invalido', detalhe })

type VeiculoAchado = { ok: true; veiculo: VeiculoDoPedido } | { ok: false; resposta: ResultadoDoPedido }

async function achar(repo: PedidosRepo, ctx: ContextoDoPedido, apelido: unknown): Promise<VeiculoAchado> {
  if (typeof apelido !== 'string') return { ok: false, resposta: recusa('Informe o apelido do veículo, como em /api/muse/veiculos.') }
  const r = acharVeiculoPorApelido(apelido, await repo.veiculosDaCasa(ctx.casaId))
  return r.ok ? { ok: true, veiculo: r.valor } : { ok: false, resposta: recusa(r.erro) }
}

const apelidoDoCorpo = (corpo: unknown): unknown => (typeof corpo === 'object' && corpo !== null && !Array.isArray(corpo) ? (corpo as Record<string, unknown>).apelido : undefined)

export async function proporKm(repo: PedidosRepo, ctx: ContextoDoPedido, corpo: unknown, hoje: string, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const v = validarFormaDoPedidoDeKm(corpo, hoje)
  if (!v.ok) return recusa(v.erro)
  const achado = await achar(repo, ctx, apelidoDoCorpo(corpo))
  if (!achado.ok) return achado.resposta
  const erroKm = conferirKm(await repo.registrosDeKm(ctx.casaId, achado.veiculo.id), { data: v.valor.data, km: v.valor.km })
  if (erroKm) return recusa(erroKm)
  return registrar(repo, ctx, { acao: 'km', dados: { ...v.valor, apelido: achado.veiculo.apelido } }, agora, aoCriar, achado.veiculo.id)
}

export async function proporAbastecimento(repo: PedidosRepo, ctx: ContextoDoPedido, corpo: unknown, hoje: string, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const achado = await achar(repo, ctx, apelidoDoCorpo(corpo))
  if (!achado.ok) return achado.resposta
  const v = validarFormaDoPedidoDeAbastecimento(corpo, hoje, { unidade: achado.veiculo.combustivel === 'eletrico' ? 'kWh' : 'L' })
  if (!v.ok) return recusa(v.erro)
  const erroKm = conferirKm(await repo.registrosDeKm(ctx.casaId, achado.veiculo.id), { data: v.valor.data, km: v.valor.km })
  if (erroKm) return recusa(erroKm)
  return registrar(repo, ctx, { acao: 'abastecimento', dados: { ...v.valor, apelido: achado.veiculo.apelido } }, agora, aoCriar, achado.veiculo.id)
}

export async function proporServico(repo: PedidosRepo, ctx: ContextoDoPedido, corpo: unknown, hoje: string, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const v = validarFormaDoPedidoDeServico(corpo, hoje)
  if (!v.ok) return recusa(v.erro)
  const achado = await achar(repo, ctx, apelidoDoCorpo(corpo))
  if (!achado.ok) return achado.resposta
  // Itens com o nome de um item do plano atualizam o status dele; no máximo UM item fora da lista (o serviço avulso do app).
  const itens = resolverItensDoServico(v.valor.itens, await repo.planosDoVeiculo(ctx.casaId, achado.veiculo.id))
  if (!itens.ok) return recusa(itens.erro)
  const erroKm = conferirKm(await repo.registrosDeKm(ctx.casaId, achado.veiculo.id), { data: v.valor.data, km: v.valor.km })
  if (erroKm) return recusa(erroKm)
  return registrar(repo, ctx, { acao: 'servico', dados: { ...v.valor, apelido: achado.veiculo.apelido } }, agora, aoCriar, achado.veiculo.id)
}

export async function proporVencimento(repo: PedidosRepo, ctx: ContextoDoPedido, corpo: unknown, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const v = validarFormaDoPedidoDeVencimento(corpo)
  if (!v.ok) return recusa(v.erro)
  const achado = await achar(repo, ctx, apelidoDoCorpo(corpo))
  if (!achado.ok) return achado.resposta
  const venc = resolverVencimentoDoPedido(v.valor, await repo.vencimentosDoVeiculo(ctx.casaId, achado.veiculo.id))
  if (!venc.ok) return recusa(venc.erro)
  return registrar(repo, ctx, { acao: 'vencimento', dados: { ...v.valor, apelido: achado.veiculo.apelido } }, agora, aoCriar, achado.veiculo.id)
}

export async function proporExcluirCompromisso(repo: PedidosRepo, ctx: ContextoDoPedido, corpo: unknown, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const v = validarPedidoDeExcluir(corpo)
  if (!v.ok) return { ok: false, status: 400, erro: 'pedido-invalido', detalhe: v.erro }
  // Compromisso de outra casa, que não existe ou foi criado no app: tudo responde igual ("não encontrado"), sem dizer qual é o caso.
  const c = await repo.compromissoDaCasa(ctx.casaId, v.compromissoId)
  if (!c || !podeExcluirPelaOrigem(c, repo.origem ?? 'muse')) return { ok: false, status: 404, erro: 'nao-encontrado' }
  // O pedido de excluir não guarda o título; ele vai só para o aviso ("Muse propõe excluir: Jantar"), nunca para o banco.
  return registrar(repo, ctx, { acao: 'excluir', compromissoId: v.compromissoId }, agora, aoCriar && ((p) => aoCriar({ ...p, titulo: c.titulo ?? null })))
}

export async function lerSituacaoDoPedido(repo: PedidosRepo, ctx: ContextoDoPedido, id: unknown, agora: Date): Promise<ResultadoDoPedido> {
  if (!ehUuid(id)) return { ok: false, status: 404, erro: 'nao-encontrado' }
  const p = await repo.porId(ctx.chaveId, id.toLowerCase())
  return p ? { ok: true, criado: false, pedido: pedidoParaOMuse(p, agora) } : { ok: false, status: 404, erro: 'nao-encontrado' }
}

export async function listarCriadosPeloMuse(repo: PedidosRepo, ctx: ContextoDoPedido, hoje: string): Promise<Record<string, unknown>[]> {
  return criadosParaOMuse(await repo.compromissosDoMuse(ctx.casaId, hoje))
}
