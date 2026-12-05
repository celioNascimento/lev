import { describe, expect, it, vi } from 'vitest'
import { salvarNota, salvarApelidoBanco, apagarCategoria, corrigirCategoriaRenda, criarCategoriaRenda, renomearCategoriaRenda, apagarCategoriaRenda, contarSemelhantes, criarCategoria, renomearCategoria, corrigirCategoria, removerOrcamento, salvarConfigCartao, salvarConfigCartaoConta, salvarOrcamento, salvarRenda, type PersonalizacaoRepo } from './personalizacao'
import { rendaDoMes } from '@/lib/financas/validar'

const ID = '11111111-1111-4111-8111-111111111111'

function repoFalso(casa: string | null = 'casa-1', visivel = true, proprias: string[] = ['Padaria', 'Pet']) {
  const r: PersonalizacaoRepo = {
    obterCasaId: vi.fn(async () => casa),
    casaDoLancamento: vi.fn(async () => casa),
    listarDescricoes: vi.fn(async () => [
      { id: 'a', descricao: 'PADARIA SÃO JOÃO 01' }, { id: 'b', descricao: 'Padaria Sao Joao' }, { id: 'c', descricao: 'MERCADO' },
    ]),
    transacaoVisivel: vi.fn(async () => visivel),
    entradaVisivel: vi.fn(async () => visivel),
    salvarRegraTrecho: vi.fn(async () => {}), salvarRegraTransacao: vi.fn(async () => {}), apagarRegraTransacao: vi.fn(async () => {}),
    salvarRenda: vi.fn(async () => {}), salvarOrcamento: vi.fn(async () => {}), removerOrcamento: vi.fn(async () => {}), salvarConfigCartao: vi.fn(async () => {}), cartaoExiste: vi.fn(async () => true), salvarConfigCartaoConta: vi.fn(async () => {}),
    listarCategoriasProprias: vi.fn(async () => proprias), listarNomesBancos: vi.fn(async () => ['Nu Pagamentos S.A.', 'platinum']), salvarApelidoBanco: vi.fn(async () => {}), removerApelidoBanco: vi.fn(async () => {}), salvarNota: vi.fn(async () => {}), removerNota: vi.fn(async () => {}), criarCategoria: vi.fn(async () => {}), renomearCategoria: vi.fn(async () => {}), apagarCategoria: vi.fn(async () => {}),
    listarCategoriasRendaProprias: vi.fn(async () => proprias), criarCategoriaRenda: vi.fn(async () => {}), renomearCategoriaRenda: vi.fn(async () => {}), apagarCategoriaRenda: vi.fn(async () => {}),
  }
  return r
}

// Visão "Tudo": não há casa única (obterCasaId é null), mas o lançamento já pertence a uma casa, e é nela que se grava.
describe('em "Tudo": grava na casa do próprio lançamento', () => {
  function emTudo(visivel = true) {
    const r = repoFalso(null, visivel)
    r.casaDoLancamento = vi.fn(async () => (visivel ? 'casa-fam' : null))
    return r
  }
  it('categoria de gasto, só desta compra e para todas com o nome', async () => {
    const r = emTudo()
    expect(await corrigirCategoria(r, { transacaoId: ID, grupo: 'Padaria' })).toEqual({ ok: true, afetadas: 1 })
    expect(r.salvarRegraTransacao).toHaveBeenCalledWith('casa-fam', ID, 'Padaria', null)
    await corrigirCategoria(r, { transacaoId: ID, grupo: 'Padaria', trecho: 'padaria' })
    expect(r.salvarRegraTrecho).toHaveBeenCalledWith('casa-fam', 'padaria', 'Padaria', null)
  })
  it('categoria de renda (a conta compartilhada gera renda da Família)', async () => {
    const r = emTudo()
    expect((await corrigirCategoriaRenda(r, { transacaoId: ID, categoria: 'Salário' })).ok).toBe(true)
    expect(r.salvarRegraTransacao).toHaveBeenCalledWith('casa-fam', ID, 'Salário', null, 'renda')
  })
  it('nota', async () => {
    const r = emTudo()
    expect(await salvarNota(r, { transacaoId: ID, nota: 'Presente da mãe' })).toEqual({ ok: true })
    expect(r.salvarNota).toHaveBeenCalledWith('casa-fam', ID, 'Presente da mãe')
  })
  it('lançamento que a pessoa não enxerga não grava nada', async () => {
    const r = emTudo(false)
    expect((await corrigirCategoria(r, { transacaoId: ID, grupo: 'Padaria' })).ok).toBe(false)
    expect((await corrigirCategoriaRenda(r, { transacaoId: ID, categoria: 'Salário' })).ok).toBe(false)
    expect((await salvarNota(r, { transacaoId: ID, nota: 'x' })).ok).toBe(false)
    expect(r.salvarRegraTransacao).not.toHaveBeenCalled()
    expect(r.salvarNota).not.toHaveBeenCalled()
  })
})

describe('corrigirCategoria', () => {
  it('sem trecho: corrige só a compra', async () => {
    const r = repoFalso()
    expect(await corrigirCategoria(r, { transacaoId: ID, grupo: '  Padaria ' })).toEqual({ ok: true, afetadas: 1 })
    expect(r.salvarRegraTransacao).toHaveBeenCalledWith('casa-1', ID, 'Padaria', null)
    expect(r.salvarRegraTrecho).not.toHaveBeenCalled()
  })
  it('com subcategoria: grava junto, e vazia vira nula', async () => {
    const r = repoFalso()
    await corrigirCategoria(r, { transacaoId: ID, grupo: 'Casa e contas', sub: '  Condomínio ' })
    expect(r.salvarRegraTransacao).toHaveBeenCalledWith('casa-1', ID, 'Casa e contas', 'Condomínio')
    await corrigirCategoria(r, { transacaoId: ID, grupo: 'Casa e contas', sub: '   ' })
    expect(r.salvarRegraTransacao).toHaveBeenLastCalledWith('casa-1', ID, 'Casa e contas', null)
  })
  it('subcategoria grande demais é recusada sem gravar', async () => {
    const r = repoFalso()
    const res = await corrigirCategoria(r, { transacaoId: ID, grupo: 'Casa e contas', sub: 'x'.repeat(41) })
    expect(res.ok).toBe(false)
    expect(r.salvarRegraTransacao).not.toHaveBeenCalled()
  })
  it('com trecho: grava a regra normalizada, limpa a correção avulsa e conta as afetadas', async () => {
    const r = repoFalso()
    const res = await corrigirCategoria(r, { transacaoId: ID, grupo: 'Padaria', trecho: 'Padaria São João' })
    expect(res).toEqual({ ok: true, afetadas: 2 })
    expect(r.salvarRegraTrecho).toHaveBeenCalledWith('casa-1', 'padaria sao joao', 'Padaria', null)
    expect(r.apagarRegraTransacao).toHaveBeenCalledWith(ID)
  })
  it('recusa entradas inválidas sem gravar', async () => {
    const r = repoFalso()
    expect((await corrigirCategoria(r, { transacaoId: 'x', grupo: 'A' })).ok).toBe(false)
    expect((await corrigirCategoria(r, { transacaoId: ID, grupo: '   ' })).ok).toBe(false)
    expect((await corrigirCategoria(r, { transacaoId: ID, grupo: 'A'.repeat(41) })).ok).toBe(false)
    expect((await corrigirCategoria(r, { transacaoId: ID, grupo: 'A', trecho: 'a' })).ok).toBe(false)
    expect(r.casaDoLancamento).not.toHaveBeenCalled()
  })
  it('quem não é da casa (ou sem segundo fator) não grava nada', async () => {
    const r = repoFalso(null)
    const res = await corrigirCategoria(r, { transacaoId: ID, grupo: 'A' })
    expect(res.ok).toBe(false)
    expect(r.salvarRegraTransacao).not.toHaveBeenCalled()
  })
  it('falha do banco vira mensagem amigável, sem vazar detalhe', async () => {
    const r = repoFalso()
    r.salvarRegraTransacao = vi.fn(async () => { throw new Error('conexão com 10.0.0.1 recusada') })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await corrigirCategoria(r, { transacaoId: ID, grupo: 'A' })
    spy.mockRestore()
    expect(res).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
  })
})

describe('compra de outra casa', () => {
  it('não grava correção para compra que a pessoa não enxerga', async () => {
    const r = repoFalso('casa-1', false)
    const res = await corrigirCategoria(r, { transacaoId: ID, grupo: 'A' })
    expect(res).toEqual({ ok: false, erro: 'Compra não encontrada.' })
    expect(r.salvarRegraTransacao).not.toHaveBeenCalled()
    expect(r.salvarRegraTrecho).not.toHaveBeenCalled()
  })
})

describe('contarSemelhantes', () => {
  it('conta pelo trecho; sem acesso ou trecho curto, zero', async () => {
    expect(await contarSemelhantes(repoFalso(), 'padaria sao joao')).toBe(2)
    expect(await contarSemelhantes(repoFalso(null), 'padaria')).toBe(0)
    expect(await contarSemelhantes(repoFalso(), 'p')).toBe(0)
  })
})

describe('renda e orçamento', () => {
  it('renda aceita formato brasileiro e grava no primeiro dia do mês', async () => {
    const r = repoFalso()
    expect(await salvarRenda(r, { valor: 'R$ 8.500,50', desdeMes: '2026-11' })).toEqual({ ok: true })
    expect(r.salvarRenda).toHaveBeenCalledWith('casa-1', '2026-11-01', 8500.5)
  })
  it('renda recusa zero, negativo, absurdo e mês inválido', async () => {
    const r = repoFalso()
    for (const valor of [0, -5, 'abc', 99_000_000]) expect((await salvarRenda(r, { valor, desdeMes: '2026-11' })).ok).toBe(false)
    expect((await salvarRenda(r, { valor: 100, desdeMes: '2026-13' })).ok).toBe(false)
    expect(r.salvarRenda).not.toHaveBeenCalled()
  })
  it('orçamento: salva e remove', async () => {
    const r = repoFalso()
    expect(await salvarOrcamento(r, { grupo: 'Mercado', teto: '1.200' })).toEqual({ ok: true })
    expect(r.salvarOrcamento).toHaveBeenCalledWith('casa-1', 'Mercado', 1200)
    expect(await removerOrcamento(r, 'Mercado')).toEqual({ ok: true })
    expect(r.removerOrcamento).toHaveBeenCalledWith('casa-1', 'Mercado')
  })
})

describe('rendaDoMes', () => {
  const lista = [{ desde: '2026-06-01', valor: 7000 }, { desde: '2026-10-01', valor: 8000 }]
  it('usa a renda vigente no mês', () => {
    expect(rendaDoMes(lista, '2026-11')).toBe(8000)
    expect(rendaDoMes(lista, '2026-09')).toBe(7000)
    expect(rendaDoMes(lista, '2026-05')).toBeNull()
    expect(rendaDoMes([], '2026-11')).toBeNull()
  })
})

describe('salvarConfigCartao', () => {
  it('grava fechamento no último dia e vencimento no dia 7', async () => {
    const r = repoFalso()
    expect(await salvarConfigCartao(r, { fechamento: 'ultimo', vencimento: '7' })).toEqual({ ok: true })
    expect(r.salvarConfigCartao).toHaveBeenCalledWith('casa-1', { fechamento: null, vencimento: 7 }, 'compra')
  })
  it('aceita um dia de fechamento', async () => {
    const r = repoFalso()
    await salvarConfigCartao(r, { fechamento: 25, vencimento: 5 })
    expect(r.salvarConfigCartao).toHaveBeenCalledWith('casa-1', { fechamento: 25, vencimento: 5 }, 'compra')
  })
  it('guarda como contar a fatura (mês da compra ou do vencimento) e recusa outro valor', async () => {
    const r = repoFalso()
    await salvarConfigCartao(r, { fechamento: 'ultimo', vencimento: 7, contar: 'vencimento' })
    expect(r.salvarConfigCartao).toHaveBeenCalledWith('casa-1', { fechamento: null, vencimento: 7 }, 'vencimento')
    expect((await salvarConfigCartao(r, { fechamento: 'ultimo', vencimento: 7, contar: 'qualquer' })).ok).toBe(false)
  })
  it('recusa dias inválidos e quem não é da casa, sem gravar', async () => {
    const r = repoFalso()
    expect((await salvarConfigCartao(r, { fechamento: 'ultimo', vencimento: '40' })).ok).toBe(false)
    expect((await salvarConfigCartao(r, { fechamento: '0', vencimento: '7' })).ok).toBe(false)
    expect((await salvarConfigCartao(r, { fechamento: 'ultimo', vencimento: 'abc' })).ok).toBe(false)
    const fora = repoFalso(null)
    expect((await salvarConfigCartao(fora, { fechamento: 'ultimo', vencimento: 7 })).ok).toBe(false)
    expect(r.salvarConfigCartao).not.toHaveBeenCalled()
    expect(fora.salvarConfigCartao).not.toHaveBeenCalled()
  })
})

describe('categorias próprias', () => {
  it('cria uma categoria nova com o nome limpo', async () => {
    const r = repoFalso()
    expect(await criarCategoria(r, { nome: '  Academia  ' })).toEqual({ ok: true })
    expect(r.criarCategoria).toHaveBeenCalledWith('casa-1', 'Academia')
  })
  it('não cria nome que já existe (do Levia ou seu), sem diferenciar acento e maiúscula', async () => {
    const r = repoFalso()
    expect((await criarCategoria(r, { nome: 'mercado' })).ok).toBe(false)
    expect((await criarCategoria(r, { nome: 'PADARIA' })).ok).toBe(false)
    expect((await criarCategoria(r, { nome: 'Saude' })).ok).toBe(false)
    expect((await criarCategoria(r, { nome: '   ' })).ok).toBe(false)
    expect(r.criarCategoria).not.toHaveBeenCalled()
  })
  it('renomeia só categoria sua, sem colidir com outra', async () => {
    const r = repoFalso()
    expect(await renomearCategoria(r, { de: 'Padaria', para: 'Padaria e café' })).toEqual({ ok: true })
    expect(r.renomearCategoria).toHaveBeenCalledWith('casa-1', 'Padaria', 'Padaria e café')
    expect((await renomearCategoria(r, { de: 'Mercado', para: 'Feira' })).ok).toBe(false)
    expect((await renomearCategoria(r, { de: 'Padaria', para: 'Pet' })).ok).toBe(false)
    expect((await renomearCategoria(r, { de: 'Padaria', para: 'mercado' })).ok).toBe(false)
  })
  it('apaga só categoria sua e recusa quem não é da casa', async () => {
    const r = repoFalso()
    expect(await apagarCategoria(r, { nome: 'Pet' })).toEqual({ ok: true })
    expect(r.apagarCategoria).toHaveBeenCalledWith('casa-1', 'Pet')
    expect((await apagarCategoria(r, { nome: 'Mercado' })).ok).toBe(false)
    const fora = repoFalso(null)
    expect((await apagarCategoria(fora, { nome: 'Pet' })).ok).toBe(false)
    expect(fora.apagarCategoria).not.toHaveBeenCalled()
  })
})

describe('apelido do banco', () => {
  it('salva o nome curto, limpando os espaços', async () => {
    const r = repoFalso()
    expect(await salvarApelidoBanco(r, { original: 'Nu Pagamentos S.A.', apelido: '  Nubank  ' })).toEqual({ ok: true })
    expect(r.salvarApelidoBanco).toHaveBeenCalledWith('casa-1', 'Nu Pagamentos S.A.', 'Nubank')
  })
  it('apelido vazio volta ao nome original', async () => {
    const r = repoFalso()
    expect(await salvarApelidoBanco(r, { original: 'platinum', apelido: '   ' })).toEqual({ ok: true })
    expect(r.removerApelidoBanco).toHaveBeenCalledWith('casa-1', 'platinum')
    expect(r.salvarApelidoBanco).not.toHaveBeenCalled()
  })
  it('recusa banco que não existe, nome longo demais e quem não é da casa', async () => {
    const r = repoFalso()
    expect((await salvarApelidoBanco(r, { original: 'Outro', apelido: 'X' })).ok).toBe(false)
    expect((await salvarApelidoBanco(r, { original: 'platinum', apelido: 'a'.repeat(31) })).ok).toBe(false)
    expect((await salvarApelidoBanco(r, { original: '', apelido: 'X' })).ok).toBe(false)
    const fora = repoFalso(null)
    expect((await salvarApelidoBanco(fora, { original: 'platinum', apelido: 'Cartão' })).ok).toBe(false)
    expect(fora.salvarApelidoBanco).not.toHaveBeenCalled()
  })
})

describe('observação da compra', () => {
  const id = '11111111-1111-4111-8111-111111111111'
  it('salva a observação limpando os espaços', async () => {
    const r = repoFalso()
    expect(await salvarNota(r, { transacaoId: id, nota: '  celular da   Giselle ' })).toEqual({ ok: true })
    expect(r.salvarNota).toHaveBeenCalledWith('casa-1', id, 'celular da Giselle')
  })
  it('texto vazio apaga a observação', async () => {
    const r = repoFalso()
    expect(await salvarNota(r, { transacaoId: id, nota: '   ' })).toEqual({ ok: true })
    expect(r.removerNota).toHaveBeenCalledWith(id)
    expect(r.salvarNota).not.toHaveBeenCalled()
  })
  it('recusa nota longa, compra inválida ou invisível e quem não é da casa', async () => {
    const r = repoFalso()
    expect((await salvarNota(r, { transacaoId: id, nota: 'a'.repeat(201) })).ok).toBe(false)
    expect((await salvarNota(r, { transacaoId: 'x', nota: 'ok' })).ok).toBe(false)
    expect((await salvarNota(repoFalso('casa-1', false), { transacaoId: id, nota: 'ok' })).ok).toBe(false)
    const fora = repoFalso(null)
    expect((await salvarNota(fora, { transacaoId: id, nota: 'ok' })).ok).toBe(false)
    expect(fora.salvarNota).not.toHaveBeenCalled()
  })
})

describe('salvarConfigCartaoConta', () => {
  const CARTAO = '22222222-2222-4222-8222-222222222222'
  it('grava as datas de um cartão', async () => {
    const r = repoFalso()
    expect(await salvarConfigCartaoConta(r, { contaId: CARTAO, fechamento: '25', vencimento: '5' })).toEqual({ ok: true })
    expect(r.salvarConfigCartaoConta).toHaveBeenCalledWith('casa-1', CARTAO, { fechamento: 25, vencimento: 5 })
    expect(await salvarConfigCartaoConta(r, { contaId: CARTAO, fechamento: 'ultimo', vencimento: '10' })).toEqual({ ok: true })
    expect(r.salvarConfigCartaoConta).toHaveBeenLastCalledWith('casa-1', CARTAO, { fechamento: null, vencimento: 10 })
  })
  it('recusa cartão inválido ou inexistente, dia fora de 1 a 31 e falta de acesso', async () => {
    const r = repoFalso()
    expect((await salvarConfigCartaoConta(r, { contaId: 'x', fechamento: '25', vencimento: '5' })).ok).toBe(false)
    expect((await salvarConfigCartaoConta(r, { contaId: CARTAO, fechamento: '25', vencimento: '32' })).ok).toBe(false)
    expect((await salvarConfigCartaoConta(r, { contaId: CARTAO, fechamento: '0', vencimento: '5' })).ok).toBe(false)
    r.cartaoExiste = vi.fn(async () => false)
    expect((await salvarConfigCartaoConta(r, { contaId: CARTAO, fechamento: '25', vencimento: '5' })).ok).toBe(false)
    expect((await salvarConfigCartaoConta(repoFalso(null), { contaId: CARTAO, fechamento: '25', vencimento: '5' })).ok).toBe(false)
    expect(r.salvarConfigCartaoConta).not.toHaveBeenCalled()
  })
})


describe('categorias de renda', () => {
  describe('corrigirCategoriaRenda', () => {
    it('sem trecho: categoria só desta entrada, gravada como regra de renda', async () => {
      const r = repoFalso()
      expect(await corrigirCategoriaRenda(r, { transacaoId: ID, categoria: '  13º salário ' })).toEqual({ ok: true, afetadas: 1 })
      expect(r.salvarRegraTransacao).toHaveBeenCalledWith('casa-1', ID, '13º salário', null, 'renda')
      expect(r.salvarRegraTrecho).not.toHaveBeenCalled()
    })
    it('com trecho: regra por nome (o salário todo mês), limpa a avulsa e conta as parecidas', async () => {
      const r = repoFalso()
      const res = await corrigirCategoriaRenda(r, { transacaoId: ID, categoria: 'Salário', trecho: 'Padaria São João' })
      expect(res).toEqual({ ok: true, afetadas: 2 })
      expect(r.salvarRegraTrecho).toHaveBeenCalledWith('casa-1', 'padaria sao joao', 'Salário', null, 'renda')
      expect(r.apagarRegraTransacao).toHaveBeenCalledWith(ID)
    })
    it('só aceita entrada: gasto ou movimentação de outra casa é recusada sem gravar', async () => {
      const r = repoFalso('casa-1', false)
      expect(await corrigirCategoriaRenda(r, { transacaoId: ID, categoria: 'Salário' })).toEqual({ ok: false, erro: 'Entrada não encontrada.' })
      expect(r.salvarRegraTransacao).not.toHaveBeenCalled()
    })
    it('recusa entradas inválidas e "Sem categoria" sem gravar', async () => {
      const r = repoFalso()
      expect((await corrigirCategoriaRenda(r, { transacaoId: 'x', categoria: 'Salário' })).ok).toBe(false)
      expect((await corrigirCategoriaRenda(r, { transacaoId: ID, categoria: '' })).ok).toBe(false)
      expect(await corrigirCategoriaRenda(r, { transacaoId: ID, categoria: 'sem categoria' })).toEqual({ ok: false, erro: 'Escolha uma categoria de renda.' })
      expect((await corrigirCategoriaRenda(r, { transacaoId: ID, categoria: 'Salário', trecho: 'a' })).ok).toBe(false)
      expect(r.salvarRegraTransacao).not.toHaveBeenCalled()
      expect(r.salvarRegraTrecho).not.toHaveBeenCalled()
    })
    it('sem acesso à casa, nada é gravado', async () => {
      const r = repoFalso(null)
      expect((await corrigirCategoriaRenda(r, { transacaoId: ID, categoria: 'Salário' })).ok).toBe(false)
      expect(r.salvarRegraTransacao).not.toHaveBeenCalled()
    })
  })

  describe('criar, renomear e apagar', () => {
    it('cria uma categoria de renda nova', async () => {
      const r = repoFalso('casa-1', true, ['Projeto PQF'])
      expect(await criarCategoriaRenda(r, { nome: '  Aluguel recebido ' })).toEqual({ ok: true })
      expect(r.criarCategoriaRenda).toHaveBeenCalledWith('casa-1', 'Aluguel recebido')
    })
    it('recusa nome repetido, igual a uma sugerida ou a "Sem categoria" (sem diferenciar acento e maiúsculas)', async () => {
      const r = repoFalso('casa-1', true, ['Projeto PQF'])
      for (const nome of ['projeto pqf', 'SALARIO', '13º Salário', 'sem categoria']) {
        expect((await criarCategoriaRenda(r, { nome })).ok, nome).toBe(false)
      }
      expect(r.criarCategoriaRenda).not.toHaveBeenCalled()
    })
    it('o mesmo nome pode existir como categoria de gasto e de renda', async () => {
      const r = repoFalso('casa-1', true, ['Pet'])
      // "Pet" é só a lista de renda neste fake; um nome de gasto como "Mercado" não bloqueia criar renda "Mercado".
      expect((await criarCategoriaRenda(r, { nome: 'Mercado' })).ok).toBe(true)
    })
    it('renomeia só categoria de renda que a pessoa criou, e recusa nome que já existe', async () => {
      const r = repoFalso('casa-1', true, ['Projeto PQF', 'Aluguel'])
      expect(await renomearCategoriaRenda(r, { de: 'Projeto PQF', para: 'PQF' })).toEqual({ ok: true })
      expect(r.renomearCategoriaRenda).toHaveBeenCalledWith('casa-1', 'Projeto PQF', 'PQF')
      expect((await renomearCategoriaRenda(r, { de: 'Salário', para: 'Outro' })).ok).toBe(false)
      expect((await renomearCategoriaRenda(r, { de: 'Projeto PQF', para: 'aluguel' })).ok).toBe(false)
      expect((await renomearCategoriaRenda(r, { de: 'Projeto PQF', para: 'Férias' })).ok).toBe(false)
    })
    it('apaga só categoria de renda que a pessoa criou', async () => {
      const r = repoFalso('casa-1', true, ['Projeto PQF'])
      expect(await apagarCategoriaRenda(r, { nome: 'Projeto PQF' })).toEqual({ ok: true })
      expect(r.apagarCategoriaRenda).toHaveBeenCalledWith('casa-1', 'Projeto PQF')
      expect((await apagarCategoriaRenda(r, { nome: 'Salário' })).ok).toBe(false)
    })
    it('sem acesso à casa, nada é gravado', async () => {
      const r = repoFalso(null)
      expect((await criarCategoriaRenda(r, { nome: 'X' })).ok).toBe(false)
      expect(r.criarCategoriaRenda).not.toHaveBeenCalled()
    })
  })
})
