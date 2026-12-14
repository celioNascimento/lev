import { describe, expect, it } from 'vitest'
import {
  ERRO_APELIDO_DO_PEDIDO, ERRO_CONTA_ABERTA, ERRO_DATA_ANTIGA_DO_REGISTRO, ERRO_DATA_DO_REGISTRO, ERRO_DATA_FUTURA_DO_REGISTRO, ERRO_ITEM_FORA_DA_LISTA,
  ERRO_ITENS_DO_PEDIDO, ERRO_KM_DO_PEDIDO, ERRO_NOME_SO_NO_OUTRO, ERRO_NOVA_DATA, ERRO_PEDIDO_DE_VEICULO_INVALIDO, ERRO_QUANTIDADE_DO_PEDIDO,
  ERRO_TIPO_DO_VENCIMENTO, acharVeiculoPorApelido, erroDeCampos, resolverItensDoServico, resolverVencimentoDoPedido, tipoDoGastoDoPedido,
  validarFormaDoPedidoDeAbastecimento, validarFormaDoPedidoDeKm, validarFormaDoPedidoDeServico, validarFormaDoPedidoDeVencimento,
  type VencimentoDoVeiculo,
} from './veiculo-pedidos'
import { ERRO_VALOR_DO_GASTO } from './gasto-pedidos'

const HOJE = '2026-12-13'
const VEICULOS = [
  { id: 'v1', apelido: 'Carro da família' },
  { id: 'v2', apelido: 'Moto' },
  { id: 'v3', apelido: 'Velho', arquivado: true },
]

describe('acharVeiculoPorApelido', () => {
  it('casa sem olhar maiúsculas, acentos e espaços repetidos', () => {
    expect(acharVeiculoPorApelido('carro  da FAMILIA', VEICULOS)).toEqual({ ok: true, valor: VEICULOS[0] })
    expect(acharVeiculoPorApelido('moto', VEICULOS)).toEqual({ ok: true, valor: VEICULOS[1] })
  })
  it('apelido que não existe devolve a lista dos ativos', () => {
    const r = acharVeiculoPorApelido('Kombi', VEICULOS)
    expect(r).toEqual({ ok: false, erro: 'Veículo não encontrado. Apelidos: Carro da família, Moto.' })
  })
  it('veículo arquivado não casa', () => {
    expect(acharVeiculoPorApelido('Velho', VEICULOS).ok).toBe(false)
  })
  it('dois veículos com o mesmo apelido: recusa, não adivinha', () => {
    const r = acharVeiculoPorApelido('moto', [{ id: 'a', apelido: 'Moto' }, { id: 'b', apelido: 'MOTO' }])
    expect(r).toMatchObject({ ok: false })
    expect(r.ok === false && r.erro).toContain('Mais de um veículo')
  })
  it('sem veículo ativo', () => {
    expect(acharVeiculoPorApelido('Moto', [])).toEqual({ ok: false, erro: 'Não há veículo ativo na Família.' })
  })
})

describe('validarFormaDoPedidoDeKm', () => {
  it('aceita apelido e km; a data é sempre hoje', () => {
    expect(validarFormaDoPedidoDeKm({ apelido: ' Carro ', km: 48200 }, HOJE)).toEqual({ ok: true, valor: { apelido: 'Carro', km: 48200, data: HOJE } })
  })
  it('recusa corpo que não é objeto e campo extra (inclusive data, casaId e veiculoId)', () => {
    for (const corpo of [null, undefined, 'x', 3, []]) expect(validarFormaDoPedidoDeKm(corpo, HOJE)).toEqual({ ok: false, erro: ERRO_PEDIDO_DE_VEICULO_INVALIDO })
    for (const extra of [{ data: HOJE }, { casaId: 'x' }, { veiculoId: 'v1' }]) {
      expect(validarFormaDoPedidoDeKm({ apelido: 'Moto', km: 10, ...extra }, HOJE)).toEqual({ ok: false, erro: erroDeCampos('km') })
    }
    expect(erroDeCampos('km')).toBe('Só apelido e km são aceitos.')
  })
  it('apelido obrigatório, em texto', () => {
    for (const apelido of [undefined, null, 3, '', '   ']) expect(validarFormaDoPedidoDeKm({ apelido, km: 10 }, HOJE)).toEqual({ ok: false, erro: ERRO_APELIDO_DO_PEDIDO })
  })
  it('km só como número inteiro (nunca "48.200"), sem negativo e sem absurdo', () => {
    for (const km of ['48200', '48.200', 48200.5, Number.NaN, Infinity, null, undefined]) {
      expect(validarFormaDoPedidoDeKm({ apelido: 'Moto', km }, HOJE)).toEqual({ ok: false, erro: ERRO_KM_DO_PEDIDO })
    }
    expect(validarFormaDoPedidoDeKm({ apelido: 'Moto', km: -1 }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDeKm({ apelido: 'Moto', km: 2_000_001 }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDeKm({ apelido: 'Moto', km: 0 }, HOJE).ok).toBe(true)
  })
  it('caracteres invisíveis no apelido viram espaço', () => {
    expect(validarFormaDoPedidoDeKm({ apelido: 'Carro​‮da família', km: 5 }, HOJE)).toMatchObject({ ok: true, valor: { apelido: 'Carro da família' } })
  })
})

describe('validarFormaDoPedidoDeAbastecimento', () => {
  const ok = { apelido: 'Carro', data: '2026-12-12', quantidade: 38.5, km: 48500, tanqueCheio: true, valor: 230 }
  it('aceita o pedido completo', () => {
    expect(validarFormaDoPedidoDeAbastecimento(ok, HOJE)).toEqual({ ok: true, valor: { apelido: 'Carro', data: '2026-12-12', quantidade: 38.5, km: 48500, tanqueCheio: true, valor: 230 } })
  })
  it('sem data = hoje; sem valor = nulo (fica "para completar")', () => {
    const sem = { apelido: 'Carro', quantidade: 38.5, km: 48500, tanqueCheio: true }
    expect(validarFormaDoPedidoDeAbastecimento(sem, HOJE)).toEqual({ ok: true, valor: { apelido: 'Carro', data: HOJE, quantidade: 38.5, km: 48500, tanqueCheio: true, valor: null } })
    expect(validarFormaDoPedidoDeAbastecimento({ ...ok, valor: null }, HOJE)).toMatchObject({ ok: true, valor: { valor: null } })
  })
  it('recusa campo extra, como conta, casaId e gastoId', () => {
    for (const extra of [{ conta: 'Dinheiro' }, { casaId: 'x' }, { gastoId: 'g' }]) {
      expect(validarFormaDoPedidoDeAbastecimento({ ...ok, ...extra }, HOJE)).toEqual({ ok: false, erro: erroDeCampos('abastecimento') })
    }
  })
  it('quantidade só como número maior que zero e até 1.000', () => {
    for (const quantidade of ['38,5', '38.5', null, undefined]) expect(validarFormaDoPedidoDeAbastecimento({ ...ok, quantidade }, HOJE)).toEqual({ ok: false, erro: ERRO_QUANTIDADE_DO_PEDIDO })
    for (const quantidade of [0, -3, 1001, Number.NaN]) expect(validarFormaDoPedidoDeAbastecimento({ ...ok, quantidade }, HOJE).ok).toBe(false)
  })
  it('a mensagem fala em kWh no elétrico', () => {
    const r = validarFormaDoPedidoDeAbastecimento({ ...ok, quantidade: 0 }, HOJE, { unidade: 'kWh' })
    expect(r.ok === false && r.erro).toContain('kWh')
    const l = validarFormaDoPedidoDeAbastecimento({ ...ok, quantidade: 0 }, HOJE)
    expect(l.ok === false && l.erro).toContain('litros')
  })
  it('tanqueCheio é obrigatório e booleano', () => {
    for (const tanqueCheio of [undefined, null, 'sim', 1]) expect(validarFormaDoPedidoDeAbastecimento({ ...ok, tanqueCheio }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDeAbastecimento({ ...ok, tanqueCheio: false }, HOJE).ok).toBe(true)
  })
  it('valor só como número com centavos', () => {
    for (const valor of ['230', '1.500,00', 230.999, Number.NaN]) expect(validarFormaDoPedidoDeAbastecimento({ ...ok, valor }, HOJE)).toEqual({ ok: false, erro: ERRO_VALOR_DO_GASTO })
    for (const valor of [0, -5, 10_000_001]) expect(validarFormaDoPedidoDeAbastecimento({ ...ok, valor }, HOJE).ok).toBe(false)
  })
  it('data: hoje e 7 dias atrás valem; 8, futuro e formato ruim não', () => {
    expect(validarFormaDoPedidoDeAbastecimento({ ...ok, data: HOJE }, HOJE).ok).toBe(true)
    expect(validarFormaDoPedidoDeAbastecimento({ ...ok, data: '2026-12-06' }, HOJE).ok).toBe(true)
    expect(validarFormaDoPedidoDeAbastecimento({ ...ok, data: '2026-12-05' }, HOJE)).toEqual({ ok: false, erro: ERRO_DATA_ANTIGA_DO_REGISTRO })
    expect(validarFormaDoPedidoDeAbastecimento({ ...ok, data: '2026-12-14' }, HOJE)).toEqual({ ok: false, erro: ERRO_DATA_FUTURA_DO_REGISTRO })
    for (const data of ['2026-02-31', '13/12/2026', '2026-12-1', 20261213, '']) {
      expect(validarFormaDoPedidoDeAbastecimento({ ...ok, data }, HOJE)).toEqual({ ok: false, erro: ERRO_DATA_DO_REGISTRO })
    }
  })
  it('ao confirmar a janela pode ser de 8 dias (o pedido vale 24 h)', () => {
    expect(validarFormaDoPedidoDeAbastecimento({ ...ok, data: '2026-12-05' }, HOJE, { diasParaTras: 8 }).ok).toBe(true)
    expect(validarFormaDoPedidoDeAbastecimento({ ...ok, data: '2026-12-04' }, HOJE, { diasParaTras: 8 }).ok).toBe(false)
  })
  it('a janela vale pela virada do ano', () => {
    expect(validarFormaDoPedidoDeAbastecimento({ ...ok, data: '2025-12-28' }, '2026-01-03').ok).toBe(true)
    expect(validarFormaDoPedidoDeAbastecimento({ ...ok, data: '2025-12-25' }, '2026-01-03').ok).toBe(false)
  })
})

describe('validarFormaDoPedidoDeServico', () => {
  const ok = { apelido: 'Carro', data: '2026-12-10', km: 48000, itens: ['Óleo e filtro'], valor: 420 }
  it('aceita o pedido completo', () => {
    expect(validarFormaDoPedidoDeServico(ok, HOJE)).toEqual({ ok: true, valor: { apelido: 'Carro', data: '2026-12-10', km: 48000, itens: ['Óleo e filtro'], valor: 420 } })
  })
  it('sem data = hoje; sem valor = nulo', () => {
    expect(validarFormaDoPedidoDeServico({ apelido: 'Carro', km: 1, itens: ['Pneus'] }, HOJE)).toEqual({ ok: true, valor: { apelido: 'Carro', data: HOJE, km: 1, itens: ['Pneus'], valor: null } })
  })
  it('km é obrigatório (inteiro, número)', () => {
    expect(validarFormaDoPedidoDeServico({ ...ok, km: undefined }, HOJE)).toEqual({ ok: false, erro: ERRO_KM_DO_PEDIDO })
    expect(validarFormaDoPedidoDeServico({ ...ok, km: '48.000' }, HOJE)).toEqual({ ok: false, erro: ERRO_KM_DO_PEDIDO })
  })
  it('itens: de 1 a 12, em texto', () => {
    for (const itens of [undefined, null, 'Óleo', [], [3], [null], { 0: 'x' }]) expect(validarFormaDoPedidoDeServico({ ...ok, itens }, HOJE)).toEqual({ ok: false, erro: ERRO_ITENS_DO_PEDIDO })
    const doze = Array.from({ length: 12 }, (_, i) => `Item ${i + 1}`)
    expect(validarFormaDoPedidoDeServico({ ...ok, itens: doze }, HOJE).ok).toBe(true)
    expect(validarFormaDoPedidoDeServico({ ...ok, itens: [...doze, 'Item 13'] }, HOJE)).toEqual({ ok: false, erro: ERRO_ITENS_DO_PEDIDO })
  })
  it('cada item de 2 a 60 letras, sem espaço sobrando e sem invisíveis', () => {
    expect(validarFormaDoPedidoDeServico({ ...ok, itens: ['x'] }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDeServico({ ...ok, itens: ['a'.repeat(61)] }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDeServico({ ...ok, itens: ['  Óleo   e filtro  '] }, HOJE)).toMatchObject({ ok: true, valor: { itens: ['Óleo e filtro'] } })
    expect(validarFormaDoPedidoDeServico({ ...ok, itens: ['Óleo​‮filtro'] }, HOJE)).toMatchObject({ ok: true, valor: { itens: ['Óleo filtro'] } })
  })
  it('item repetido (sem olhar maiúsculas e acentos) conta uma vez só', () => {
    expect(validarFormaDoPedidoDeServico({ ...ok, itens: ['Óleo', 'oleo', 'Pneus'] }, HOJE)).toMatchObject({ ok: true, valor: { itens: ['Óleo', 'Pneus'] } })
  })
  it('recusa campo extra e data fora da janela', () => {
    expect(validarFormaDoPedidoDeServico({ ...ok, planoIds: ['p1'] }, HOJE)).toEqual({ ok: false, erro: erroDeCampos('servico') })
    expect(validarFormaDoPedidoDeServico({ ...ok, data: '2026-12-05' }, HOJE)).toEqual({ ok: false, erro: ERRO_DATA_ANTIGA_DO_REGISTRO })
    expect(validarFormaDoPedidoDeServico({ ...ok, data: '2026-12-14' }, HOJE)).toEqual({ ok: false, erro: ERRO_DATA_FUTURA_DO_REGISTRO })
  })
})

describe('resolverItensDoServico', () => {
  const PLANOS = [{ id: 'p1', nome: 'Óleo e filtro' }, { id: 'p2', nome: 'Pneus' }]
  it('itens do plano viram planoIds (sem olhar maiúsculas e acentos)', () => {
    expect(resolverItensDoServico(['oleo E FILTRO', 'pneus'], PLANOS)).toEqual({ ok: true, valor: { planoIds: ['p1', 'p2'], avulso: null } })
  })
  it('um item fora da lista vira o avulso', () => {
    expect(resolverItensDoServico(['Óleo e filtro', 'Alinhamento'], PLANOS)).toEqual({ ok: true, valor: { planoIds: ['p1'], avulso: 'Alinhamento' } })
  })
  it('só avulso, com veículo sem plano', () => {
    expect(resolverItensDoServico(['Alinhamento'], [])).toEqual({ ok: true, valor: { planoIds: [], avulso: 'Alinhamento' } })
  })
  it('dois itens fora da lista são recusados', () => {
    expect(resolverItensDoServico(['Alinhamento', 'Balanceamento'], PLANOS)).toEqual({ ok: false, erro: ERRO_ITEM_FORA_DA_LISTA })
  })
})

describe('validarFormaDoPedidoDeVencimento', () => {
  const ok = { apelido: 'Carro', tipo: 'ipva', novaData: '2028-01-10', valor: 1200 }
  it('aceita tipo fixo sem nome', () => {
    expect(validarFormaDoPedidoDeVencimento(ok)).toEqual({ ok: true, valor: { apelido: 'Carro', tipo: 'ipva', nome: null, novaData: '2028-01-10', valor: 1200 } })
  })
  it('valor é opcional', () => {
    const sem = { apelido: 'Carro', tipo: 'ipva', novaData: '2028-01-10' }
    expect(validarFormaDoPedidoDeVencimento(sem)).toMatchObject({ ok: true, valor: { valor: null } })
  })
  it('tipo outro exige nome; nome em tipo fixo é recusado', () => {
    expect(validarFormaDoPedidoDeVencimento({ ...ok, tipo: 'outro', nome: ' Vistoria ' })).toMatchObject({ ok: true, valor: { tipo: 'outro', nome: 'Vistoria' } })
    expect(validarFormaDoPedidoDeVencimento({ ...ok, tipo: 'outro' }).ok).toBe(false)
    expect(validarFormaDoPedidoDeVencimento({ ...ok, tipo: 'outro', nome: 'x' }).ok).toBe(false)
    expect(validarFormaDoPedidoDeVencimento({ ...ok, nome: 'Vistoria' })).toEqual({ ok: false, erro: ERRO_NOME_SO_NO_OUTRO })
    expect(validarFormaDoPedidoDeVencimento({ ...ok, nome: '  ' })).toMatchObject({ ok: true, valor: { nome: null } })
  })
  it('CNH e tipo desconhecido são recusados', () => {
    for (const tipo of ['cnh', 'CNH', 'multa', '', null, undefined, 3]) expect(validarFormaDoPedidoDeVencimento({ ...ok, tipo })).toEqual({ ok: false, erro: ERRO_TIPO_DO_VENCIMENTO })
  })
  it('novaData: AAAA-MM-DD real, entre 1950 e 2100', () => {
    for (const novaData of [undefined, null, '10/01/2028', '2028-02-31', 20280110, '2101-01-01', '1949-12-31']) {
      expect(validarFormaDoPedidoDeVencimento({ ...ok, novaData })).toEqual({ ok: false, erro: ERRO_NOVA_DATA })
    }
  })
  it('recusa campo extra (contaId, vencimentoId, casaId)', () => {
    for (const extra of [{ contaId: 'c' }, { vencimentoId: 'v' }, { casaId: 'x' }]) {
      expect(validarFormaDoPedidoDeVencimento({ ...ok, ...extra })).toEqual({ ok: false, erro: erroDeCampos('vencimento') })
    }
  })
  it('valor só como número com centavos', () => {
    for (const valor of ['1200', 1200.999, 0, -1]) expect(validarFormaDoPedidoDeVencimento({ ...ok, valor }).ok).toBe(false)
  })
})

describe('resolverVencimentoDoPedido', () => {
  const VENC: VencimentoDoVeiculo[] = [
    { id: 'a', tipo: 'ipva', nome: null, venceEm: '2027-01-10', contaAberta: false },
    { id: 'b', tipo: 'outro', nome: 'Vistoria', venceEm: '2027-03-01', contaAberta: false },
    { id: 'c', tipo: 'seguro', nome: null, venceEm: '2027-06-01', contaAberta: true },
  ]
  it('acha o tipo fixo e confere a nova data', () => {
    expect(resolverVencimentoDoPedido({ tipo: 'ipva', nome: null, novaData: '2028-01-10' }, VENC)).toEqual({ ok: true, valor: VENC[0] })
  })
  it('acha o "outro" pelo nome, sem olhar maiúsculas e acentos', () => {
    expect(resolverVencimentoDoPedido({ tipo: 'outro', nome: 'vistoria', novaData: '2028-03-01' }, VENC)).toEqual({ ok: true, valor: VENC[1] })
    expect(resolverVencimentoDoPedido({ tipo: 'outro', nome: 'Extintor', novaData: '2028-03-01' }, VENC).ok).toBe(false)
  })
  it('vencimento que não existe pede cadastro no Levia', () => {
    const r = resolverVencimentoDoPedido({ tipo: 'licenciamento', nome: null, novaData: '2028-01-10' }, VENC)
    expect(r.ok === false && r.erro).toContain('Cadastre no Levia')
  })
  it('nova data igual ou anterior à atual é recusada, com a data atual na mensagem', () => {
    for (const novaData of ['2027-01-10', '2026-12-01']) {
      const r = resolverVencimentoDoPedido({ tipo: 'ipva', nome: null, novaData }, VENC)
      expect(r).toEqual({ ok: false, erro: 'A nova data tem de ser depois da atual (10/01/2027).' })
    }
  })
  it('conta a pagar aberta ligada: recusa, para não contar o pagamento duas vezes', () => {
    expect(resolverVencimentoDoPedido({ tipo: 'seguro', nome: null, novaData: '2028-06-01' }, VENC)).toEqual({ ok: false, erro: ERRO_CONTA_ABERTA })
  })
})

describe('tipoDoGastoDoPedido', () => {
  it('abastecimento é combustível; serviço é manutenção', () => {
    expect(tipoDoGastoDoPedido('abastecimento')).toBe('combustivel')
    expect(tipoDoGastoDoPedido('servico')).toBe('manutencao')
  })
  it('vencimento segue o tipo (outro vira "outros")', () => {
    expect(tipoDoGastoDoPedido('vencimento', 'ipva')).toBe('ipva')
    expect(tipoDoGastoDoPedido('vencimento', 'seguro')).toBe('seguro')
    expect(tipoDoGastoDoPedido('vencimento', 'licenciamento')).toBe('licenciamento')
    expect(tipoDoGastoDoPedido('vencimento', 'outro')).toBe('outros')
  })
  it('km não gera gasto', () => {
    expect(tipoDoGastoDoPedido('km')).toBeNull()
  })
})
