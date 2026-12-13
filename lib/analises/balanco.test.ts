import { describe, expect, it } from 'vitest'
import { montarAnalise, type EntradaDaAnalise } from './analise'
import { TAG_DO_BALANCO, TITULO_DO_BALANCO, URL_DO_BALANCO, avisoDoBalanco, chaveDoBalanco } from './balanco'

const f = (grupo: string, total: number) => ({ grupo, sub: null, total })
const base: EntradaDaAnalise = {
  hoje: '2026-12-13',
  tetos: [],
  atual: [f('Mercado', 720), f('Lazer', 80)],
  anterior: [f('Mercado', 600), f('Lazer', 400)],
  contas: [
    { nome: 'Luz', valor: 100, vencimento: '2026-12-10', situacao: 'atrasada' },
    { nome: 'Água', valor: 80.5, vencimento: '2026-12-15', situacao: 'a-vencer' },
  ],
  agenda: [{ tipo: 'compromisso', titulo: 'Jantar de aniversário de casamento', dia: '2026-12-14', hora: '20:00' }],
  sobraDoMes: 300,
}

describe('avisoDoBalanco', () => {
  it('com "Mostrar valores": gasto, sobra, atenção e semana', () => {
    const a = avisoDoBalanco(montarAnalise(base), true)
    expect(a.titulo).toBe(TITULO_DO_BALANCO)
    expect(a.url).toBe(URL_DO_BALANCO)
    expect(a.tag).toBe(TAG_DO_BALANCO)
    expect(a.corpo).toBe('Gasto do mês: R$ 800,00, 20% a menos que em novembro. Sobra do mês: R$ 300,00. 1 ponto pede atenção (1 urgente). Próximos 7 dias: 1 conta a pagar e 1 compromisso ou tarefa.')
  })
  it('sem "Mostrar valores": nenhum valor em reais, só percentual e contagem', () => {
    const a = avisoDoBalanco(montarAnalise(base), false)
    expect(a.corpo).not.toMatch(/R\$/)
    expect(a.corpo).toBe('Gasto 20% a menos que em novembro. 1 ponto pede atenção (1 urgente). Próximos 7 dias: 1 conta a pagar e 1 compromisso ou tarefa.')
  })
  it('sobra negativa: com valores diz quanto falta; sem valores só diz que está negativa', () => {
    const neg = montarAnalise({ ...base, sobraDoMes: -50 })
    expect(avisoDoBalanco(neg, true).corpo).toContain('Faltam R$ 50,00 para fechar o mês.')
    const sem = avisoDoBalanco(neg, false).corpo
    expect(sem).toContain('A sobra do mês está negativa.')
    expect(sem).not.toMatch(/R\$/)
  })
  it('nunca leva título de compromisso, nome de conta nem de categoria', () => {
    for (const valores of [true, false]) {
      const corpo = avisoDoBalanco(montarAnalise(base), valores).corpo
      for (const proibido of ['Jantar', 'casamento', 'Luz', 'Água', 'Mercado', 'Lazer']) expect(corpo).not.toContain(proibido)
    }
  })
  it('plural de pontos e de urgentes', () => {
    const muitos = montarAnalise({ ...base, contas: [{ nome: 'A', valor: 1, vencimento: '2026-12-10', situacao: 'atrasada' }, { nome: 'B', valor: 1, vencimento: '2026-12-13', situacao: 'vence-hoje' }] })
    expect(avisoDoBalanco(muitos, false).corpo).toContain('2 pontos pedem atenção (2 urgentes).')
  })
  it('semana calma: sem atenção e com os 7 dias livres', () => {
    const calma = montarAnalise({ ...base, contas: [], agenda: [], sobraDoMes: 0, atual: [f('Mercado', 100)], anterior: [f('Mercado', 100)] })
    expect(avisoDoBalanco(calma, true).corpo).toBe('Gasto do mês: R$ 100,00. Nada pedindo atenção. Próximos 7 dias livres.')
  })
  it('sem gasto nenhum e sem sobra: só atenção e semana', () => {
    const zero = montarAnalise({ ...base, atual: [], anterior: [], contas: [], agenda: [], sobraDoMes: null })
    expect(avisoDoBalanco(zero, true).corpo).toBe('Nada pedindo atenção. Próximos 7 dias livres.')
  })
  it('a chave é uma por domingo e cabe nos 120 caracteres da tabela', () => {
    expect(chaveDoBalanco('2026-12-13')).toBe('balanco:2026-12-13')
    expect(chaveDoBalanco('2026-12-13').length).toBeLessThan(120)
    expect(chaveDoBalanco('2026-12-13')).not.toBe(chaveDoBalanco('2026-12-20'))
  })
})
