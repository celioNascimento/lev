import { validarNovaConta, type NovaConta } from '@/lib/financas/contas-a-pagar'
import { GRUPO_VEICULO } from '@/lib/veiculos/gastos'
import { dataBR } from '@/lib/veiculos/formatar'
import { ehTipoDoVeiculo, nomeDaConta, TIPOS_FIXOS, type TipoVencimento } from '@/lib/veiculos/vencimentos'
import { validarDataVencimento, validarNomeVencimento } from '@/lib/veiculos/validar'
import type { RespostaAcao } from './personalizacao'

// Regras dos vencimentos do veículo (IPVA, licenciamento, seguro, outros) e da CNH da pessoa.
// Fala com o banco só pela interface VencimentosRepo, para testar sem rede. O dinheiro mora nas Contas a pagar: aqui só se guarda a ligação.

export type VencimentoDoBanco = { casaId: string; veiculoId: string | null; apelido: string | null; tipo: TipoVencimento; nome: string | null; venceEm: string; contaId: string | null }

export type VencimentosRepo = {
  obterCasaId(): Promise<string | null>
  // A casa pessoal de quem está logado (a CNH mora nela).
  casaPessoalId(): Promise<string | null>
  // Com o login da pessoa (RLS): casa, apelido e se está arquivado; null se não existe ou não é dela.
  veiculo(id: string): Promise<{ casaId: string; apelido: string; arquivado: boolean } | null>
  vencimento(id: string): Promise<VencimentoDoBanco | null>
  // Tipo e nome dos vencimentos do veículo (para não repetir).
  doVeiculo(veiculoId: string): Promise<{ tipo: TipoVencimento; nome: string | null }[]>
  temCnh(casaId: string): Promise<boolean>
  // Contas a pagar ligadas a vencimentos do veículo que ainda não têm nenhum pagamento (as abertas).
  contasAbertasDoVeiculo(veiculoId: string): Promise<string[]>
  criar(casaId: string, v: { veiculoId: string | null; tipo: TipoVencimento; nome: string | null; venceEm: string }): Promise<void>
  // Guarda a data antiga (e a conta que a pagou) no histórico e passa a valer a nova; solta a conta ligada.
  renovar(id: string, e: { casaId: string; novaData: string; antiga: { venceuEm: string; contaId: string | null } }): Promise<void>
  corrigir(id: string, data: string): Promise<void>
  apagar(id: string): Promise<void>
  // Cria a conta a pagar avulsa e devolve o id dela.
  criarConta(casaId: string, nova: NovaConta): Promise<string>
  apagarConta(id: string): Promise<void>
  ligarConta(id: string, contaId: string): Promise<void>
}

export const MAX_VENCIMENTOS_POR_VEICULO = 20

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const NAO_ACHADO: RespostaAcao = { ok: false, erro: 'Vencimento não encontrado.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const idValido = (v: unknown): v is string => typeof v === 'string' && ID.test(v)
const chave = (n: string) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    console.error('falha ao salvar vencimento:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

// O vencimento existe e é da casa onde a pessoa está (o cliente de serviço não passa por RLS, então conferimos aqui).
async function doEspaco(repo: VencimentosRepo, id: unknown): Promise<{ casaId: string; v: VencimentoDoBanco } | RespostaAcao> {
  if (!idValido(id)) return NAO_ACHADO
  const casaId = await repo.obterCasaId()
  if (!casaId) return NAO_AUTORIZADO
  const v = await repo.vencimento(id)
  if (!v || v.casaId !== casaId) return NAO_ACHADO
  return { casaId, v }
}
const ehResposta = (x: { casaId: string; v: VencimentoDoBanco } | RespostaAcao): x is RespostaAcao => 'ok' in x

export function adicionarVencimento(repo: VencimentosRepo, e: { veiculoId: unknown; tipo: unknown; nome?: unknown; venceEm: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehTipoDoVeiculo(e.tipo)) return { ok: false, erro: 'Escolha o tipo de vencimento.' }
    if (!idValido(e.veiculoId)) return { ok: false, erro: 'Veículo não encontrado.' }
    const data = validarDataVencimento(e.venceEm)
    if (!data.ok) return data
    let nome: string | null = null
    if (e.tipo === 'outro') {
      const n = validarNomeVencimento(e.nome)
      if (!n.ok) return n
      nome = n.valor
    }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const veiculo = await repo.veiculo(e.veiculoId)
    if (!veiculo || veiculo.casaId !== casaId) return { ok: false, erro: 'Veículo não encontrado.' }
    if (veiculo.arquivado) return { ok: false, erro: 'Este veículo está arquivado. Desarquive para cadastrar vencimentos.' }
    const atuais = await repo.doVeiculo(e.veiculoId)
    if (atuais.length >= MAX_VENCIMENTOS_POR_VEICULO) return { ok: false, erro: `Cada veículo pode ter até ${MAX_VENCIMENTOS_POR_VEICULO} vencimentos.` }
    if ((TIPOS_FIXOS as readonly string[]).includes(e.tipo) && atuais.some((a) => a.tipo === e.tipo)) return { ok: false, erro: 'Esse vencimento já está cadastrado. Use Renovar para a nova data.' }
    if (e.tipo === 'outro' && nome && atuais.some((a) => a.tipo === 'outro' && a.nome && chave(a.nome) === chave(nome))) return { ok: false, erro: 'Já existe um vencimento com esse nome.' }
    await repo.criar(casaId, { veiculoId: e.veiculoId, tipo: e.tipo, nome, venceEm: data.valor })
    return { ok: true }
  })
}

// A CNH é da pessoa e fica no espaço Meu (só ela vê). Uma por pessoa.
export function adicionarCnh(repo: VencimentosRepo, e: { venceEm: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const data = validarDataVencimento(e.venceEm)
    if (!data.ok) return data
    const casaId = await repo.obterCasaId()
    if (!casaId) return { ok: false, erro: 'Escolha o espaço Meu para cadastrar a sua CNH.' }
    if (casaId !== (await repo.casaPessoalId())) return { ok: false, erro: 'A CNH é só sua: mude para o espaço Meu.' }
    if (await repo.temCnh(casaId)) return { ok: false, erro: 'Você já cadastrou a CNH. Use Renovar para a nova data.' }
    await repo.criar(casaId, { veiculoId: null, tipo: 'cnh', nome: null, venceEm: data.valor })
    return { ok: true }
  })
}

export function renovarVencimento(repo: VencimentosRepo, e: { id: unknown; novaData: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const data = validarDataVencimento(e.novaData)
    if (!data.ok) return data
    const achado = await doEspaco(repo, e.id)
    if (ehResposta(achado)) return achado
    if (data.valor <= achado.v.venceEm) return { ok: false, erro: `A nova data precisa ser depois de ${dataBR(achado.v.venceEm)}. Para corrigir uma data digitada errado, use Corrigir data.` }
    await repo.renovar(String(e.id), { casaId: achado.casaId, novaData: data.valor, antiga: { venceuEm: achado.v.venceEm, contaId: achado.v.contaId } })
    return { ok: true }
  })
}

// Corrige a data sem guardar histórico (para erro de digitação).
export function corrigirVencimento(repo: VencimentosRepo, e: { id: unknown; data: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const data = validarDataVencimento(e.data)
    if (!data.ok) return data
    const achado = await doEspaco(repo, e.id)
    if (ehResposta(achado)) return achado
    await repo.corrigir(String(e.id), data.valor)
    return { ok: true }
  })
}

// Apaga o vencimento e o histórico dele. A conta a pagar (e o pagamento) continuam nas Contas.
export function apagarVencimento(repo: VencimentosRepo, id: unknown): Promise<RespostaAcao> {
  return tentar(async () => {
    const achado = await doEspaco(repo, id)
    if (ehResposta(achado)) return achado
    await repo.apagar(String(id))
    return { ok: true }
  })
}

// Cria a conta a pagar avulsa (Carro e transporte) a partir do vencimento, com o valor e a data que a pessoa confirmou.
// Se não der para ligar, a conta recém-criada é desfeita.
export function criarContaDoVencimento(repo: VencimentosRepo, e: { id: unknown; valor: unknown; data: unknown }, hoje: string): Promise<RespostaAcao> {
  return tentar(async () => {
    const achado = await doEspaco(repo, e.id)
    if (ehResposta(achado)) return achado
    if (achado.v.contaId) return { ok: false, erro: 'Este vencimento já tem uma conta a pagar.' }
    const nova = validarNovaConta({ nome: nomeDaConta(achado.v, achado.v.apelido), grupo: GRUPO_VEICULO, recorrencia: 'avulsa', data: e.data, valorEstimado: e.valor }, hoje)
    if (!nova.ok) return nova
    const contaId = await repo.criarConta(achado.casaId, nova.valor)
    try {
      await repo.ligarConta(String(e.id), contaId)
    } catch (erro) {
      await repo.apagarConta(contaId).catch(() => undefined)
      throw erro
    }
    return { ok: true }
  })
}

// Ao arquivar o veículo: apaga as contas a pagar ligadas aos vencimentos que ainda estão abertas (sem pagamento). As já pagas ficam, com o histórico.
export function encerrarContasDoVeiculo(repo: VencimentosRepo, e: { veiculoId: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.veiculoId)) return { ok: false, erro: 'Veículo não encontrado.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const veiculo = await repo.veiculo(e.veiculoId)
    if (!veiculo || veiculo.casaId !== casaId) return { ok: false, erro: 'Veículo não encontrado.' }
    for (const contaId of await repo.contasAbertasDoVeiculo(e.veiculoId)) await repo.apagarConta(contaId)
    return { ok: true }
  })
}
