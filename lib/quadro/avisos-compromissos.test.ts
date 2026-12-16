import { describe, expect, it } from 'vitest'
import type { Compromisso, Convite, Membro, Resposta } from './agenda'
import {
  avisosDaVespera,
  avisosDeUmaHoraAntes,
  chaveDaVespera,
  chaveDoResumo,
  destinatarios,
  horaCurta,
  itensDoResumoPorPessoa,
  montarResumoDaManha,
  type CompromissoParaAvisar,
} from './avisos-compromissos'

const comp = (o: Partial<Compromisso> = {}): Compromisso => ({ id: 'c1', titulo: 'Cinema', dia: '2026-12-14', horaInicio: '19:00', horaFim: null, local: null, repete: 'nao', repeteAte: null, soAdultos: false, paraTodos: true, criadoPor: 'celio', ...o })
const membros: Membro[] = [
  { userId: 'celio', nome: 'Célio', papel: 'adulto' },
  { userId: 'gih', nome: 'Giselle', papel: 'adulto' },
  { userId: 'leo', nome: 'Léo', papel: 'filho' },
  { userId: 'tablet', nome: null, papel: 'quadro' },
]
const convite = (userId: string, resposta: Resposta | null = null, compromissoId = 'c1'): Convite => ({ compromissoId, userId, resposta, recado: null })
const todos = (id = 'c1', respostas: Record<string, Resposta | null> = {}): Convite[] => ['celio', 'gih', 'leo', 'tablet'].map((u) => convite(u, respostas[u] ?? null, id))
const item = (c: Partial<Compromisso> = {}, convites?: Convite[]): CompromissoParaAvisar => {
  const compromisso = comp(c)
  return { compromisso, convites: convites ?? todos(compromisso.id), membros }
}
const ids = (avisos: { userId: string }[]) => avisos.map((a) => a.userId).sort()

describe('destinatarios', () => {
  it('avisa Vou, Talvez e sem resposta; não avisa quem disse "Não vou"', () => {
    const c = item({}, todos('c1', { celio: 'vou', gih: 'talvez', leo: null }))
    expect(destinatarios(c).sort()).toEqual(['celio', 'gih', 'leo'])
    const nao = item({}, todos('c1', { gih: 'nao_vou' }))
    expect(destinatarios(nao)).not.toContain('gih')
  })
  it('nunca avisa o tablet, mesmo que tenha convite', () => {
    expect(destinatarios(item())).not.toContain('tablet')
  })
  it('em "só adultos" (surpresa) só adultos recebem', () => {
    expect(destinatarios(item({ soAdultos: true })).sort()).toEqual(['celio', 'gih'])
  })
  it('ignora convite de outro compromisso e de quem já não é da casa', () => {
    const c = item({}, [convite('celio', null, 'outro'), convite('fantasma'), convite('gih')])
    expect(destinatarios(c)).toEqual(['gih'])
  })
  it('sem convites ninguém recebe, e a pessoa não se repete', () => {
    expect(destinatarios(item({}, []))).toEqual([])
    expect(destinatarios(item({}, [convite('gih'), convite('gih')]))).toEqual(['gih'])
  })
})

describe('horaCurta', () => {
  it('escreve do jeito de falar', () => {
    expect(horaCurta('19:00')).toBe('19h')
    expect(horaCurta('19:30')).toBe('19h30')
    expect(horaCurta('09:00')).toBe('9h')
    expect(horaCurta('09:05')).toBe('9h05')
    expect(horaCurta('00:15')).toBe('0h15')
  })
})

describe('avisosDeUmaHoraAntes', () => {
  const lista = [item({ dia: '2026-12-14', horaInicio: '19:00' })]
  it('avisa quando falta 1 hora ou menos, e só antes de começar', () => {
    expect(avisosDeUmaHoraAntes(lista, { dia: '2026-12-14', hora: '17:55' })).toHaveLength(0)
    expect(ids(avisosDeUmaHoraAntes(lista, { dia: '2026-12-14', hora: '18:00' }))).toEqual(['celio', 'gih', 'leo'])
    expect(avisosDeUmaHoraAntes(lista, { dia: '2026-12-14', hora: '18:45' })).toHaveLength(3)
    expect(avisosDeUmaHoraAntes(lista, { dia: '2026-12-14', hora: '19:00' })).toHaveLength(0)
    expect(avisosDeUmaHoraAntes(lista, { dia: '2026-12-14', hora: '19:30' })).toHaveLength(0)
  })
  it('o texto leva só título e hora, e a chave é por ocorrência', () => {
    const [a] = avisosDeUmaHoraAntes([item({ titulo: 'Dentista', horaInicio: '15:30', local: 'Clínica Sol' })], { dia: '2026-12-14', hora: '14:35' }).filter((x) => x.userId === 'gih')
    expect(a.aviso.corpo).toBe('Dentista às 15h30.')
    expect(a.aviso.corpo).not.toContain('Clínica')
    expect(a.chave).toBe('uma_hora:c1:2026-12-14')
    expect(a.tipo).toBe('uma_hora')
  })
  it('compromisso do dia todo não tem "1 hora antes"', () => {
    expect(avisosDeUmaHoraAntes([item({ horaInicio: null })], { dia: '2026-12-14', hora: '12:00' })).toHaveLength(0)
  })
  it('entre 8h e 9h só o resumo avisa (sem "1 hora antes")', () => {
    for (const hora of ['08:00', '08:30', '09:00']) {
      expect(avisosDeUmaHoraAntes([item({ horaInicio: hora })], { dia: '2026-12-14', hora: '07:55' })).toHaveLength(0)
      expect(avisosDeUmaHoraAntes([item({ horaInicio: hora })], { dia: '2026-12-14', hora: '08:20' })).toHaveLength(0)
    }
  })
  it('depois das 9h e antes das 8h tem "1 hora antes"', () => {
    expect(avisosDeUmaHoraAntes([item({ horaInicio: '09:05' })], { dia: '2026-12-14', hora: '08:10' })).toHaveLength(3)
    expect(avisosDeUmaHoraAntes([item({ horaInicio: '07:30' })], { dia: '2026-12-14', hora: '06:40' })).toHaveLength(3)
  })
  it('compromisso logo depois da meia-noite é avisado na noite anterior', () => {
    const l = [item({ dia: '2026-12-15', horaInicio: '00:30' })]
    expect(avisosDeUmaHoraAntes(l, { dia: '2026-12-14', hora: '23:35' })).toHaveLength(3)
    expect(avisosDeUmaHoraAntes(l, { dia: '2026-12-14', hora: '23:20' })).toHaveLength(0)
  })
  it('compromisso que repete avisa na ocorrência de hoje, com chave do dia', () => {
    const l = [item({ dia: '2026-11-30', horaInicio: '20:00', repete: 'semanal' })]
    const a = avisosDeUmaHoraAntes(l, { dia: '2026-12-14', hora: '19:10' })
    expect(a).toHaveLength(3)
    expect(a[0].chave).toBe('uma_hora:c1:2026-12-14')
    expect(avisosDeUmaHoraAntes(l, { dia: '2026-12-15', hora: '19:10' })).toHaveLength(0)
  })
  it('quem disse "Não vou" fica de fora', () => {
    const l = [item({}, todos('c1', { gih: 'nao_vou' }))]
    expect(ids(avisosDeUmaHoraAntes(l, { dia: '2026-12-14', hora: '18:10' }))).toEqual(['celio', 'leo'])
  })
})

describe('resumo da manhã', () => {
  const dia = '2026-12-14'
  it('lista o dia todo e o que começa às 8h ou depois, em ordem de hora', () => {
    const lista = [
      item({ id: 'a', titulo: 'Cinema', horaInicio: '19:00' }),
      item({ id: 'b', titulo: 'Aniversário do Davi', horaInicio: null }),
      item({ id: 'c', titulo: 'Dentista', horaInicio: '08:30' }),
      item({ id: 'd', titulo: 'Academia', horaInicio: '06:30' }),
      item({ id: 'e', titulo: 'Outro dia', dia: '2026-12-15' }),
    ]
    const itens = itensDoResumoPorPessoa(lista, dia).get('gih')!
    expect(itens.map((i) => i.titulo)).toEqual(['Aniversário do Davi', 'Dentista', 'Cinema'])
  })
  it('cada pessoa só vê o que é dela', () => {
    const lista = [item({ id: 'a', titulo: 'Surpresa', soAdultos: true }), item({ id: 'b', titulo: 'Pizza', horaInicio: '20:00' })]
    const porPessoa = itensDoResumoPorPessoa(lista, dia)
    expect(porPessoa.get('celio')!.map((i) => i.titulo)).toEqual(['Surpresa', 'Pizza'])
    expect(porPessoa.get('leo')!.map((i) => i.titulo)).toEqual(['Pizza'])
    expect(porPessoa.has('tablet')).toBe(false)
  })
  it('compromisso que repete entra pela ocorrência de hoje', () => {
    const lista = [item({ dia: '2026-11-30', repete: 'semanal' })]
    expect(itensDoResumoPorPessoa(lista, dia).get('celio')).toHaveLength(1)
    expect(itensDoResumoPorPessoa(lista, '2026-12-15').size).toBe(0)
  })
  it('junta com o aviso de contas num aviso só', () => {
    const contas = { titulo: 'Contas a pagar', corpo: 'Vence hoje: Água', url: '/contas/pagar', tag: 'contas-a-pagar' }
    const a = montarResumoDaManha([{ titulo: 'Cinema', hora: '19:00' }], contas)!
    expect(a.corpo).toBe('Hoje: Cinema 19h · Vence hoje: Água')
    expect(a.tag).toBe('resumo-da-manha')
  })
  it('só contas: devolve o aviso de contas como está; só compromissos: aviso de agenda; nada: sem aviso', () => {
    const contas = { titulo: 'Contas a pagar', corpo: 'Atrasada: Luz', url: '/contas/pagar', tag: 'contas-a-pagar' }
    expect(montarResumoDaManha([], contas)).toBe(contas)
    const so = montarResumoDaManha([{ titulo: 'Dentista', hora: '10:30' }, { titulo: 'Festa', hora: null }], null)!
    expect(so.corpo).toBe('Hoje: Dentista 10h30, Festa')
    expect(so.url).toBe('/quadro')
    expect(montarResumoDaManha([], null)).toBeNull()
  })

  it('cartão: entra no mesmo aviso, depois das contas do dia, e sozinho vira "Seu dia"', () => {
    const contas = { titulo: 'Contas a pagar', corpo: 'Vence hoje: Luz', url: '/contas/pagar', tag: 'contas' }
    const junto = montarResumoDaManha([{ titulo: 'Cinema', hora: '19:00' }], contas, null, ['Nubank em 85% do limite', 'Conferir lançamentos (3)'])!
    expect(junto.corpo).toBe('Hoje: Cinema 19h · Cartão: Nubank em 85% do limite, Conferir lançamentos (3) · Vence hoje: Luz')
    const so = montarResumoDaManha([], null, null, ['Conferir lançamentos (2)'])!
    expect(so).toMatchObject({ titulo: 'Seu dia', corpo: 'Cartão: Conferir lançamentos (2)' })
    expect(montarResumoDaManha([], contas, null, ['Conferir lançamentos (2)'])!.corpo).toBe('Cartão: Conferir lançamentos (2) · Vence hoje: Luz')
    expect(montarResumoDaManha([], contas, null, [])).toBe(contas)
  })
  it('vencimentos: entram no mesmo aviso depois do cartão, e sozinhos viram "Seu dia"', () => {
    const contas = { titulo: 'Contas a pagar', corpo: 'Vence hoje: Luz', url: '/contas/pagar', tag: 'contas' }
    const venc = ['IPVA · Gol vence em 7 dias']
    expect(montarResumoDaManha([], contas, null, ['Conferir lançamentos (2)'], venc)!.corpo).toBe('Cartão: Conferir lançamentos (2) · Vencimentos: IPVA · Gol vence em 7 dias · Vence hoje: Luz')
    expect(montarResumoDaManha([], null, null, [], venc)).toMatchObject({ titulo: 'Seu dia', corpo: 'Vencimentos: IPVA · Gol vence em 7 dias' })
    expect(montarResumoDaManha([], contas, null, [], [])).toBe(contas)
  })
  it('mostra 3 e resume o resto', () => {
    const itens = ['A', 'B', 'C', 'D', 'E'].map((t, i) => ({ titulo: t, hora: `1${i}:00` }))
    expect(montarResumoDaManha(itens, null)!.corpo).toBe('Hoje: A 10h, B 11h, C 12h e mais 2')
  })
  it('nunca leva custo, local ou recado', () => {
    const l = [item({ titulo: 'Jantar', local: 'Restaurante X', horaInicio: '20:00' })]
    const itens = itensDoResumoPorPessoa(l, dia).get('celio')!
    expect(JSON.stringify(montarResumoDaManha(itens, null))).not.toContain('Restaurante')
  })
  it('a chave é por dia', () => {
    expect(chaveDoResumo(dia)).toBe('resumo:2026-12-14')
  })
})

describe('avisosDaVespera', () => {
  const hoje = '2026-12-14'
  const amanha = '2026-12-15'
  it('avisa o dia todo e o que começa até as 10h de amanhã (inclusive)', () => {
    const lista = [
      item({ id: 'a', titulo: 'Festa', dia: amanha, horaInicio: null }),
      item({ id: 'b', titulo: 'Dentista', dia: amanha, horaInicio: '08:30' }),
      item({ id: 'c', titulo: 'Reunião', dia: amanha, horaInicio: '10:00' }),
      item({ id: 'd', titulo: 'Cinema', dia: amanha, horaInicio: '10:01' }),
      item({ id: 'e', titulo: 'Hoje mesmo', dia: hoje, horaInicio: '07:00' }),
    ]
    const a = avisosDaVespera(lista, hoje).find((x) => x.userId === 'gih')!
    expect(a.aviso.corpo).toBe('Amanhã: Festa, Dentista 8h30, Reunião 10h')
    expect(a.tipo).toBe('vespera')
    expect(a.chave).toBe(chaveDaVespera(amanha))
    expect(a.chave).toBe('vespera:2026-12-15')
  })
  it('sem nada cedo amanhã, ninguém é avisado', () => {
    expect(avisosDaVespera([item({ dia: amanha, horaInicio: '19:00' })], hoje)).toHaveLength(0)
  })
  it('respeita quem recebe: tablet e "Não vou" ficam de fora; surpresa só para adultos', () => {
    const lista = [item({ dia: amanha, horaInicio: null, soAdultos: true }, todos('c1', { gih: 'nao_vou' }))]
    expect(ids(avisosDaVespera(lista, hoje))).toEqual(['celio'])
  })
  it('vira o mês e o ano', () => {
    const l = [item({ dia: '2027-01-01', horaInicio: '09:00' })]
    expect(avisosDaVespera(l, '2026-12-31')).toHaveLength(3)
    expect(avisosDaVespera(l, '2026-12-30')).toHaveLength(0)
  })
  it('um aviso só por pessoa, mesmo com vários compromissos', () => {
    const lista = [item({ id: 'a', dia: amanha, horaInicio: null }), item({ id: 'b', dia: amanha, horaInicio: '09:00' })]
    expect(avisosDaVespera(lista, hoje).filter((x) => x.userId === 'celio')).toHaveLength(1)
  })
})

describe('relógio e janela da véspera', () => {
  it('agoraEmBrasilia converte do UTC para o horário de Brasília', async () => {
    const { agoraEmBrasilia } = await import('./avisos-compromissos')
    expect(agoraEmBrasilia(new Date('2026-12-14T11:00:00Z'))).toEqual({ dia: '2026-12-14', hora: '08:00' })
    expect(agoraEmBrasilia(new Date('2026-12-15T02:30:00Z'))).toEqual({ dia: '2026-12-14', hora: '23:30' })
    expect(agoraEmBrasilia(new Date('2026-12-14T03:00:00Z'))).toEqual({ dia: '2026-12-14', hora: '00:00' })
  })
  it('a véspera vale das 20h às 22h (exclusive)', async () => {
    const { naJanelaDaVespera } = await import('./avisos-compromissos')
    expect(naJanelaDaVespera({ dia: '2026-12-14', hora: '19:55' })).toBe(false)
    expect(naJanelaDaVespera({ dia: '2026-12-14', hora: '20:00' })).toBe(true)
    expect(naJanelaDaVespera({ dia: '2026-12-14', hora: '21:55' })).toBe(true)
    expect(naJanelaDaVespera({ dia: '2026-12-14', hora: '22:00' })).toBe(false)
  })
})

describe('resumo da manhã com a casa e a família', () => {
  const contas = { titulo: 'Contas', corpo: 'Vence hoje: Água', url: '/contas/pagar', tag: 'contas' }
  const casa = { tarefas: [{ titulo: 'Dever', hora: null }], lembretes: [{ titulo: 'Uniforme', hora: '07:30' }], atrasados: 2 }
  it('junta compromissos, tarefas, lembretes, atrasados e contas num aviso só', () => {
    const a = montarResumoDaManha([{ titulo: 'Cinema', hora: '19:00' }], contas, casa)!
    expect(a.corpo).toBe('Hoje: Cinema 19h · Tarefas: Dever · Lembretes: Uniforme 7h30 · 2 em atraso · Vence hoje: Água')
    expect(a.titulo).toBe('Seu dia')
  })
  it('só a casa: aviso do Quadro, sem contas', () => {
    const a = montarResumoDaManha([], null, { tarefas: [{ titulo: 'Dever', hora: null }], lembretes: [], atrasados: 0 })!
    expect(a).toMatchObject({ titulo: 'Seu dia', corpo: 'Tarefas: Dever', url: '/quadro' })
  })
  it('casa vazia não muda nada do que já existia', () => {
    const vazia = { tarefas: [], lembretes: [], atrasados: 0 }
    expect(montarResumoDaManha([], contas, vazia)).toBe(contas)
    expect(montarResumoDaManha([], null, vazia)).toBeNull()
    expect(montarResumoDaManha([{ titulo: 'Cinema', hora: '19:00' }], null, vazia)!.titulo).toBe('Compromissos de hoje')
  })
})

describe('compromissos dos filhos (docs/passagem-compromissos-dos-filhos.md)', () => {
  const deFilhos = (o: Partial<Compromisso> = {}): CompromissoParaAvisar => ({
    compromisso: comp({ id: 'cf', titulo: 'Dentista', dia: '2026-12-14', horaInicio: '15:00', soAdultos: true, paraTodos: false, filhos: ['leo'], ...o }),
    convites: [],
    membros,
  })

  it('os dois adultos recebem, sem convite; filho e tablet nunca', () => {
    expect(destinatarios(deFilhos()).sort()).toEqual(['celio', 'gih'])
  })
  it('nem convite perdido de filho ou tablet muda isso', () => {
    const c = { ...deFilhos(), convites: [convite('leo', null, 'cf'), convite('tablet', null, 'cf')] }
    expect(destinatarios(c).sort()).toEqual(['celio', 'gih'])
  })
  it('casa sem adultos: ninguém recebe', () => {
    expect(destinatarios({ ...deFilhos(), membros: membros.filter((m) => m.papel !== 'adulto') })).toEqual([])
  })
  it('1 hora antes: os dois adultos, com título e hora, sem o nome da criança', () => {
    const avisos = avisosDeUmaHoraAntes([deFilhos()], { dia: '2026-12-14', hora: '14:10' })
    expect(ids(avisos)).toEqual(['celio', 'gih'])
    expect(avisos[0].aviso.corpo).toBe('Dentista às 15h.')
    expect(JSON.stringify(avisos)).not.toContain('Léo')
    expect(avisos.map((a) => a.chave)).toEqual(['uma_hora:cf:2026-12-14', 'uma_hora:cf:2026-12-14'])
  })
  it('1 hora antes: não repete o que o resumo das 8h já cobriu (entre 8h e 9h)', () => {
    expect(avisosDeUmaHoraAntes([deFilhos({ horaInicio: '08:30' })], { dia: '2026-12-14', hora: '07:45' })).toEqual([])
  })
  it('resumo das 8h: aparece para os dois adultos', () => {
    const porPessoa = itensDoResumoPorPessoa([deFilhos()], '2026-12-14')
    expect([...porPessoa.keys()].sort()).toEqual(['celio', 'gih'])
    expect(porPessoa.get('celio')).toEqual([{ titulo: 'Dentista', hora: '15:00' }])
    expect(porPessoa.has('leo')).toBe(false)
  })
  it('véspera: avisa os dois adultos do que começa até as 10h de amanhã; depois disso fica para o resumo', () => {
    const cedo = avisosDaVespera([deFilhos({ dia: '2026-12-15', horaInicio: '09:30' })], '2026-12-14')
    expect(ids(cedo)).toEqual(['celio', 'gih'])
    expect(cedo[0].aviso.corpo).toBe('Amanhã: Dentista 9h30')
    expect(avisosDaVespera([deFilhos({ dia: '2026-12-15', horaInicio: '15:00' })], '2026-12-14')).toEqual([])
  })
  it('compromisso de filhos que se repete avisa a cada ocorrência', () => {
    const semanal = deFilhos({ repete: 'semanal', dia: '2026-12-07' })
    expect(ids(avisosDeUmaHoraAntes([semanal], { dia: '2026-12-14', hora: '14:30' }))).toEqual(['celio', 'gih'])
  })
  it('compromisso comum com a mesma lista de membros continua como antes (só convidados)', () => {
    expect(destinatarios(item({}, [convite('gih')]))).toEqual(['gih'])
  })
})
