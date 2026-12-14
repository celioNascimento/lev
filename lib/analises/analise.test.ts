import { describe, expect, it } from 'vitest'
import { alertasDeRitmo, barrasDeTeto, causaDoMesNegativo, agendaDaAnalise, comparativoDeGastos, contasDaAnalise, diaDaComparacao, diasNoMes, fraseDoTopo, frasesProntas, montarAnalise, pontosDeAtencao, proximosDias, resumirAnalise, rotuloDoDia, tetosDaAnalise, type ContaDaAnalise, type EntradaDaAnalise } from './analise'

const f = (grupo: string, total: number, sub: string | null = null) => ({ grupo, sub, total })
const conta = (o: Partial<ContaDaAnalise>): ContaDaAnalise => ({ nome: 'Luz', valor: 100, vencimento: '2026-12-15', situacao: 'a-vencer', ...o })
const base: EntradaDaAnalise = { hoje: '2026-12-13', tetos: [], atual: [], anterior: [], contas: [], agenda: [], sobraDoMes: 0 }

describe('datas da comparação', () => {
  it('compara até o mesmo dia do mês anterior', () => {
    expect(diaDaComparacao('2026-12-13')).toEqual({ mes: '2026-12', mesAnterior: '2026-11', ateODia: 13, ateODiaAnterior: 13 })
  })
  it('limita ao tamanho do mês anterior (31/03 compara com 28/02, o mês inteiro)', () => {
    expect(diaDaComparacao('2026-03-31')).toMatchObject({ mesAnterior: '2026-02', ateODia: 31, ateODiaAnterior: 28 })
    expect(diaDaComparacao('2026-01-31')).toMatchObject({ mesAnterior: '2025-12', ateODiaAnterior: 31 })
  })
  it('conta os dias do mês, com bissexto', () => {
    expect(diasNoMes('2028-02')).toBe(29)
    expect(diasNoMes('2026-02')).toBe(28)
    expect(diasNoMes('2026-12')).toBe(31)
  })
})

describe('pontos de atenção', () => {
  it('teto: abaixo de 80% não avisa; de 80% a 100% é "perto"; acima é "passou" e urgente', () => {
    const p = pontosDeAtencao({
      tetos: [
        { grupo: 'Lazer', sub: null, teto: 1000, gasto: 799 },
        { grupo: 'Mercado', sub: null, teto: 1000, gasto: 800 },
        { grupo: 'Casa', sub: null, teto: 1000, gasto: 1000 },
        { grupo: 'Carro', sub: null, teto: 1000, gasto: 1200.5 },
      ],
      contas: [],
      sobraDoMes: null,
    })
    expect(p.map((x) => [x.titulo, x.urgente])).toEqual([
      ['Carro: passou do teto', true],
      ['Mercado: perto do teto', false],
      ['Casa: perto do teto', false],
    ])
    expect(p[0].detalhe).toBe('Gastou R$ 1.200,50 de R$ 1.000,00 (120%): R$ 200,50 acima.')
    expect(p[1].detalhe).toContain('restam R$ 200,00')
  })
  it('teto de subcategoria mostra categoria › sub; teto zero é ignorado', () => {
    const p = pontosDeAtencao({ tetos: [{ grupo: 'Mercado', sub: 'Padaria', teto: 100, gasto: 150 }, { grupo: 'X', sub: null, teto: 0, gasto: 10 }], contas: [], sobraDoMes: null })
    expect(p).toHaveLength(1)
    expect(p[0].titulo).toBe('Mercado › Padaria: passou do teto')
  })
  it('conta atrasada e que vence hoje são urgentes; as outras situações não entram', () => {
    const p = pontosDeAtencao({
      tetos: [],
      contas: [conta({ nome: 'Luz', situacao: 'atrasada', vencimento: '2026-12-10' }), conta({ nome: 'Água', situacao: 'vence-hoje', vencimento: '2026-12-13' }), conta({ nome: 'Net', situacao: 'vence-em-breve' }), conta({ nome: 'Gás', situacao: 'paga' }), conta({ nome: 'Cartão', situacao: 'no-cartao' })],
      sobraDoMes: null,
    })
    expect(p.map((x) => x.titulo)).toEqual(['Luz: atrasada', 'Água: vence hoje'])
    expect(p[0].detalhe).toBe('R$ 100,00, vencimento 10/12.')
  })
  it('sobra negativa vem primeiro; sobra zero ou positiva não avisa', () => {
    const p = pontosDeAtencao({ tetos: [{ grupo: 'Lazer', sub: null, teto: 100, gasto: 200 }], contas: [conta({ situacao: 'atrasada' })], sobraDoMes: -250 })
    expect(p.map((x) => x.tipo)).toEqual(['sobra', 'conta', 'teto'])
    expect(p[0].detalhe).toBe('Faltam R$ 250,00 para fechar o mês.')
    expect(pontosDeAtencao({ tetos: [], contas: [], sobraDoMes: 0 })).toEqual([])
    expect(pontosDeAtencao({ tetos: [], contas: [], sobraDoMes: 10 })).toEqual([])
  })
})

describe('comparativo', () => {
  it('soma as subcategorias por categoria e ordena pela maior diferença em reais', () => {
    const c = comparativoDeGastos([f('Mercado', 600), f('Mercado', 100, 'Padaria'), f('Lazer', 100)], [f('Mercado', 500), f('Lazer', 300)])
    expect(c.map((l) => l.grupo)).toEqual(['Lazer', 'Mercado'])
    expect(c[0]).toEqual({ grupo: 'Lazer', atual: 100, anterior: 300, diferenca: -200, variacaoPercentual: -66.7, subs: [] })
    expect(c[1]).toEqual({
      grupo: 'Mercado', atual: 700, anterior: 500, diferenca: 200, variacaoPercentual: 40,
      subs: [
        { sub: 'Padaria', atual: 100, anterior: 0, diferenca: 100 },
        { sub: 'Sem subcategoria', atual: 600, anterior: 500, diferenca: 100 },
      ],
    })
  })
  it('categoria nova não tem percentual (divisão por zero); categoria que sumiu mostra -100%', () => {
    const c = comparativoDeGastos([f('Viagem', 300)], [f('Escola', 200)])
    expect(c.find((l) => l.grupo === 'Viagem')).toMatchObject({ anterior: 0, variacaoPercentual: null, diferenca: 300 })
    expect(c.find((l) => l.grupo === 'Escola')).toMatchObject({ atual: 0, variacaoPercentual: -100 })
  })
  it('sem gasto nos dois lados não gera linha; limita o tamanho da lista', () => {
    expect(comparativoDeGastos([], [])).toEqual([])
    const muitos = Array.from({ length: 30 }, (_, i) => f(`C${i}`, 10 + i))
    expect(comparativoDeGastos(muitos, [])).toHaveLength(12)
  })
})

describe('comparativo: subcategorias', () => {
  it('abre as subcategorias, soma o que não tem sub em "Sem subcategoria" e ordena pela maior diferença', () => {
    const c = comparativoDeGastos([f('Mercado', 500), f('Mercado', 150, 'Padaria'), f('Mercado', 50, 'Feira')], [f('Mercado', 300), f('Mercado', 100, 'Padaria')])
    expect(c[0].subs).toEqual([
      { sub: 'Sem subcategoria', atual: 500, anterior: 300, diferenca: 200 },
      { sub: 'Feira', atual: 50, anterior: 0, diferenca: 50 },
      { sub: 'Padaria', atual: 150, anterior: 100, diferenca: 50 },
    ])
    // A soma das subs é o total da categoria.
    expect(c[0].subs.reduce((t, x) => t + x.atual, 0)).toBe(c[0].atual)
  })
  it('categoria sem nenhuma subcategoria nomeada não tem o que abrir', () => {
    expect(comparativoDeGastos([f('Lazer', 100)], [f('Lazer', 50)])[0].subs).toEqual([])
  })
})

describe('resumo e frase do topo', () => {
  it('resume sobra, gasto contra o mês anterior e a contagem de pontos', () => {
    const a = montarAnalise({ ...base, sobraDoMes: 120, atual: [f('Mercado', 720), f('Lazer', 80)], anterior: [f('Mercado', 600), f('Lazer', 400)], contas: [conta({ situacao: 'atrasada' })], tetos: [{ grupo: 'Mercado', sub: null, teto: 800, gasto: 720 }] })
    expect(a.resumo).toEqual({ sobraDoMes: 120, gastoAtual: 800, gastoAnterior: 1000, variacaoPercentual: -20, pontos: 2, urgentes: 1 })
  })
  it('sem gasto no mês anterior não há percentual', () => {
    expect(resumirAnalise({ atual: [f('X', 10)], anterior: [], sobraDoMes: null }, []).variacaoPercentual).toBeNull()
  })
  it('a frase do topo é o ponto urgente; sem urgência, a primeira frase pronta', () => {
    const urgente = montarAnalise({ ...base, contas: [conta({ nome: 'Luz', situacao: 'atrasada', vencimento: '2026-12-10' })] })
    expect(fraseDoTopo(urgente)).toBe('Luz: atrasada. R$ 100,00, vencimento 10/12.')
    const calmo = montarAnalise({ ...base, atual: [f('Mercado', 720)], anterior: [f('Mercado', 600)] })
    expect(fraseDoTopo(calmo)).toBe('Mercado: 20% a mais que em novembro (até o dia 13), R$ 120,00 a mais.')
    expect(fraseDoTopo({ atencao: [], frases: [] })).toBe('')
  })
  it('só ponto não urgente (perto do teto) não vira frase do topo', () => {
    const a = montarAnalise({ ...base, tetos: [{ grupo: 'Mercado', sub: null, teto: 1000, gasto: 850 }] })
    expect(a.atencao).toHaveLength(1)
    expect(fraseDoTopo(a)).toBe(a.frases[0])
  })
})

describe('rotuloDoDia', () => {
  it('Hoje, Amanhã e dia da semana com data', () => {
    expect(rotuloDoDia('2026-12-13', '2026-12-13')).toBe('Hoje')
    expect(rotuloDoDia('2026-12-14', '2026-12-13')).toBe('Amanhã')
    expect(rotuloDoDia('2026-12-15', '2026-12-13')).toBe('ter 15/12')
    expect(rotuloDoDia('2026-12-19', '2026-12-13')).toBe('sáb 19/12')
    expect(rotuloDoDia('2026-12-20', '2026-12-13')).toBe('dom 20/12')
  })
  it('Amanhã atravessa a virada do mês e do ano', () => {
    expect(rotuloDoDia('2027-01-01', '2026-12-31')).toBe('Amanhã')
  })
})

describe('próximos dias', () => {
  it('junta contas, compromissos e tarefas dos próximos 7 dias, em ordem de dia e hora', () => {
    const p = proximosDias({
      hoje: '2026-12-13',
      contas: [conta({ nome: 'Luz', vencimento: '2026-12-15' }), conta({ nome: 'Velha', vencimento: '2026-12-01', situacao: 'atrasada' }), conta({ nome: 'Longe', vencimento: '2026-12-21' }), conta({ nome: 'Paga', situacao: 'paga' }), conta({ nome: 'NoCartao', situacao: 'no-cartao' })],
      agenda: [
        { tipo: 'compromisso', titulo: 'Dentista', dia: '2026-12-15', hora: '09:00' },
        { tipo: 'compromisso', titulo: 'Hoje cedo', dia: '2026-12-13', hora: '08:00' },
        { tipo: 'tarefa', titulo: 'Entregar', dia: '2026-12-20', hora: null },
        { tipo: 'compra', titulo: 'Leite', dia: null, hora: null },
        { tipo: 'compromisso', titulo: 'Fora', dia: '2026-12-21', hora: null },
      ],
    })
    expect(p.map((x) => x.titulo)).toEqual(['Hoje cedo', 'Dentista', 'Luz', 'Entregar'])
    expect(p.find((x) => x.titulo === 'Luz')).toMatchObject({ tipo: 'conta', detalhe: 'R$ 100,00' })
  })
  it('o dia de hoje e o 7º dia entram; atrasada fica só em atenção', () => {
    const p = proximosDias({ hoje: '2026-12-13', contas: [conta({ nome: 'Hoje', vencimento: '2026-12-13', situacao: 'vence-hoje' }), conta({ nome: 'Sétimo', vencimento: '2026-12-20' })], agenda: [] })
    expect(p.map((x) => x.titulo)).toEqual(['Hoje', 'Sétimo'])
  })
})

describe('frases', () => {
  it('só frase de variação relevante (>= 20% e >= R$ 50)', () => {
    const c = comparativoDeGastos([f('Mercado', 720), f('Lazer', 110), f('Casa', 1010)], [f('Mercado', 600), f('Lazer', 100), f('Casa', 1000)])
    const frases = frasesProntas(c, [], '2026-11', 13)
    expect(frases[0]).toBe('Mercado: 20% a mais que em novembro (até o dia 13), R$ 120,00 a mais.')
    expect(frases.some((x) => x.startsWith('Lazer') || x.startsWith('Casa'))).toBe(false)
  })
  it('queda relevante diz "a menos"; categoria nova tem frase própria', () => {
    const c = comparativoDeGastos([f('Viagem', 300), f('Lazer', 100)], [f('Lazer', 400)])
    const frases = frasesProntas(c, [], '2026-11', 13)
    expect(frases).toContain('Lazer: 75% a menos que em novembro (até o dia 13), R$ 300,00 a menos.')
    expect(frases).toContain('Viagem: R$ 300,00 neste mês e nada em novembro (até o dia 13).')
  })
  it('a última frase resume os próximos dias, no singular e no plural', () => {
    const um = [{ id: 'a', tipo: 'conta' as const, titulo: 'Luz', dia: '2026-12-15', hora: null, detalhe: null }]
    expect(frasesProntas([], um, '2026-11', 13).at(-1)).toBe('Nos próximos 7 dias: 1 conta a pagar.')
    const mais = [...um, { id: 'b', tipo: 'conta' as const, titulo: 'Água', dia: '2026-12-16', hora: null, detalhe: null }, { id: 'c', tipo: 'compromisso' as const, titulo: 'X', dia: '2026-12-16', hora: null, detalhe: null }]
    expect(frasesProntas([], mais, '2026-11', 13).at(-1)).toBe('Nos próximos 7 dias: 2 contas a pagar e 1 compromisso ou tarefa.')
    expect(frasesProntas([], [], '2026-11', 13)).toEqual(['Nada a pagar nem compromissos nos próximos 7 dias.'])
  })
})

describe('montarAnalise', () => {
  it('junta as quatro partes e diz até que dia comparou', () => {
    const a = montarAnalise({ ...base, atual: [f('Mercado', 720)], anterior: [f('Mercado', 600)], tetos: [{ grupo: 'Mercado', sub: null, teto: 800, gasto: 720 }], contas: [conta({ situacao: 'atrasada' })] })
    expect(a).toMatchObject({ hoje: '2026-12-13', mes: '2026-12', mesAnterior: '2026-11', ateODia: 13 })
    expect(a.atencao.map((x) => x.tipo)).toEqual(['conta', 'teto'])
    expect(a.comparativo).toHaveLength(1)
    expect(a.frases.length).toBeGreaterThan(0)
  })
  it('sem dado nenhum devolve listas vazias e uma frase de calma', () => {
    const a = montarAnalise(base)
    expect(a.atencao).toEqual([])
    expect(a.comparativo).toEqual([])
    expect(a.proximosDias).toEqual([])
    expect(a.frases).toEqual(['Nada a pagar nem compromissos nos próximos 7 dias.'])
  })
})

describe('leitura das respostas filtradas', () => {
  it('descarta linha fora do formato e campo de tipo errado', () => {
    expect(contasDaAnalise([{ nome: 'Luz', valor: 10, vencimento: '2026-12-15', situacao: 'atrasada' }, { nome: 'X', valor: '10', vencimento: '2026-12-15', situacao: 'atrasada' }, { nome: 'Y', valor: 1, vencimento: 'amanhã', situacao: 'paga' }, { nome: 'Z', valor: 1, vencimento: '2026-12-15', situacao: 'sei-la' }])).toHaveLength(1)
    expect(agendaDaAnalise([{ tipo: 'compromisso', titulo: 'A', dia: '2026-12-15', hora: '10:00' }, { tipo: 'outro', titulo: 'B' }, { tipo: 'compra', titulo: 'Leite', dia: null }])).toEqual([
      { tipo: 'compromisso', titulo: 'A', dia: '2026-12-15', hora: '10:00' },
      { tipo: 'compra', titulo: 'Leite', dia: null, hora: null },
    ])
    expect(tetosDaAnalise([{ grupo: 'A', sub: null, teto: 1, gasto: 2 }, { grupo: 'B', teto: '1', gasto: 2 }])).toEqual([{ grupo: 'A', sub: null, teto: 1, gasto: 2 }])
  })
})

describe('solução: causa do mês negativo', () => {
  const caixa = { entrou: 20.74, saiu: 3138.66, fatura: 1528.12, faturaAberta: true }
  const e = { hoje: '2026-12-14', sobraDoMes: -4646.04, caixa, entrouNoMesAnterior: 8200 }
  const comp = comparativoDeGastos([f('Mercado', 900)], [f('Mercado', 500)])

  it('explica com a renda que não entrou, a fatura e a categoria que subiu, a renda primeiro', () => {
    const s = causaDoMesNegativo(e, comp)
    expect(s).not.toBeNull()
    expect(s?.valor).toBe(4646.04)
    expect(s?.urgente).toBe(true)
    expect(s?.titulo).toContain('dezembro')
    expect(s?.causas.map((c) => c.rotulo)).toEqual(['A renda ainda não entrou', 'A fatura do cartão pesa', 'Mercado subiu'])
    expect(s?.causas[0].valor).toBe(8179.26)
    expect(s?.acao).toEqual({ texto: 'Conferir a renda do mês', destino: 'renda' })
  })
  it('sem a renda atrasada, a ação segue a maior causa', () => {
    const s = causaDoMesNegativo({ ...e, caixa: { ...caixa, entrou: 7000 }, entrouNoMesAnterior: 8200 }, [])
    expect(s?.causas.map((c) => c.rotulo)).toEqual(['A fatura do cartão pesa'])
    expect(s?.acao.destino).toBe('cartao')
  })
  it('não aparece com a sobra positiva, sem caixa ou sem nenhuma causa clara', () => {
    expect(causaDoMesNegativo({ ...e, sobraDoMes: 10 }, comp)).toBeNull()
    expect(causaDoMesNegativo({ ...e, sobraDoMes: null }, comp)).toBeNull()
    expect(causaDoMesNegativo({ hoje: e.hoje, sobraDoMes: -5 }, comp)).toBeNull()
    expect(causaDoMesNegativo({ ...e, caixa: { ...caixa, entrou: 7000, fatura: 0 } }, [])).toBeNull()
  })
  it('fatura já paga é dita como paga, não como em aberto', () => {
    const s = causaDoMesNegativo({ ...e, caixa: { ...caixa, entrou: 7000, faturaAberta: false } }, [])
    expect(s?.causas[0].rotulo).toBe('A fatura do cartão já foi paga')
  })
  it('chega no resumo e na análise montada', () => {
    const a = montarAnalise({ ...base, hoje: '2026-12-14', sobraDoMes: -100, caixa: { entrou: 0, saiu: 100, fatura: 0, faturaAberta: false }, entrouNoMesAnterior: 5000 })
    expect(a.solucoes[0]?.tipo).toBe('causa')
  })
})

describe('solução: alerta de ritmo', () => {
  it('avisa o dia em que o teto passa de 100% no ritmo de agora', () => {
    // 14 dias, R$ 700 gastos: R$ 50 por dia; teto 900 chega no dia 18.
    const [s] = alertasDeRitmo({ hoje: '2026-12-14', tetos: [{ grupo: 'Mercado', sub: null, teto: 900, gasto: 700 }] })
    expect(s.titulo).toBe('Mercado: no ritmo atual passa do teto por volta do dia 18')
    expect(s.valor).toBe(650)
    expect(s.urgente).toBe(false)
    expect(s.acao.destino).toBe('orcamentos')
  })
  it('fica urgente quando faltam poucos dias, e mostra Categoria › Sub', () => {
    const [s] = alertasDeRitmo({ hoje: '2026-12-14', tetos: [{ grupo: 'Comer fora', sub: 'Delivery', teto: 300, gasto: 280 }] })
    expect(s.titulo).toContain('Comer fora › Delivery')
    expect(s.urgente).toBe(true)
  })
  it('ignora o que já passou, o que não passa no mês e o começo do mês', () => {
    const tetos = [{ grupo: 'A', sub: null, teto: 100, gasto: 120 }, { grupo: 'B', sub: null, teto: 5000, gasto: 700 }, { grupo: 'C', sub: null, teto: 0, gasto: 10 }, { grupo: 'D', sub: null, teto: 100, gasto: 0 }]
    expect(alertasDeRitmo({ hoje: '2026-12-14', tetos })).toEqual([])
    expect(alertasDeRitmo({ hoje: '2026-12-05', tetos: [{ grupo: 'Mercado', sub: null, teto: 900, gasto: 700 }] })).toEqual([])
  })
  it('mostra no máximo 3, o mais próximo primeiro', () => {
    const tetos = ['A', 'B', 'C', 'D'].map((g, i) => ({ grupo: g, sub: null, teto: 900 + i * 100, gasto: 700 }))
    const r = alertasDeRitmo({ hoje: '2026-12-14', tetos })
    expect(r.map((x) => x.titulo.slice(0, 1))).toEqual(['A', 'B', 'C'])
  })
})

describe('barras de teto', () => {
  const t = (grupo: string, teto: number, gasto: number, sub: string | null = null) => ({ grupo, sub, teto, gasto })
  it('só de 80% para cima, a mais cheia primeiro, no máximo 3', () => {
    const b = barrasDeTeto([t('Lazer', 1000, 799), t('Mercado', 1000, 800), t('Casa', 1000, 1000), t('Carro', 1000, 1280), t('Saúde', 1000, 900), t('Pets', 1000, 850)])
    expect(b.map((x) => [x.nome, x.percentual])).toEqual([['Carro', 128], ['Casa', 100], ['Saúde', 90]])
  })
  it('leva o nome com a subcategoria, ignora teto zerado e fica vazia sem nada no limite', () => {
    expect(barrasDeTeto([t('Casa', 300, 280, 'Serviços'), t('Lazer', 0, 50)])).toEqual([{ id: 'Casa:Serviços', nome: 'Casa › Serviços', gasto: 280, teto: 300, percentual: 93 }])
    expect(barrasDeTeto([t('Lazer', 1000, 100)])).toEqual([])
  })
  it('a análise montada leva as barras (só na tela)', () => {
    expect(montarAnalise({ ...base, tetos: [t('Mercado', 800, 900)] }).barras).toHaveLength(1)
  })
})
