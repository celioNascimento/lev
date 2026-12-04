import { describe, expect, it } from 'vitest'
import { encerrarContasDoVeiculo, adicionarCnh, adicionarVencimento, apagarVencimento, corrigirVencimento, criarContaDoVencimento, renovarVencimento, type VencimentoDoBanco, type VencimentosRepo } from './veiculo-vencimentos'

const V1 = '11111111-1111-4111-8111-111111111111'
const K1 = '22222222-2222-4222-8222-222222222222'
const CASA = 'c1'
const PESSOAL = 'c2'

function fazer(o: { casa?: string | null; arquivado?: boolean; existentes?: { tipo: 'ipva' | 'outro'; nome: string | null }[]; venc?: Partial<VencimentoDoBanco> | null; temCnh?: boolean; falhaLigar?: boolean; abertas?: string[] } = {}) {
  const chamadas: string[] = []
  const venc: VencimentoDoBanco | null = o.venc === null ? null : { casaId: CASA, veiculoId: V1, apelido: 'Carro da família', tipo: 'ipva', nome: null, venceEm: '2026-03-10', contaId: null, ...o.venc }
  const repo: VencimentosRepo = {
    obterCasaId: async () => (o.casa === undefined ? CASA : o.casa),
    casaPessoalId: async () => PESSOAL,
    veiculo: async () => ({ casaId: CASA, apelido: 'Carro da família', arquivado: o.arquivado ?? false }),
    vencimento: async () => venc,
    doVeiculo: async () => o.existentes ?? [],
    temCnh: async () => o.temCnh ?? false,
    contasAbertasDoVeiculo: async () => o.abertas ?? [],
    criar: async (casa, v) => { chamadas.push(`criar:${casa}:${v.tipo}:${v.nome}:${v.venceEm}:${v.veiculoId}`) },
    renovar: async (id, e) => { chamadas.push(`renovar:${id}:${e.novaData}:${e.antiga.venceuEm}:${e.antiga.contaId}`) },
    corrigir: async (id, d) => { chamadas.push(`corrigir:${id}:${d}`) },
    apagar: async (id) => { chamadas.push(`apagar:${id}`) },
    criarConta: async (casa, n) => { chamadas.push(`conta:${casa}:${n.nome}:${n.grupo}:${n.recorrencia}:${n.dataAvulsa}:${n.valorEstimado}`); return K1 },
    apagarConta: async (id) => { chamadas.push(`apagarConta:${id}`) },
    ligarConta: async (id, c) => { if (o.falhaLigar) throw new Error('x'); chamadas.push(`ligar:${id}:${c}`) },
  }
  return { repo, chamadas }
}

describe('adicionarVencimento', () => {
  it('cadastra IPVA com a data', async () => {
    const { repo, chamadas } = fazer()
    expect(await adicionarVencimento(repo, { veiculoId: V1, tipo: 'ipva', venceEm: '2027-03-10' })).toEqual({ ok: true })
    expect(chamadas).toEqual([`criar:${CASA}:ipva:null:2027-03-10:${V1}`])
  })
  it('"outro" pede nome; tipo fixo não repete; nome de "outro" não repete', async () => {
    const { repo, chamadas } = fazer({ existentes: [{ tipo: 'ipva', nome: null }, { tipo: 'outro', nome: 'Vistoria' }] })
    expect((await adicionarVencimento(repo, { veiculoId: V1, tipo: 'outro', venceEm: '2027-03-10' })).ok).toBe(false)
    expect((await adicionarVencimento(repo, { veiculoId: V1, tipo: 'ipva', venceEm: '2027-03-10' })).ok).toBe(false)
    expect((await adicionarVencimento(repo, { veiculoId: V1, tipo: 'outro', nome: ' vistoria ', venceEm: '2027-03-10' })).ok).toBe(false)
    expect((await adicionarVencimento(repo, { veiculoId: V1, tipo: 'outro', nome: 'Extintor', venceEm: '2027-03-10' })).ok).toBe(true)
    expect(chamadas).toHaveLength(1)
  })
  it('recusa tipo inválido, data inválida, CNH pelo veículo, veículo arquivado e sem acesso', async () => {
    const { repo } = fazer()
    expect((await adicionarVencimento(repo, { veiculoId: V1, tipo: 'cnh', venceEm: '2027-03-10' })).ok).toBe(false)
    expect((await adicionarVencimento(repo, { veiculoId: V1, tipo: 'seguro', venceEm: '' })).ok).toBe(false)
    expect((await adicionarVencimento(repo, { veiculoId: V1, tipo: 'seguro', venceEm: '2027-02-31' })).ok).toBe(false)
    expect((await adicionarVencimento(fazer({ arquivado: true }).repo, { veiculoId: V1, tipo: 'seguro', venceEm: '2027-03-10' })).ok).toBe(false)
    expect((await adicionarVencimento(fazer({ casa: null }).repo, { veiculoId: V1, tipo: 'seguro', venceEm: '2027-03-10' })).ok).toBe(false)
    expect((await adicionarVencimento(repo, { veiculoId: 'x', tipo: 'seguro', venceEm: '2027-03-10' })).ok).toBe(false)
  })
  it('limita a 20 por veículo', async () => {
    const { repo } = fazer({ existentes: Array.from({ length: 20 }, (_, i) => ({ tipo: 'outro' as const, nome: `Item ${i}` })) })
    expect((await adicionarVencimento(repo, { veiculoId: V1, tipo: 'outro', nome: 'Mais um', venceEm: '2027-03-10' })).ok).toBe(false)
  })
})

describe('adicionarCnh', () => {
  it('só no Meu, uma por pessoa', async () => {
    const meu = fazer({ casa: PESSOAL })
    expect(await adicionarCnh(meu.repo, { venceEm: '2030-05-01' })).toEqual({ ok: true })
    expect(meu.chamadas).toEqual([`criar:${PESSOAL}:cnh:null:2030-05-01:null`])
    expect((await adicionarCnh(fazer({ casa: CASA }).repo, { venceEm: '2030-05-01' })).ok).toBe(false)
    expect((await adicionarCnh(fazer({ casa: null }).repo, { venceEm: '2030-05-01' })).ok).toBe(false)
    expect((await adicionarCnh(fazer({ casa: PESSOAL, temCnh: true }).repo, { venceEm: '2030-05-01' })).ok).toBe(false)
  })
})

describe('renovar, corrigir e apagar', () => {
  it('renovar guarda a data antiga e a conta; nova data tem de ser depois', async () => {
    const { repo, chamadas } = fazer({ venc: { contaId: K1 } })
    expect((await renovarVencimento(repo, { id: V1, novaData: '2026-03-10' })).ok).toBe(false)
    expect(await renovarVencimento(repo, { id: V1, novaData: '2027-03-10' })).toEqual({ ok: true })
    expect(chamadas).toEqual([`renovar:${V1}:2027-03-10:2026-03-10:${K1}`])
  })
  it('só mexe no que é do espaço atual', async () => {
    expect((await renovarVencimento(fazer({ venc: { casaId: 'outra' } }).repo, { id: V1, novaData: '2027-03-10' })).ok).toBe(false)
    expect((await apagarVencimento(fazer({ venc: null }).repo, V1)).ok).toBe(false)
    expect((await corrigirVencimento(fazer({ casa: null }).repo, { id: V1, data: '2026-04-01' })).ok).toBe(false)
  })
  it('corrige sem histórico e apaga', async () => {
    const { repo, chamadas } = fazer()
    expect((await corrigirVencimento(repo, { id: V1, data: '2026-04-01' })).ok).toBe(true)
    expect((await apagarVencimento(repo, V1)).ok).toBe(true)
    expect(chamadas).toEqual([`corrigir:${V1}:2026-04-01`, `apagar:${V1}`])
  })
})

describe('criarContaDoVencimento', () => {
  it('cria a conta avulsa em Carro e transporte e liga ao vencimento', async () => {
    const { repo, chamadas } = fazer()
    expect(await criarContaDoVencimento(repo, { id: V1, valor: '1.250,50', data: '2026-03-10' }, '2026-02-01')).toEqual({ ok: true })
    expect(chamadas).toEqual([`conta:${CASA}:IPVA · Carro da família:Carro e transporte:avulsa:2026-03-10:1250.5`, `ligar:${V1}:${K1}`])
  })
  it('recusa se já tem conta, valor inválido ou data inválida', async () => {
    expect((await criarContaDoVencimento(fazer({ venc: { contaId: K1 } }).repo, { id: V1, valor: '100', data: '2026-03-10' }, '2026-02-01')).ok).toBe(false)
    const { repo, chamadas } = fazer()
    expect((await criarContaDoVencimento(repo, { id: V1, valor: '0', data: '2026-03-10' }, '2026-02-01')).ok).toBe(false)
    expect((await criarContaDoVencimento(repo, { id: V1, valor: '100', data: '' }, '2026-02-01')).ok).toBe(false)
    expect(chamadas).toEqual([])
  })
  it('desfaz a conta se não conseguir ligar', async () => {
    const { repo, chamadas } = fazer({ falhaLigar: true })
    expect((await criarContaDoVencimento(repo, { id: V1, valor: '100', data: '2026-03-10' }, '2026-02-01')).ok).toBe(false)
    expect(chamadas.at(-1)).toBe(`apagarConta:${K1}`)
  })
  it('CNH vira conta só com o nome CNH', async () => {
    const { repo, chamadas } = fazer({ casa: PESSOAL, venc: { casaId: PESSOAL, veiculoId: null, apelido: null, tipo: 'cnh' } })
    await criarContaDoVencimento(repo, { id: V1, valor: '300', data: '2026-03-10' }, '2026-02-01')
    expect(chamadas[0]).toBe(`conta:${PESSOAL}:CNH:Carro e transporte:avulsa:2026-03-10:300`)
  })
})

describe('encerrarContasDoVeiculo', () => {
  it('apaga só as contas abertas do veículo', async () => {
    const { repo, chamadas } = fazer({ abertas: ['k1', 'k2'] })
    expect(await encerrarContasDoVeiculo(repo, { veiculoId: V1 })).toEqual({ ok: true })
    expect(chamadas).toEqual(['apagarConta:k1', 'apagarConta:k2'])
  })
  it('recusa sem acesso, veículo de outro espaço ou id inválido', async () => {
    expect((await encerrarContasDoVeiculo(fazer({ casa: null }).repo, { veiculoId: V1 })).ok).toBe(false)
    expect((await encerrarContasDoVeiculo(fazer({ casa: 'outra' }).repo, { veiculoId: V1 })).ok).toBe(false)
    expect((await encerrarContasDoVeiculo(fazer().repo, { veiculoId: 'x' })).ok).toBe(false)
  })
})
