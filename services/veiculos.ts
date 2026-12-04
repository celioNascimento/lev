import { validarAno, validarApelidoVeiculo, validarCombustivel, validarDataCompra, validarMarca, validarModelo, validarPlaca, validarTipoVeiculo, validarValorCompra } from '@/lib/veiculos/validar'
import type { Combustivel, TipoVeiculo } from '@/lib/veiculos/tipos'
import type { RespostaAcao } from './personalizacao'

// Regras de negócio dos veículos. Fala com o banco só pela interface VeiculosRepo, para testar sem rede.
// Nada aqui mexe nas movimentações do banco: o veículo é só cadastro (as ligações com o dinheiro chegam em outra entrega).

export type DadosVeiculo = {
  tipo: TipoVeiculo
  apelido: string
  marca: string | null
  modelo: string | null
  ano: number | null
  placa: string | null
  combustivel: Combustivel | null
  valorCompra: number | null
  dataCompra: string | null
}

export type VeiculosRepo = {
  // Casa do espaço escolhido (só responde para adulto da casa com segundo fator; em "Tudo" devolve null).
  obterCasaId(): Promise<string | null>
  // Confere, com o login da pessoa (RLS), que o veículo existe e é da casa dela.
  veiculoVisivel(id: string): Promise<boolean>
  contarDaCasa(casaId: string): Promise<number>
  criarVeiculo(casaId: string, dados: DadosVeiculo): Promise<string>
  atualizarVeiculo(id: string, dados: DadosVeiculo): Promise<void>
  definirArquivado(id: string, arquivado: boolean): Promise<void>
  apagarVeiculo(id: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const NAO_ENCONTRADO: RespostaAcao = { ok: false, erro: 'Veículo não encontrado.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const MAX_VEICULOS_POR_CASA = 30

const ehId = (v: unknown): v is string => typeof v === 'string' && ID.test(v)

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    // Só a mensagem técnica no log do servidor; nunca dados da pessoa.
    console.error('falha ao salvar o veículo:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

export type EntradaVeiculo = {
  tipo: unknown
  apelido: unknown
  marca?: unknown
  modelo?: unknown
  ano?: unknown
  placa?: unknown
  combustivel?: unknown
  valorCompra?: unknown
  dataCompra?: unknown
}

// Valida tudo e devolve os dados limpos, ou a primeira mensagem de erro.
export function validarDadosVeiculo(e: EntradaVeiculo): { ok: true; valor: DadosVeiculo } | { ok: false; erro: string } {
  const tipo = validarTipoVeiculo(e.tipo)
  if (!tipo.ok) return tipo
  const apelido = validarApelidoVeiculo(e.apelido)
  if (!apelido.ok) return apelido
  const marca = validarMarca(e.marca)
  if (!marca.ok) return marca
  const modelo = validarModelo(e.modelo)
  if (!modelo.ok) return modelo
  const ano = validarAno(e.ano)
  if (!ano.ok) return ano
  const placa = validarPlaca(e.placa)
  if (!placa.ok) return placa
  const combustivel = validarCombustivel(e.combustivel)
  if (!combustivel.ok) return combustivel
  const valorCompra = validarValorCompra(e.valorCompra)
  if (!valorCompra.ok) return valorCompra
  const dataCompra = validarDataCompra(e.dataCompra)
  if (!dataCompra.ok) return dataCompra
  return {
    ok: true,
    valor: { tipo: tipo.valor, apelido: apelido.valor, marca: marca.valor, modelo: modelo.valor, ano: ano.valor, placa: placa.valor, combustivel: combustivel.valor, valorCompra: valorCompra.valor, dataCompra: dataCompra.valor },
  }
}

// Resposta de criarVeiculo: no sucesso traz o id do veículo novo (a tela abre direto nele).
export type RespostaCriarVeiculo = { ok: true; id: string } | { ok: false; erro: string }

export async function criarVeiculo(repo: VeiculosRepo, e: EntradaVeiculo): Promise<RespostaCriarVeiculo> {
  let id = ''
  const r = await tentar(async () => {
    const dados = validarDadosVeiculo(e)
    if (!dados.ok) return dados
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    if ((await repo.contarDaCasa(casaId)) >= MAX_VEICULOS_POR_CASA) return { ok: false, erro: `Um espaço pode ter até ${MAX_VEICULOS_POR_CASA} veículos.` }
    id = await repo.criarVeiculo(casaId, dados.valor)
    return { ok: true }
  })
  return r.ok ? { ok: true, id } : r
}

export function atualizarVeiculo(repo: VeiculosRepo, e: EntradaVeiculo & { id: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(e.id)) return NAO_ENCONTRADO
    const dados = validarDadosVeiculo(e)
    if (!dados.ok) return dados
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    if (!(await repo.veiculoVisivel(e.id))) return NAO_ENCONTRADO
    await repo.atualizarVeiculo(e.id, dados.valor)
    return { ok: true }
  })
}

// Arquivar = vender ou dar baixa: sai da lista ativa e dos avisos, mas o histórico fica. Dá para desarquivar.
export function arquivarVeiculo(repo: VeiculosRepo, e: { id: unknown; arquivado: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(e.id)) return NAO_ENCONTRADO
    if (typeof e.arquivado !== 'boolean') return { ok: false, erro: 'Escolha arquivar ou desarquivar.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    if (!(await repo.veiculoVisivel(e.id))) return NAO_ENCONTRADO
    await repo.definirArquivado(e.id, e.arquivado)
    return { ok: true }
  })
}

// Apagar leva só os dados do veículo. Nunca toca nas compras do banco nem nos lançamentos manuais.
export function apagarVeiculo(repo: VeiculosRepo, id: unknown): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(id)) return NAO_ENCONTRADO
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    if (!(await repo.veiculoVisivel(id))) return NAO_ENCONTRADO
    await repo.apagarVeiculo(id)
    return { ok: true }
  })
}
