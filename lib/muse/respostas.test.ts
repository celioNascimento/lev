import { describe, expect, it } from 'vitest'
import type { ContaAPagar, PagamentoConta } from '@/lib/financas/contas-a-pagar'
import type { Compromisso, Convite } from '@/lib/quadro/agenda'
import { CAMPOS_DO_MUSE } from './lista-branca'
import type { ResumoCaixa } from '@/lib/financas/caixa'
import type { Lembrete } from '@/lib/quadro/lembretes'
import { agendaParaOMuse, atencaoParaOMuse, contasParaOMuse, diasPedidos, mesParaOMuse, mesPedidoValido } from './respostas'

const conta = (o: Partial<ContaAPagar> & { id: string }): ContaAPagar => ({ nome: 'Luz', grupo: 'Casa', sub: null, recorrencia: 'mensal', dia: 10, mes: null, dataAvulsa: null, valorEstimado: 100, inicio: '2026-01', fim: null, noCartao: false, transacaoOrigemId: null, ...o })

describe('parâmetros', () => {
  it('mês AAAA-MM', () => {
    expect(mesPedidoValido('2026-12')).toBe(true)
    for (const r of ['2026-13', '2026-00', '26-12', '2026-1', '', null, 5, '2026-12-01']) expect(mesPedidoValido(r)).toBe(false)
  })
  it('dias: padrão 7, de 1 a 31, o resto é recusado', () => {
    expect(diasPedidos(null)).toBe(7)
    expect(diasPedidos('')).toBe(7)
    expect(diasPedidos('1')).toBe(1)
    expect(diasPedidos('31')).toBe(31)
    for (const r of ['0', '32', '-1', '2.5', 'abc', '007', '1e1']) expect(diasPedidos(r)).toBeNull()
  })
})

describe('contasParaOMuse', () => {
  const contas = [conta({ id: 'a', nome: 'Luz', dia: 10, inicio: '2026-12' }), conta({ id: 'b', nome: 'Água', dia: 20, valorEstimado: 50, inicio: '2026-12' })]
  const pagamentos: PagamentoConta[] = [{ contaId: 'a', competencia: '2026-12', valorReal: 123.45, pagoEm: '2026-12-09', forma: 'banco', transacaoId: 'segredo-tx' }]
  const r = contasParaOMuse({ contas, pagamentos, mes: '2026-12', hoje: '2026-12-12' })
  it('paga mostra o valor real; a outra, o estimado; ordenadas por vencimento', () => {
    expect(r).toEqual([
      { id: 'conta:a:2026-12', nome: 'Luz', valor: 123.45, valorDaConta: 100, vencimento: '2026-12-10', situacao: 'paga' },
      { id: 'conta:b:2026-12', nome: 'Água', valor: 50, valorDaConta: 50, vencimento: '2026-12-20', situacao: 'a-vencer' },
    ])
  })
  it('mês com valor próprio: valor é o do mês e valorDaConta, o estimado', () => {
    const ajustada = [conta({ id: 'c', nome: 'Luz', dia: 7, valorEstimado: 280, inicio: '2026-12', valoresDoMes: { '2027-01': 236.55 } })]
    expect(contasParaOMuse({ contas: ajustada, pagamentos: [], mes: '2027-01', hoje: '2026-12-28' })).toEqual([{ id: 'conta:c:2027-01', nome: 'Luz', valor: 236.55, valorDaConta: 280, vencimento: '2027-01-07', situacao: 'a-vencer' }])
  })
  it('só campos da lista branca, sem id de transação, grupo nem forma de pagamento', () => {
    for (const i of r) expect(Object.keys(i).sort()).toEqual([...CAMPOS_DO_MUSE['contas-a-pagar']].sort())
    expect(JSON.stringify(r)).not.toContain('segredo-tx')
  })
  it('no mês atual entram as atrasadas de meses anteriores; em outro mês, não', () => {
    const atrasada = [conta({ id: 'c', nome: 'Aluguel', dia: 5, inicio: '2026-10' })]
    expect(contasParaOMuse({ contas: atrasada, pagamentos: [], mes: '2026-12', hoje: '2026-12-12' }).filter((i) => i.situacao === 'atrasada').length).toBeGreaterThan(1)
    const futuro = contasParaOMuse({ contas: atrasada, pagamentos: [], mes: '2027-01', hoje: '2026-12-12' })
    expect(futuro.map((i) => i.id)).toEqual(['conta:c:2027-01'])
  })
})

const comp = (o: Partial<Compromisso> & { id: string }): Compromisso => ({ titulo: 'Dentista', dia: '2026-12-14', horaInicio: '09:30:00', horaFim: null, local: 'Centro', repete: 'nao', repeteAte: null, soAdultos: false, paraTodos: false, criadoPor: 'giselle', ...o })
const ADULTOS = new Set(['celio', 'giselle'])
const base = { compromissos: [] as Compromisso[], convites: [] as Convite[], tarefas: [], compras: [], adultos: ADULTOS, userId: 'celio', hoje: '2026-12-12', dias: 7 }

describe('agendaParaOMuse', () => {
  it('compromisso: só o que a pessoa criou, é para todos ou foi convidada', () => {
    const r = agendaParaOMuse({
      ...base,
      compromissos: [comp({ id: '1', titulo: 'Para todos', paraTodos: true }), comp({ id: '2', titulo: 'Convidado' }), comp({ id: '3', titulo: 'Segredo da Giselle' }), comp({ id: '4', titulo: 'Meu', criadoPor: 'celio' })],
      convites: [{ compromissoId: '2', userId: 'celio', resposta: null, recado: null }, { compromissoId: '3', userId: 'filho', resposta: null, recado: null }],
    })
    expect(r.map((i) => i.titulo).sort()).toEqual(['Convidado', 'Meu', 'Para todos'])
  })
  it('compromisso marcado "para" outro adulto: o criador só o vê na agenda (incluirParaOutros); atenção e análises não; o dono sempre vê', () => {
    const paraGih = comp({ id: '7', titulo: 'Dentista da Gih', criadoPor: 'celio', paraQuem: 'gih' })
    const c = [paraGih, comp({ id: '8', titulo: 'Meu', criadoPor: 'celio' })]
    expect(agendaParaOMuse({ ...base, compromissos: c }).map((i) => i.titulo)).toEqual(['Meu'])
    expect(agendaParaOMuse({ ...base, compromissos: c, incluirParaOutros: true }).map((i) => i.titulo).sort()).toEqual(['Dentista da Gih', 'Meu'])
    const convite = [{ compromissoId: '7', userId: 'gih', resposta: null, recado: null }]
    expect(agendaParaOMuse({ ...base, userId: 'gih', compromissos: c, convites: convite }).map((i) => i.titulo)).toEqual(['Dentista da Gih'])
  })
  it('hora sem segundos, local no detalhe, id estável e nenhum nome de convidado', () => {
    const r = agendaParaOMuse({ ...base, compromissos: [comp({ id: '1', paraTodos: true })], convites: [{ compromissoId: '1', userId: 'filho-do-casal', resposta: 'vou', recado: 'quero ir!' }] })
    expect(r).toEqual([{ id: 'agenda:1:2026-12-14', tipo: 'compromisso', titulo: 'Dentista', dia: '2026-12-14', hora: '09:30', detalhe: 'Centro' }])
    expect(JSON.stringify(r)).not.toMatch(/filho|quero ir|giselle/)
  })
  it('respeita a janela de dias e a repetição', () => {
    const semanal = comp({ id: '5', paraTodos: true, dia: '2026-12-01', repete: 'semanal', titulo: 'Futebol' })
    const r = agendaParaOMuse({ ...base, compromissos: [semanal, comp({ id: '6', paraTodos: true, dia: '2026-12-30', titulo: 'Longe' })] })
    expect(r.map((i) => i.dia)).toEqual(['2026-12-15'])
    expect(agendaParaOMuse({ ...base, dias: 31, compromissos: [comp({ id: '6', paraTodos: true, dia: '2026-12-30', titulo: 'Longe' })] })).toHaveLength(1)
  })
  it('tarefas: só de adultos, pendentes, com prazo dentro da janela (atrasadas entram); tarefa de filho nunca', () => {
    const t = (id: string, o: object) => ({ id, titulo: id, materia: null, prazo: '2026-12-13', responsavelId: 'celio', feita: false, ...o })
    const r = agendaParaOMuse({
      ...base,
      tarefas: [t('ok', {}), t('atrasada', { prazo: '2026-12-01' }), t('filho', { responsavelId: 'filho' }), t('sem-dono', { responsavelId: null }), t('feita', { feita: true }), t('longe', { prazo: '2027-03-01' }), t('sem-prazo', { prazo: null })],
    })
    expect(r.map((i) => i.titulo)).toEqual(['atrasada', 'ok'])
  })
  it('compras pendentes vão no fim, sem dia', () => {
    const r = agendaParaOMuse({ ...base, compromissos: [comp({ id: '1', paraTodos: true })], compras: [{ id: 'c1', nome: 'Leite', quantidade: '2', loja: 'Mercado', comprado: false }, { id: 'c2', nome: 'Pão', quantidade: null, loja: null, comprado: true }] })
    expect(r.map((i) => i.tipo)).toEqual(['compromisso', 'compra'])
    expect(r[1]).toEqual({ id: 'compra:c1', tipo: 'compra', titulo: 'Leite', dia: null, hora: null, detalhe: '2 · Mercado' })
  })
  it('nada fora da lista branca', () => {
    const r = agendaParaOMuse({ ...base, compromissos: [comp({ id: '1', paraTodos: true })], compras: [{ id: 'c1', nome: 'Leite', quantidade: null, loja: null, comprado: false }] })
    for (const i of r) for (const k of Object.keys(i)) expect(CAMPOS_DO_MUSE.agenda as readonly string[]).toContain(k)
  })
})

describe('mesParaOMuse', () => {
  const caixa: ResumoCaixa = { mes: '2026-12', entrou: 10000, saiu: 4000, fatura: 1500, faturaPaga: false, faturaAberta: true, sobrou: 4500, pagamentos: [{ segredo: 'x' } as never] }
  it('entrou, gastou, fatura do mês, sobrou e fatura em aberto, sem a lista de pagamentos', () => {
    expect(mesParaOMuse(caixa)).toEqual({ mes: '2026-12', entrou: 10000, gastou: 4000, faturaDoMes: 1500, faturaPaga: false, sobrou: 4500, faturaEmAberto: 1500 })
  })
  it('fatura já paga conta como zero em aberto, mas continua em faturaDoMes', () => {
    const r = mesParaOMuse({ ...caixa, faturaAberta: false, faturaPaga: true })
    expect(r.faturaEmAberto).toBe(0)
    expect(r.faturaDoMes).toBe(1500)
    expect(r.faturaPaga).toBe(true)
  })
})

describe('atencaoParaOMuse', () => {
  const lembrete = (o: Partial<Lembrete> & { id: string }): Lembrete => ({ responsavelId: 'celio', criadoPor: 'celio', titulo: 'Lembrar', dia: '2026-12-13', ancora: '2026-12-13', hora: null, repete: 'nao', daFamilia: false, feitoEm: null, ...o })
  const entrada = {
    contas: [] as ContaAPagar[],
    pagamentos: [] as PagamentoConta[],
    compromissos: [] as Compromisso[],
    convites: [] as Convite[],
    tarefas: [],
    lembretes: [] as Lembrete[],
    adultos: [{ userId: 'celio', nome: 'Célio', data: null }, { userId: 'giselle', nome: 'Giselle', data: { dia: 14, mes: 12, ano: 1990 } }],
    casamento: null,
    userId: 'celio',
    hoje: '2026-12-12',
  }
  it('conta atrasada e a que vence hoje entram como urgentes; paga e no cartão não entram; muito à frente não', () => {
    const contas = [conta({ id: 'a', nome: 'Luz', dia: 5, inicio: '2026-12' }), conta({ id: 'b', nome: 'Água', dia: 12, inicio: '2026-12' }), conta({ id: 'c', nome: 'Net', dia: 28, inicio: '2026-12' }), conta({ id: 'd', nome: 'Streaming', dia: 12, inicio: '2026-12', noCartao: true })]
    const r = atencaoParaOMuse({ ...entrada, contas })
    expect(r.filter((i) => i.fonte === 'conta').map((i) => [i.titulo, i.urgente])).toEqual([['Luz', true], ['Água', true]])
  })
  it('compromisso, tarefa de adulto, lembrete e aniversário de adulto entram; tarefa de filho e lembrete de outro adulto não', () => {
    const r = atencaoParaOMuse({
      ...entrada,
      compromissos: [comp({ id: '1', titulo: 'Dentista', paraTodos: true, dia: '2026-12-13' })],
      tarefas: [
        { id: 't1', titulo: 'Declarar IR', materia: null, prazo: '2026-12-15', responsavelId: 'celio', feita: false },
        { id: 't2', titulo: 'Dever de casa', materia: 'Mat', prazo: '2026-12-13', responsavelId: 'filho', feita: false },
      ],
      lembretes: [lembrete({ id: 'l1', titulo: 'Meu lembrete' }), lembrete({ id: 'l2', titulo: 'Da família', responsavelId: 'giselle', daFamilia: true }), lembrete({ id: 'l3', titulo: 'Pessoal dela', responsavelId: 'giselle' })],
    })
    const titulos = r.map((i) => i.titulo)
    expect(titulos).toEqual(expect.arrayContaining(['Dentista', 'Declarar IR', 'Meu lembrete', 'Da família']))
    expect(titulos).toContain('Aniversário de Giselle')
    expect(titulos).not.toContain('Dever de casa')
    expect(titulos).not.toContain('Pessoal dela')
  })
  it('nunca sai fonte de filho, veículo ou pedido, e só campos da lista branca', () => {
    const r = atencaoParaOMuse({ ...entrada, compromissos: [comp({ id: '1', paraTodos: true })], lembretes: [lembrete({ id: 'l1' })] })
    expect(r.length).toBeGreaterThan(0)
    for (const i of r) {
      expect(Object.keys(i).sort()).toEqual([...CAMPOS_DO_MUSE.atencao].sort())
      expect(['conta', 'fatura', 'agenda', 'lembrete', 'tarefa', 'aniversario']).toContain(i.fonte)
      expect(String(i.id)).not.toMatch(/^(pedido|veiculo):/)
    }
  })
  it('lembrete feito ou depois da semana não entra', () => {
    const r = atencaoParaOMuse({ ...entrada, lembretes: [lembrete({ id: 'a', feitoEm: '2026-12-10T10:00:00Z' }), lembrete({ id: 'b', dia: '2026-12-30' })] })
    expect(r.filter((i) => i.fonte === 'lembrete')).toEqual([])
  })
  it('o próprio aniversário não avisa e o de filho nunca é lido (adultos são os únicos informados)', () => {
    const r = atencaoParaOMuse({ ...entrada, adultos: [{ userId: 'celio', nome: 'Célio', data: { dia: 15, mes: 12, ano: 1985 } }] })
    expect(r.filter((i) => i.fonte === 'aniversario')).toEqual([])
  })
  it('urgentes primeiro, depois por data', () => {
    const r = atencaoParaOMuse({ ...entrada, lembretes: [lembrete({ id: 'x', titulo: 'Depois', dia: '2026-12-17' }), lembrete({ id: 'y', titulo: 'Hoje', dia: '2026-12-12' }), lembrete({ id: 'z', titulo: 'Atrasado', dia: '2026-12-10' })] })
    expect(r.filter((i) => i.fonte === 'lembrete').map((i) => i.titulo)).toEqual(['Atrasado', 'Hoje', 'Depois'])
  })
})
