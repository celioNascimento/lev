// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { filtrarItens, ordenarItens } from './busca'
import { estimarForca, avaliarMestra } from './forca'
import { gerarSenha, inteiroAleatorio, OPCOES_PADRAO } from './gerador'
import { codificarChave, decodificarChave, limparChave } from './recuperacao'
import { enderecoDoSite, montarConteudo, validarEntradaItem, type ConteudoItem, type ItemAberto } from './tipos'

describe('chave de recuperação (formato)', () => {
  it('codifica 32 bytes em 52 letras em grupos de 4 e decodifica de volta', () => {
    const bytes = new Uint8Array(32).map((_, i) => (i * 37 + 11) % 256)
    const texto = codificarChave(bytes)
    expect(texto).toMatch(/^([0-9A-Z]{4}-){12}[0-9A-Z]{4}$/)
    expect([...decodificarChave(texto)!]).toEqual([...bytes])
  })

  it('aceita minúsculas, espaços e I/L/O no lugar de 1/0', () => {
    const bytes = new Uint8Array(32).fill(0)
    const texto = codificarChave(bytes) // só zeros
    expect(texto.replace(/-/g, '')).toBe('0'.repeat(52))
    expect(limparChave('oooo-iiii-llll')).toBe('000011111111')
    expect(decodificarChave('o'.repeat(52))).not.toBeNull()
  })

  it('recusa tamanho errado, letra inválida e fim adulterado', () => {
    expect(decodificarChave('ABCD')).toBeNull()
    expect(decodificarChave('U'.repeat(52))).toBeNull()
    const bytes = new Uint8Array(32).fill(7)
    const limpo = codificarChave(bytes).replace(/-/g, '')
    expect(decodificarChave(limpo.slice(0, 51) + (limpo[51] === '1' ? '2' : '1'))).toBeNull()
  })
})

describe('gerador de senha', () => {
  it('respeita o tamanho e garante uma de cada classe escolhida', () => {
    for (let i = 0; i < 50; i++) {
      const s = gerarSenha(OPCOES_PADRAO)
      expect(s).toHaveLength(20)
      expect(s).toMatch(/[a-z]/)
      expect(s).toMatch(/[A-Z]/)
      expect(s).toMatch(/[0-9]/)
      expect(s).toMatch(/[^a-zA-Z0-9]/)
      expect(s).not.toMatch(/[Il1O0o]/)
    }
  })

  it('só usa as classes escolhidas e limita o tamanho a 8..64', () => {
    const s = gerarSenha({ ...OPCOES_PADRAO, maiusculas: false, simbolos: false, tamanho: 500 })
    expect(s).toHaveLength(64)
    expect(s).toMatch(/^[a-z2-9]+$/)
    expect(gerarSenha({ ...OPCOES_PADRAO, tamanho: 1 })).toHaveLength(8)
  })

  it('sem nenhuma classe devolve vazio', () => {
    expect(gerarSenha({ ...OPCOES_PADRAO, minusculas: false, maiusculas: false, numeros: false, simbolos: false })).toBe('')
  })

  it('o sorteio é injetável (resultado determinístico) e o padrão não repete', () => {
    expect(gerarSenha({ ...OPCOES_PADRAO, tamanho: 8 }, () => 0)).toHaveLength(8)
    expect(gerarSenha(OPCOES_PADRAO)).not.toBe(gerarSenha(OPCOES_PADRAO))
  })

  it('inteiroAleatorio fica em [0, n) e cobre todos os valores', () => {
    const vistos = new Set<number>()
    for (let i = 0; i < 400; i++) {
      const v = inteiroAleatorio(5)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(5)
      vistos.add(v)
    }
    expect(vistos.size).toBe(5)
    expect(() => inteiroAleatorio(0)).toThrow()
  })
})

describe('força e mestra', () => {
  it('senhas comuns, curtas ou repetidas são fracas', () => {
    expect(estimarForca('').nivel).toBe(0)
    expect(estimarForca('password123456').nivel).toBe(0)
    expect(estimarForca('aaaaaaaaaaaa').nivel).toBe(0)
    expect(estimarForca('abcdefghijkl').nivel).toBe(0)
  })

  it('senha longa e variada é forte', () => {
    expect(estimarForca('Tx9#kQ2!vLm8@zRw4$Np').nivel).toBe(3)
  })

  it('a mestra exige 12+ caracteres, fora das comuns e com força mínima', () => {
    expect(avaliarMestra('curta').ok).toBe(false)
    expect(avaliarMestra('mudar123mudar123').ok).toBe(false)
    expect(avaliarMestra('aaaaaaaaaaaaaaaa').ok).toBe(false)
    expect(avaliarMestra('cavalo bateria grampo lua azul').ok).toBe(true)
  })
})

const conteudo = (c: Partial<ConteudoItem>): ConteudoItem => ({ tipo: 'senha', titulo: 'X', site: '', usuario: '', senha: 's1', nota: '', categoria: '', favorito: false, historico: [], criadoEm: 'a', atualizadoEm: 'a', ...c })
const aberto = (id: string, c: Partial<ConteudoItem>): ItemAberto => ({ id, casaId: '11111111-1111-4111-8111-111111111111', versao: 1, apagadoEm: null, conteudo: conteudo(c) })

describe('itens', () => {
  it('valida os campos e as mensagens', () => {
    expect(validarEntradaItem({ tipo: 'senha', titulo: '', senha: 'x' })).toMatchObject({ ok: false })
    expect(validarEntradaItem({ tipo: 'senha', titulo: 'Netflix', senha: '' })).toMatchObject({ ok: false })
    expect(validarEntradaItem({ tipo: 'nota', titulo: 'Wi-Fi', nota: ' ' })).toMatchObject({ ok: false })
    expect(validarEntradaItem({ tipo: 'senha', titulo: 'N', senha: 'x', categoria: 'Inventada' })).toMatchObject({ ok: false })
    expect(validarEntradaItem({ tipo: 'senha', titulo: 'N'.repeat(81), senha: 'x' })).toMatchObject({ ok: false })
    const ok = validarEntradaItem({ tipo: 'senha', titulo: ' Netflix ', senha: 'abc', categoria: 'Streaming', favorito: true })
    expect(ok).toMatchObject({ ok: true, item: { titulo: 'Netflix', senha: 'abc', categoria: 'Streaming', favorito: true } })
  })

  it('nota não guarda senha', () => {
    const r = validarEntradaItem({ tipo: 'nota', titulo: 'Wi-Fi', nota: 'PIN 0000 falso', senha: 'sobra' })
    expect(r).toMatchObject({ ok: true, item: { senha: '' } })
  })

  it('histórico: senha trocada vai para o histórico (máximo 5, a mais nova primeiro)', () => {
    let atual = montarConteudo({ tipo: 'senha', titulo: 'X', site: '', usuario: '', senha: 's0', nota: '', categoria: '', favorito: false }, null, 't0')
    for (let i = 1; i <= 7; i++) atual = montarConteudo({ ...atual, senha: `s${i}` }, atual, `t${i}`)
    expect(atual.senha).toBe('s7')
    expect(atual.historico.map((h) => h.senha)).toEqual(['s6', 's5', 's4', 's3', 's2'])
    expect(atual.criadoEm).toBe('t0')
    expect(atual.atualizadoEm).toBe('t7')
  })

  it('histórico: salvar sem mudar a senha não acrescenta nada', () => {
    const a = montarConteudo({ tipo: 'senha', titulo: 'X', site: '', usuario: '', senha: 's0', nota: '', categoria: '', favorito: false }, null, 't0')
    expect(montarConteudo({ ...a, titulo: 'Y' }, a, 't1').historico).toEqual([])
  })

  it('busca ignora acento e caixa, não olha a senha e filtra por categoria', () => {
    const itens = [aberto('1', { titulo: 'Banco Inter', usuario: 'célio', senha: 'segredo-x' }), aberto('2', { titulo: 'Netflix', categoria: 'Streaming', nota: 'plano premium' })]
    expect(filtrarItens(itens, 'CELIO').map((i) => i.id)).toEqual(['1'])
    expect(filtrarItens(itens, 'segredo')).toEqual([])
    expect(filtrarItens(itens, '', 'Streaming').map((i) => i.id)).toEqual(['2'])
    expect(filtrarItens(itens, 'premium').map((i) => i.id)).toEqual(['2'])
    expect(filtrarItens(itens, 'pr')).toEqual([])
    expect(filtrarItens(itens, '')).toHaveLength(2)
  })

  it('ordena favoritos primeiro, depois por nome', () => {
    const itens = [aberto('1', { titulo: 'Zeta' }), aberto('2', { titulo: 'Árvore' }), aberto('3', { titulo: 'Beta', favorito: true })]
    expect(ordenarItens(itens).map((i) => i.id)).toEqual(['3', '2', '1'])
  })
})

describe('endereço do site', () => {
  it('só abre http e https (sem esquema vira https)', () => {
    expect(enderecoDoSite('netflix.com')).toBe('https://netflix.com/')
    expect(enderecoDoSite('http://exemplo.com/entrar')).toBe('http://exemplo.com/entrar')
    expect(enderecoDoSite('localhost:3000')).toBe('https://localhost:3000/')
    expect(enderecoDoSite('javascript:alert(1)')).toBeNull()
    expect(enderecoDoSite('data:text/html,x')).toBeNull()
    expect(enderecoDoSite('ftp://x.com')).toBeNull()
    expect(enderecoDoSite('  ')).toBeNull()
  })
})
