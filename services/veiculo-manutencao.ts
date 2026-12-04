import { diaDeHoje } from '@/lib/financas/periodo'
import { conferirKm, type RegistroKm } from '@/lib/veiculos/km'
import type { DadosPlano, ItemFeito, Plano } from '@/lib/veiculos/manutencao'
import type { TipoVeiculo } from '@/lib/veiculos/tipos'
import { validarDataRegistro, validarDescricaoServico, validarIntervalo, validarKm, validarNomeItem } from '@/lib/veiculos/validar'
import type { ManualRepo } from './manual'
import type { RespostaAcao } from './personalizacao'
import { resolverPagamento, type PagamentoGasto, type VeiculoGastosRepo } from './veiculo-gastos'
import { MAX_REGISTROS_KM_POR_VEICULO, type VeiculoKmRepo } from './veiculo-km'

// Regras da manutenção: os itens (planos) que a pessoa confirma, os serviços feitos e o dinheiro do serviço.
// Fala com o banco só pelas interfaces (ManutencaoRepo, VeiculoKmRepo, VeiculoGastosRepo), para testar sem rede.
// O valor em reais mora nas Contas (gasto do veículo, tipo Manutenção); aqui só se guarda a ligação.

export type ItemDoServico = { planoId: string | null; descricao: string }

export type ManutencaoRepo = {
  obterCasaId(): Promise<string | null>
  // Com o login da pessoa (RLS): casa, tipo e apelido do veículo, ou null se não existe ou não é dela.
  veiculo(id: string): Promise<{ casaId: string; tipo: TipoVeiculo; apelido: string; arquivado: boolean } | null>
  planos(veiculoId: string): Promise<Plano[]>
  servicos(veiculoId: string): Promise<ItemFeito[]>
  criarPlanos(casaId: string, veiculoId: string, itens: DadosPlano[]): Promise<void>
  atualizarPlano(id: string, dados: DadosPlano): Promise<void>
  apagarPlano(id: string): Promise<void>
  criarServico(casaId: string, veiculoId: string, s: { servicoId: string; data: string; km: number; gastoId: string | null; itens: ItemDoServico[] }): Promise<void>
  apagarServico(veiculoId: string, servicoId: string): Promise<void>
}

export const MAX_PLANOS_POR_VEICULO = 30
export const MAX_ITENS_POR_SERVICO = 12
const NAO_AUTORIZADO = { ok: false as const, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const NAO_ENCONTRADO = { ok: false as const, erro: 'Veículo não encontrado.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ehId = (v: unknown): v is string => typeof v === 'string' && ID.test(v)
const chaveNome = (n: string) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    console.error('falha ao salvar a manutenção do veículo:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

async function veiculoDaPessoa(repo: ManutencaoRepo, veiculoId: unknown) {
  if (!ehId(veiculoId)) return NAO_ENCONTRADO
  if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
  const v = await repo.veiculo(veiculoId)
  return v ? { ...v, id: veiculoId } : NAO_ENCONTRADO
}
const ehErro = <T extends object>(v: T | { ok: false; erro: string }): v is { ok: false; erro: string } => 'ok' in v

function validarItem(e: unknown): { ok: true; valor: DadosPlano } | { ok: false; erro: string } {
  if (typeof e !== 'object' || e === null) return { ok: false, erro: 'Item inválido.' }
  const o = e as Record<string, unknown>
  const nome = validarNomeItem(o.nome)
  if (!nome.ok) return nome
  const intervalo = validarIntervalo(o.aCadaKm, o.aCadaMeses)
  if (!intervalo.ok) return intervalo
  return { ok: true, valor: { nome: nome.valor, ...intervalo.valor } }
}

// Confirma os itens escolhidos (da lista sugerida ou digitados). Nada é criado sem esta confirmação.
export function criarPlanos(repo: ManutencaoRepo, e: { veiculoId: unknown; itens: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const v = await veiculoDaPessoa(repo, e.veiculoId)
    if (ehErro(v)) return v
    if (!Array.isArray(e.itens) || e.itens.length === 0) return { ok: false, erro: 'Escolha ao menos um item.' }
    const novos: DadosPlano[] = []
    for (const bruto of e.itens) {
      const item = validarItem(bruto)
      if (!item.ok) return item
      novos.push(item.valor)
    }
    const existentes = await repo.planos(v.id)
    if (existentes.length + novos.length > MAX_PLANOS_POR_VEICULO) return { ok: false, erro: `Um veículo pode ter até ${MAX_PLANOS_POR_VEICULO} itens de manutenção.` }
    const usados = new Set(existentes.map((p) => chaveNome(p.nome)))
    for (const n of novos) {
      if (usados.has(chaveNome(n.nome))) return { ok: false, erro: `Já existe um item chamado “${n.nome}”.` }
      usados.add(chaveNome(n.nome))
    }
    await repo.criarPlanos(v.casaId, v.id, novos)
    return { ok: true }
  })
}

export function atualizarPlano(repo: ManutencaoRepo, e: { veiculoId: unknown; id: unknown; nome: unknown; aCadaKm: unknown; aCadaMeses: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const v = await veiculoDaPessoa(repo, e.veiculoId)
    if (ehErro(v)) return v
    if (!ehId(e.id)) return { ok: false, erro: 'Item não encontrado.' }
    const item = validarItem(e)
    if (!item.ok) return item
    const existentes = await repo.planos(v.id)
    if (!existentes.some((p) => p.id === e.id)) return { ok: false, erro: 'Item não encontrado.' }
    if (existentes.some((p) => p.id !== e.id && chaveNome(p.nome) === chaveNome(item.valor.nome))) return { ok: false, erro: `Já existe um item chamado “${item.valor.nome}”.` }
    await repo.atualizarPlano(e.id, item.valor)
    return { ok: true }
  })
}

// Apagar o item não apaga o histórico: os serviços já feitos ficam, com a descrição.
export function apagarPlano(repo: ManutencaoRepo, e: { veiculoId: unknown; id: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const v = await veiculoDaPessoa(repo, e.veiculoId)
    if (ehErro(v)) return v
    if (!ehId(e.id) || !(await repo.planos(v.id)).some((p) => p.id === e.id)) return { ok: false, erro: 'Item não encontrado.' }
    await repo.apagarPlano(e.id)
    return { ok: true }
  })
}

export type EntradaServico = { veiculoId: unknown; data: unknown; km: unknown; planoIds?: unknown; avulso?: unknown; pagamento?: PagamentoGasto }

// Registra um serviço feito: um ou mais itens da lista e/ou um serviço avulso, com data, km (obrigatório) e, se quiser, o valor.
// O km entra no km atual e segue a regra "o km só cresce". Tudo é conferido ANTES de gravar; se gravar falhar depois do gasto, o gasto é desfeito.
export function registrarServico(deps: { km: VeiculoKmRepo; manutencao: ManutencaoRepo; gastos: VeiculoGastosRepo; manual: ManualRepo; gerarId?: () => string }, e: EntradaServico, hoje: string = diaDeHoje()): Promise<RespostaAcao> {
  return tentar(async () => {
    const v = await veiculoDaPessoa(deps.manutencao, e.veiculoId)
    if (ehErro(v)) return v
    if (v.arquivado) return { ok: false, erro: 'Esse veículo está arquivado. Desarquive-o para registrar serviços.' }
    const data = validarDataRegistro(e.data, hoje)
    if (!data.ok) return data
    const km = validarKm(e.km)
    if (!km.ok) return km

    const ids = e.planoIds === undefined ? [] : e.planoIds
    if (!Array.isArray(ids) || !ids.every(ehId) || new Set(ids).size !== ids.length) return { ok: false, erro: 'Escolha os itens da lista.' }
    const planos = await deps.manutencao.planos(v.id)
    const porId = new Map(planos.map((p) => [p.id, p]))
    const itens: ItemDoServico[] = []
    for (const id of ids as string[]) {
      const p = porId.get(id)
      if (!p) return { ok: false, erro: 'Item não encontrado.' }
      itens.push({ planoId: p.id, descricao: p.nome })
    }
    if (e.avulso !== undefined && e.avulso !== null && String(e.avulso).trim() !== '') {
      const d = validarDescricaoServico(e.avulso)
      if (!d.ok) return d
      itens.push({ planoId: null, descricao: d.valor })
    }
    if (itens.length === 0) return { ok: false, erro: 'Escolha ao menos um item ou descreva o serviço.' }
    if (itens.length > MAX_ITENS_POR_SERVICO) return { ok: false, erro: `Um serviço pode ter até ${MAX_ITENS_POR_SERVICO} itens.` }

    const registros: RegistroKm[] = await deps.km.registrosKm(v.id)
    if (registros.length >= MAX_REGISTROS_KM_POR_VEICULO) return { ok: false, erro: `Um veículo pode ter até ${MAX_REGISTROS_KM_POR_VEICULO} registros de km.` }
    const erroKm = conferirKm(registros, { data: data.valor, km: km.valor })
    if (erroKm) return { ok: false, erro: erroKm }

    const pago = await resolverPagamento(deps.gastos, deps.manual, { casaId: v.casaId, veiculoId: v.id, apelido: v.apelido, tipo: 'manutencao', dia: data.valor, pagamento: e.pagamento })
    if (!pago.ok) return pago
    try {
      await deps.manutencao.criarServico(v.casaId, v.id, { servicoId: (deps.gerarId ?? (() => crypto.randomUUID()))(), data: data.valor, km: km.valor, gastoId: pago.gastoId, itens })
    } catch (erro) {
      await pago.desfazer().catch(() => undefined)
      throw erro
    }
    return { ok: true }
  })
}

// Apaga o serviço (todos os itens). O gasto ligado continua nas Contas (o dinheiro gasto foi real).
export function apagarServico(repo: ManutencaoRepo, e: { veiculoId: unknown; servicoId: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const v = await veiculoDaPessoa(repo, e.veiculoId)
    if (ehErro(v)) return v
    if (!ehId(e.servicoId) || !(await repo.servicos(v.id)).some((i) => i.servicoId === e.servicoId)) return { ok: false, erro: 'Serviço não encontrado.' }
    await repo.apagarServico(v.id, e.servicoId)
    return { ok: true }
  })
}
