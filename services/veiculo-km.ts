import { diaDeHoje } from '@/lib/financas/periodo'
import { conferirKm, type RegistroKm } from '@/lib/veiculos/km'
import type { Combustivel } from '@/lib/veiculos/tipos'
import { validarDataRegistro, validarKm, validarQuantidade, validarTanqueCheio } from '@/lib/veiculos/validar'
import { unidadeQuantidade } from '@/lib/veiculos/formatar'
import type { RespostaAcao } from './personalizacao'

// Regras do km e dos abastecimentos de um veículo. Fala com o banco só pela interface VeiculoKmRepo, para testar sem rede.
// O valor em reais NÃO passa por aqui: o dinheiro mora nas Contas (ligação na próxima entrega).

export type DadosAbastecimento = { data: string; quantidade: number; km: number; tanqueCheio: boolean; gastoId?: string | null }
export type DadosLeitura = { data: string; km: number }

export type VeiculoKmRepo = {
  // Casa do espaço escolhido (só responde para adulto da casa com segundo fator; em "Tudo" devolve null).
  obterCasaId(): Promise<string | null>
  // Com o login da pessoa (RLS): a casa e o combustível do veículo, ou null se ele não existe ou não é dela.
  veiculoDaPessoa(id: string): Promise<{ casaId: string; combustivel: Combustivel | null } | null>
  // Todos os pontos do odômetro do veículo (leituras e abastecimentos), com o login da pessoa.
  registrosKm(veiculoId: string): Promise<RegistroKm[]>
  criarLeitura(casaId: string, veiculoId: string, dados: DadosLeitura): Promise<void>
  apagarLeitura(id: string): Promise<void>
  criarAbastecimento(casaId: string, veiculoId: string, dados: DadosAbastecimento): Promise<void>
  atualizarAbastecimento(id: string, dados: DadosAbastecimento): Promise<void>
  apagarAbastecimento(id: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const NAO_ENCONTRADO: RespostaAcao = { ok: false, erro: 'Veículo não encontrado.' }
const REGISTRO_NAO_ENCONTRADO: RespostaAcao = { ok: false, erro: 'Registro não encontrado.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const MAX_REGISTROS_KM_POR_VEICULO = 5000

const ehId = (v: unknown): v is string => typeof v === 'string' && ID.test(v)

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    // Só a mensagem técnica no log do servidor; nunca dados da pessoa.
    console.error('falha ao salvar o km do veículo:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

export type EntradaAbastecimento = { veiculoId: unknown; data: unknown; quantidade: unknown; km: unknown; tanqueCheio: unknown }
export type EntradaLeitura = { veiculoId: unknown; data: unknown; km: unknown }

type Contexto = { casaId: string; combustivel: Combustivel | null; registros: RegistroKm[] }

// Confere acesso e existência do veículo e já traz o que a conferência do km precisa.
async function contexto(repo: VeiculoKmRepo, veiculoId: unknown): Promise<Contexto | RespostaAcao> {
  if (!ehId(veiculoId)) return NAO_ENCONTRADO
  if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
  const veiculo = await repo.veiculoDaPessoa(veiculoId)
  if (!veiculo) return NAO_ENCONTRADO
  return { casaId: veiculo.casaId, combustivel: veiculo.combustivel, registros: await repo.registrosKm(veiculoId) }
}

export const ehResposta = (c: Contexto | RespostaAcao): c is RespostaAcao => 'ok' in c

function validarAbastecimento(e: EntradaAbastecimento, eletrico: boolean, hoje: string): { ok: true; valor: DadosAbastecimento } | { ok: false; erro: string } {
  const data = validarDataRegistro(e.data, hoje)
  if (!data.ok) return data
  const quantidade = validarQuantidade(e.quantidade, unidadeQuantidade(eletrico))
  if (!quantidade.ok) return quantidade
  const km = validarKm(e.km)
  if (!km.ok) return km
  const tanqueCheio = validarTanqueCheio(e.tanqueCheio)
  if (!tanqueCheio.ok) return tanqueCheio
  return { ok: true, valor: { data: data.valor, quantidade: quantidade.valor, km: km.valor, tanqueCheio: tanqueCheio.valor } }
}

export type AbastecimentoPreparado = { casaId: string; veiculoId: string; eletrico: boolean; dados: DadosAbastecimento }

// Confere acesso, veículo, dados e a ordem do km. Devolve o que falta para gravar, ou o erro. Não grava nada.
export async function prepararAbastecimento(repo: VeiculoKmRepo, e: EntradaAbastecimento, hoje: string = diaDeHoje()): Promise<AbastecimentoPreparado | { ok: false; erro: string }> {
  const c = await contexto(repo, e.veiculoId)
  if (ehResposta(c)) return c as { ok: false; erro: string }
  const eletrico = c.combustivel === 'eletrico'
  const dados = validarAbastecimento(e, eletrico, hoje)
  if (!dados.ok) return dados
  if (c.registros.length >= MAX_REGISTROS_KM_POR_VEICULO) return { ok: false, erro: `Um veículo pode ter até ${MAX_REGISTROS_KM_POR_VEICULO} registros de km.` }
  const erroKm = conferirKm(c.registros, dados.valor)
  if (erroKm) return { ok: false, erro: erroKm }
  return { casaId: c.casaId, veiculoId: e.veiculoId as string, eletrico, dados: dados.valor }
}

export const ehErroPreparo = (p: AbastecimentoPreparado | { ok: false; erro: string }): p is { ok: false; erro: string } => 'ok' in p

export function registrarAbastecimento(repo: VeiculoKmRepo, e: EntradaAbastecimento, hoje: string = diaDeHoje()): Promise<RespostaAcao> {
  return tentar(async () => {
    const p = await prepararAbastecimento(repo, e, hoje)
    if (ehErroPreparo(p)) return p
    await repo.criarAbastecimento(p.casaId, p.veiculoId, p.dados)
    return { ok: true }
  })
}

export function atualizarAbastecimento(repo: VeiculoKmRepo, e: EntradaAbastecimento & { id: unknown }, hoje: string = diaDeHoje()): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(e.id)) return REGISTRO_NAO_ENCONTRADO
    const c = await contexto(repo, e.veiculoId)
    if (ehResposta(c)) return c
    if (!c.registros.some((r) => r.id === e.id && r.origem === 'abastecimento')) return REGISTRO_NAO_ENCONTRADO
    const dados = validarAbastecimento(e, c.combustivel === 'eletrico', hoje)
    if (!dados.ok) return dados
    const erroKm = conferirKm(c.registros, { ...dados.valor, ignorarId: e.id })
    if (erroKm) return { ok: false, erro: erroKm }
    await repo.atualizarAbastecimento(e.id, dados.valor)
    return { ok: true }
  })
}

export function apagarAbastecimento(repo: VeiculoKmRepo, e: { veiculoId: unknown; id: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(e.id)) return REGISTRO_NAO_ENCONTRADO
    const c = await contexto(repo, e.veiculoId)
    if (ehResposta(c)) return c
    if (!c.registros.some((r) => r.id === e.id && r.origem === 'abastecimento')) return REGISTRO_NAO_ENCONTRADO
    await repo.apagarAbastecimento(e.id)
    return { ok: true }
  })
}

export function registrarLeituraKm(repo: VeiculoKmRepo, e: EntradaLeitura, hoje: string = diaDeHoje()): Promise<RespostaAcao> {
  return tentar(async () => {
    const c = await contexto(repo, e.veiculoId)
    if (ehResposta(c)) return c
    const data = validarDataRegistro(e.data, hoje)
    if (!data.ok) return data
    const km = validarKm(e.km)
    if (!km.ok) return km
    if (c.registros.length >= MAX_REGISTROS_KM_POR_VEICULO) return { ok: false, erro: `Um veículo pode ter até ${MAX_REGISTROS_KM_POR_VEICULO} registros de km.` }
    const erroKm = conferirKm(c.registros, { data: data.valor, km: km.valor })
    if (erroKm) return { ok: false, erro: erroKm }
    await repo.criarLeitura(c.casaId, e.veiculoId as string, { data: data.valor, km: km.valor })
    return { ok: true }
  })
}

export function apagarLeituraKm(repo: VeiculoKmRepo, e: { veiculoId: unknown; id: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(e.id)) return REGISTRO_NAO_ENCONTRADO
    const c = await contexto(repo, e.veiculoId)
    if (ehResposta(c)) return c
    if (!c.registros.some((r) => r.id === e.id && r.origem === 'leitura')) return REGISTRO_NAO_ENCONTRADO
    await repo.apagarLeitura(e.id)
    return { ok: true }
  })
}
