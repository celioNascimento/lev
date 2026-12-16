import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AcoesAgenda } from '@/hooks/useAgenda'
import type { Compromisso, Convite, DiaDaAgenda, Membro } from '@/lib/quadro/agenda'
import { QuadroAgenda } from './QuadroAgenda'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/quadro/acoes', () => ({ pedirAlteracaoAcao: vi.fn(), criarCompromissoAcao: vi.fn(), editarCompromissoAcao: vi.fn(), responderConviteAcao: vi.fn(), apagarCompromissoAcao: vi.fn(), salvarCustoAcao: vi.fn() }))

const HOJE = '2026-12-04'
const MEMBROS: Membro[] = [
  { userId: 'ana', nome: 'Ana', papel: 'adulto' },
  { userId: 'beto', nome: 'Beto', papel: 'adulto' },
  { userId: 'leo', nome: 'Léo', papel: 'filho' },
]
const comp = (o: Partial<Compromisso> = {}): Compromisso => ({ id: 'c1', titulo: 'Jantar na vovó', dia: '2026-12-05', horaInicio: '19:30', horaFim: null, local: 'Casa da vovó', repete: 'nao', repeteAte: null, soAdultos: false, paraTodos: true, criadoPor: 'ana', ...o })
const dias = (c: Compromisso): DiaDaAgenda[] => [{ dia: c.dia, itens: [{ dia: c.dia, compromisso: c }] }]
const CONVITES: Convite[] = [{ compromissoId: 'c1', userId: 'beto', resposta: 'vou', recado: null }, { compromissoId: 'c1', userId: 'leo', resposta: null, recado: null }]

function acoes(): AcoesAgenda {
  return { criar: vi.fn(async () => ({ ok: true as const })), editar: vi.fn(async () => ({ ok: true as const })), responder: vi.fn(async () => ({ ok: true as const })), apagar: vi.fn(async () => ({ ok: true as const })) }
}

beforeEach(() => refresh.mockClear())
afterEach(cleanup)

describe('QuadroAgenda', () => {
  it('mostra o compromisso do dia, com hora, local e o resumo das respostas', () => {
    render(<QuadroAgenda dias={dias(comp())} convites={CONVITES} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} acoes={acoes()} />)
    expect(screen.getByText('Jantar na vovó')).toBeTruthy()
    expect(screen.getByText(/19:30 · Casa da vovó/)).toBeTruthy()
    expect(screen.getByText(/1 vão · 0 talvez · 0 não vão · 1 sem resposta/)).toBeTruthy()
  })

  it('compromisso criado pelo Muse leva o selo "via Muse"; o criado no app não', () => {
    const { rerender } = render(<QuadroAgenda dias={dias(comp({ origem: 'muse' }))} convites={CONVITES} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} acoes={acoes()} />)
    expect(screen.getByText('via Muse')).toBeTruthy()
    rerender(<QuadroAgenda dias={dias(comp())} convites={CONVITES} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} acoes={acoes()} />)
    expect(screen.queryByText('via Muse')).toBeNull()
  })

  it('adulto vê o campo de custo; filho e tablet nunca veem o dinheiro, mesmo que os dados cheguem', () => {
    const custos = [{ compromissoId: 'c1', valor: 90, categoria: 'Lazer' }]
    const { rerender } = render(<QuadroAgenda dias={dias(comp())} convites={CONVITES} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} acoes={acoes()} custos={custos} categorias={['Lazer']} />)
    expect(screen.getByText(/Custo previsto: R\$\s?90,00/)).toBeTruthy()
    for (const papel of ['filho', 'quadro'] as const) {
      rerender(<QuadroAgenda dias={dias(comp())} convites={CONVITES} membros={MEMBROS} eu="leo" papel={papel} hoje={HOJE} acoes={acoes()} custos={custos} categorias={['Lazer']} />)
      expect(screen.queryByText(/Custo previsto/)).toBeNull()
      expect(screen.queryByText(/Informar custo/)).toBeNull()
    }
  })

  it('quem foi convidado responde com um toque', async () => {
    const a = acoes()
    render(<QuadroAgenda dias={dias(comp())} convites={CONVITES} membros={MEMBROS} eu="leo" papel="filho" hoje={HOJE} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Talvez' }))
    await waitFor(() => expect(a.responder).toHaveBeenCalledWith({ compromissoId: 'c1', resposta: 'talvez', recado: undefined }))
    expect(refresh).toHaveBeenCalled()
  })

  it('filho não vê "Novo compromisso", "Editar" nem "Apagar"', () => {
    render(<QuadroAgenda dias={dias(comp())} convites={CONVITES} membros={MEMBROS} eu="leo" papel="filho" hoje={HOJE} acoes={acoes()} />)
    expect(screen.queryByRole('button', { name: 'Novo compromisso' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Apagar' })).toBeNull()
  })

  it('o tablet só vê: sem criar, sem responder, sem apagar', () => {
    render(<QuadroAgenda dias={dias(comp())} convites={CONVITES} membros={MEMBROS} eu="tab" papel="quadro" hoje={HOJE} acoes={acoes()} />)
    expect(screen.getByText('Jantar na vovó')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Novo compromisso' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Vou' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Apagar' })).toBeNull()
  })

  it('adulto cria um compromisso e o formulário fecha', async () => {
    const a = acoes()
    render(<QuadroAgenda dias={[]} convites={[]} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} acoes={a} />)
    expect(screen.getByText(/Nada marcado/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Novo compromisso' }))
    fireEvent.change(screen.getByLabelText('Nome do compromisso'), { target: { value: 'Dentista' } })
    fireEvent.change(screen.getByLabelText('Hora'), { target: { value: '15:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(a.criar).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'Dentista', dia: HOJE, horaInicio: '15:00', paraTodos: true, soAdultos: false })))
    await waitFor(() => expect(screen.queryByLabelText('Nome do compromisso')).toBeNull())
  })

  it('só algumas pessoas: lista os convidáveis sem quem está criando; "só adultos" esconde os filhos', () => {
    render(<QuadroAgenda dias={[]} convites={[]} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} acoes={acoes()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Novo compromisso' }))
    fireEvent.click(screen.getByLabelText('Só algumas pessoas'))
    // O bloco "Ou para os filhos" também lista o Léo; aqui só interessa a lista de quem convidar.
    const convidar = within(screen.getByRole('group', { name: 'Quem convidar' }))
    expect(convidar.getByLabelText('Beto')).toBeTruthy()
    expect(convidar.getByLabelText('Léo')).toBeTruthy()
    expect(convidar.queryByLabelText('Ana')).toBeNull()
    fireEvent.click(screen.getByLabelText(/Só adultos/))
    const depois = within(screen.getByRole('group', { name: 'Quem convidar' }))
    expect(depois.queryByLabelText('Léo')).toBeNull()
    expect(depois.getByLabelText('Beto')).toBeTruthy()
  })

  it('"Para quem": escolher um adulto esconde "só adultos" e "quem convidar", e envia o paraQuem', async () => {
    const a = acoes()
    render(<QuadroAgenda dias={[]} convites={[]} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Novo compromisso' }))
    const seletor = screen.getByLabelText('Para quem') as HTMLSelectElement
    expect(Array.from(seletor.options).map((o) => o.textContent)).toEqual(['A família', 'Beto'])
    expect(screen.getByLabelText(/Só adultos/)).toBeTruthy()
    fireEvent.change(seletor, { target: { value: 'beto' } })
    expect(screen.queryByLabelText(/Só adultos/)).toBeNull()
    expect(screen.queryByLabelText('Só algumas pessoas')).toBeNull()
    expect(screen.getByText(/Só Beto responde a este compromisso, e os filhos não veem/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Nome do compromisso'), { target: { value: 'Dentista' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(a.criar).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'Dentista', paraQuem: 'beto', soAdultos: true, paraTodos: false, convidados: [] })))
  })

  it('"Para quem": voltar para "A família" devolve as escolhas de sempre e não envia paraQuem', async () => {
    const a = acoes()
    render(<QuadroAgenda dias={[]} convites={[]} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Novo compromisso' }))
    fireEvent.change(screen.getByLabelText('Para quem'), { target: { value: 'beto' } })
    fireEvent.change(screen.getByLabelText('Para quem'), { target: { value: '' } })
    expect((screen.getByLabelText(/Só adultos/) as HTMLInputElement).checked).toBe(false)
    expect((screen.getByLabelText('Toda a família') as HTMLInputElement).checked).toBe(true)
    fireEvent.change(screen.getByLabelText('Nome do compromisso'), { target: { value: 'Festa' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(a.criar).toHaveBeenCalled())
    expect((a.criar as ReturnType<typeof vi.fn>).mock.calls[0][0]).not.toHaveProperty('paraQuem')
  })

  it('casa com um adulto só: não há "Para quem" para escolher', () => {
    render(<QuadroAgenda dias={[]} convites={[]} membros={[MEMBROS[0], MEMBROS[2]]} eu="ana" papel="adulto" hoje={HOJE} acoes={acoes()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Novo compromisso' }))
    expect(screen.queryByLabelText('Para quem')).toBeNull()
  })

  it('compromisso para outro adulto: selo "Para: Beto" para quem marcou, sem botões de resposta; "Para: você" e botões para ele', () => {
    const c = comp({ soAdultos: true, paraTodos: false, paraQuem: 'beto' })
    const convites: Convite[] = [{ compromissoId: 'c1', userId: 'beto', resposta: null, recado: null }]
    const { rerender } = render(<QuadroAgenda dias={dias(c)} convites={convites} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} acoes={acoes()} />)
    expect(screen.getByText('Para: Beto')).toBeTruthy()
    expect(screen.queryByText('Só adultos')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Vou' })).toBeNull()
    expect(screen.getByText(/0 vão · 0 talvez · 0 não vão · 1 sem resposta/)).toBeTruthy()
    rerender(<QuadroAgenda dias={dias(c)} convites={convites} membros={MEMBROS} eu="beto" papel="adulto" hoje={HOJE} acoes={acoes()} />)
    expect(screen.getByText('Para: você')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Vou' })).toBeTruthy()
  })

  it('editar compromisso para outro adulto: sem seletor, mostra para quem é e que não troca, e salva com o mesmo paraQuem', async () => {
    const a = acoes()
    const c = comp({ soAdultos: true, paraTodos: false, paraQuem: 'beto' })
    render(<QuadroAgenda dias={dias(c)} convites={[{ compromissoId: 'c1', userId: 'beto', resposta: null, recado: null }]} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect(screen.queryByLabelText('Para quem')).toBeNull()
    expect(screen.getByText(/Para: Beto \(não dá para trocar/)).toBeTruthy()
    expect(screen.queryByText(/Quem criou continua convidado/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(a.editar).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1', paraQuem: 'beto', soAdultos: true, paraTodos: false })))
  })

  it('mostra o erro do servidor e mantém o formulário aberto', async () => {
    const a = acoes()
    a.criar = vi.fn(async () => ({ ok: false as const, erro: 'Escolha quem vai ser convidado.' }))
    render(<QuadroAgenda dias={[]} convites={[]} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Novo compromisso' }))
    fireEvent.change(screen.getByLabelText('Nome do compromisso'), { target: { value: 'Festa' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Escolha quem vai ser convidado.')
    expect(screen.getByLabelText('Nome do compromisso')).toBeTruthy()
  })

  it('adulto edita: o formulário abre com os dados de hoje e salva com o id do compromisso', async () => {
    const a = acoes()
    render(<QuadroAgenda dias={dias(comp())} convites={CONVITES} membros={MEMBROS} eu="beto" papel="adulto" hoje={HOJE} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect((screen.getByLabelText('Nome do compromisso') as HTMLInputElement).value).toBe('Jantar na vovó')
    expect((screen.getByLabelText('Hora') as HTMLInputElement).value).toBe('19:30')
    expect((screen.getByLabelText('Onde (opcional)') as HTMLInputElement).value).toBe('Casa da vovó')
    expect(screen.getByText(/Se mudar o dia ou a hora, quem já respondeu precisa responder de novo/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Hora'), { target: { value: '20:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(a.editar).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1', titulo: 'Jantar na vovó', dia: '2026-12-05', horaInicio: '20:00', local: 'Casa da vovó', paraTodos: true })))
    expect(a.criar).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByLabelText('Nome do compromisso')).toBeNull())
    expect(refresh).toHaveBeenCalled()
  })

  it('editar "só algumas pessoas": quem criou não aparece na lista e os convidados de hoje já vêm marcados', () => {
    const c = comp({ paraTodos: false })
    render(<QuadroAgenda dias={dias(c)} convites={CONVITES} membros={MEMBROS} eu="beto" papel="adulto" hoje={HOJE} acoes={acoes()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect(screen.queryByLabelText('Ana')).toBeNull()
    expect((screen.getByLabelText('Beto') as HTMLInputElement).checked).toBe(true)
    expect((screen.getByLabelText('Léo') as HTMLInputElement).checked).toBe(true)
  })

  it('cancelar a edição volta ao cartão sem chamar o servidor; compromisso que repete avisa que vale para todas as vezes', () => {
    const a = acoes()
    render(<QuadroAgenda dias={dias(comp({ repete: 'semanal' }))} convites={CONVITES} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect(screen.getByText(/vale para todas as vezes em que o compromisso se repete/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByLabelText('Nome do compromisso')).toBeNull()
    expect(screen.getByText('Jantar na vovó')).toBeTruthy()
    expect(a.editar).not.toHaveBeenCalled()
  })

  it('erro do servidor na edição mantém o formulário aberto', async () => {
    const a = acoes()
    a.editar = vi.fn(async () => ({ ok: false as const, erro: 'Compromisso não encontrado.' }))
    render(<QuadroAgenda dias={dias(comp())} convites={CONVITES} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Compromisso não encontrado.')
    expect(screen.getByLabelText('Nome do compromisso')).toBeTruthy()
  })

  it('abrir "Novo compromisso" fecha a edição que estava aberta', () => {
    render(<QuadroAgenda dias={dias(comp())} convites={CONVITES} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} acoes={acoes()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect(screen.getAllByLabelText('Nome do compromisso')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Novo compromisso' }))
    expect((screen.getByLabelText('Nome do compromisso') as HTMLInputElement).value).toBe('')
  })

  describe('o que já passou', () => {
    // O relógio da tela confere a hora do navegador assim que monta; por isso o teste fixa o "agora" de verdade.
    const em = (hora: string) => { vi.useFakeTimers(); vi.setSystemTime(new Date(`2026-12-04T${hora}:00-03:00`)) }
    afterEach(() => vi.useRealTimers())
    const hojeCedo = (): Compromisso => comp({ dia: HOJE, horaInicio: '08:00', horaFim: '09:00' })

    it('com `agora`, não mostra o compromisso de hoje que já terminou', () => {
      em('10:00')
      render(<QuadroAgenda dias={dias(hojeCedo())} convites={CONVITES} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} agora="10:00" acoes={acoes()} />)
      expect(screen.queryByText('Jantar na vovó')).toBeNull()
      expect(screen.getByText(/Nada marcado nos próximos dias/)).toBeTruthy()
    })

    it('com `agora`, mostra o que ainda não terminou', () => {
      em('08:30')
      render(<QuadroAgenda dias={dias(hojeCedo())} convites={CONVITES} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} agora="08:30" acoes={acoes()} />)
      expect(screen.getByText('Jantar na vovó')).toBeTruthy()
    })

    it('sem `agora`, mostra tudo do dia (comportamento de antes)', () => {
      em('23:00')
      render(<QuadroAgenda dias={dias(hojeCedo())} convites={CONVITES} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} acoes={acoes()} />)
      expect(screen.getByText('Jantar na vovó')).toBeTruthy()
    })

    it('some sozinho quando a hora passa, sem recarregar a tela', () => {
      em('08:30')
      render(<QuadroAgenda dias={dias(hojeCedo())} convites={CONVITES} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} agora="08:30" acoes={acoes()} />)
      expect(screen.getByText('Jantar na vovó')).toBeTruthy()
      act(() => { vi.setSystemTime(new Date('2026-12-04T09:02:00-03:00')); vi.advanceTimersByTime(30_000) })
      expect(screen.queryByText('Jantar na vovó')).toBeNull()
    })

    it('some também quando o aparelho volta a ser olhado (tela apagada pausa o relógio)', () => {
      em('08:30')
      render(<QuadroAgenda dias={dias(hojeCedo())} convites={CONVITES} membros={MEMBROS} eu="ana" papel="adulto" hoje={HOJE} agora="08:30" acoes={acoes()} />)
      act(() => { vi.setSystemTime(new Date('2026-12-04T11:00:00-03:00')); document.dispatchEvent(new Event('visibilitychange')) })
      expect(screen.queryByText('Jantar na vovó')).toBeNull()
    })
  })

  describe('compromissos dos filhos', () => {
    const MEMBROS_F: Membro[] = [...MEMBROS, { userId: 'bia', nome: 'Bia', papel: 'filho' }]
    const compF = (o: Partial<Compromisso> = {}) => comp({ titulo: 'Dentista', soAdultos: true, paraTodos: false, filhos: ['leo', 'bia'], ...o })

    it('o bloco "Ou para os filhos" lista os filhos da casa e avisa os que ainda não têm acesso', () => {
      render(<QuadroAgenda dias={[]} convites={[]} membros={MEMBROS_F} eu="ana" papel="adulto" hoje={HOJE} acoes={acoes()} dormentes={['bia']} />)
      fireEvent.click(screen.getByRole('button', { name: 'Novo compromisso' }))
      const bloco = screen.getByRole('group', { name: 'Ou para os filhos' })
      expect(bloco.textContent).toContain('Léo')
      expect(bloco.textContent).toContain('Bia(sem acesso ainda)')
      expect(bloco.textContent).not.toContain('Ana')
    })

    it('casa sem filhos: não há bloco de filhos', () => {
      render(<QuadroAgenda dias={[]} convites={[]} membros={[MEMBROS[0], MEMBROS[1]]} eu="ana" papel="adulto" hoje={HOJE} acoes={acoes()} />)
      fireEvent.click(screen.getByRole('button', { name: 'Novo compromisso' }))
      expect(screen.queryByRole('group', { name: 'Ou para os filhos' })).toBeNull()
    })

    it('marcar filhos esconde "só adultos" e "quem convidar", explica a regra e envia os filhos', async () => {
      const a = acoes()
      render(<QuadroAgenda dias={[]} convites={[]} membros={MEMBROS_F} eu="ana" papel="adulto" hoje={HOJE} acoes={a} />)
      fireEvent.click(screen.getByRole('button', { name: 'Novo compromisso' }))
      const bloco = screen.getByRole('group', { name: 'Ou para os filhos' })
      fireEvent.click(within(bloco).getByLabelText('Léo'))
      fireEvent.click(within(bloco).getByLabelText('Bia'))
      expect(screen.queryByLabelText(/Só adultos/)).toBeNull()
      expect(screen.queryByLabelText('Só algumas pessoas')).toBeNull()
      expect(screen.getByText(/Só os adultos veem este compromisso e recebem os avisos/)).toBeTruthy()
      fireEvent.change(screen.getByLabelText('Nome do compromisso'), { target: { value: 'Dentista' } })
      fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
      await waitFor(() => expect(a.criar).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'Dentista', filhos: ['leo', 'bia'], soAdultos: true, paraTodos: false, convidados: [] })))
      expect((a.criar as ReturnType<typeof vi.fn>).mock.calls[0][0]).not.toHaveProperty('paraQuem')
    })

    it('escolher um adulto desmarca os filhos, e marcar um filho tira o adulto', async () => {
      const a = acoes()
      render(<QuadroAgenda dias={[]} convites={[]} membros={MEMBROS_F} eu="ana" papel="adulto" hoje={HOJE} acoes={a} />)
      fireEvent.click(screen.getByRole('button', { name: 'Novo compromisso' }))
      const bloco = screen.getByRole('group', { name: 'Ou para os filhos' })
      fireEvent.click(within(bloco).getByLabelText('Léo'))
      fireEvent.change(screen.getByLabelText('Para quem'), { target: { value: 'beto' } })
      expect((within(bloco).getByLabelText('Léo') as HTMLInputElement).checked).toBe(false)
      fireEvent.click(within(bloco).getByLabelText('Bia'))
      expect((screen.getByLabelText('Para quem') as HTMLSelectElement).value).toBe('__filhos')
      fireEvent.change(screen.getByLabelText('Nome do compromisso'), { target: { value: 'Consulta' } })
      fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
      await waitFor(() => expect(a.criar).toHaveBeenCalled())
      const enviado = (a.criar as ReturnType<typeof vi.fn>).mock.calls[0][0]
      expect(enviado.filhos).toEqual(['bia'])
      expect(enviado).not.toHaveProperty('paraQuem')
    })

    it('desmarcar todos os filhos devolve as escolhas de sempre e não envia filhos', async () => {
      const a = acoes()
      render(<QuadroAgenda dias={[]} convites={[]} membros={MEMBROS_F} eu="ana" papel="adulto" hoje={HOJE} acoes={a} />)
      fireEvent.click(screen.getByRole('button', { name: 'Novo compromisso' }))
      const bloco = screen.getByRole('group', { name: 'Ou para os filhos' })
      fireEvent.click(within(bloco).getByLabelText('Léo'))
      fireEvent.click(within(bloco).getByLabelText('Léo'))
      expect((screen.getByLabelText('Toda a família') as HTMLInputElement).checked).toBe(true)
      fireEvent.change(screen.getByLabelText('Nome do compromisso'), { target: { value: 'Festa' } })
      fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
      await waitFor(() => expect(a.criar).toHaveBeenCalled())
      expect((a.criar as ReturnType<typeof vi.fn>).mock.calls[0][0]).not.toHaveProperty('filhos')
    })

    it('o cartão mostra "Para: Léo e Bia", sem botões de resposta e sem "Só adultos"', () => {
      render(<QuadroAgenda dias={dias(compF())} convites={[]} membros={MEMBROS_F} eu="ana" papel="adulto" hoje={HOJE} acoes={acoes()} />)
      expect(screen.getByText('Para: Léo e Bia')).toBeTruthy()
      expect(screen.queryByText('Só adultos')).toBeNull()
      expect(screen.queryByRole('button', { name: 'Vou' })).toBeNull()
    })

    it('editar compromisso de filhos: mostra os filhos marcados, deixa trocar e envia a lista nova', async () => {
      const a = acoes()
      render(<QuadroAgenda dias={dias(compF())} convites={[]} membros={MEMBROS_F} eu="ana" papel="adulto" hoje={HOJE} acoes={a} />)
      fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
      const bloco = screen.getByRole('group', { name: 'Filhos deste compromisso' })
      expect((within(bloco).getByLabelText('Léo') as HTMLInputElement).checked).toBe(true)
      expect(screen.queryByLabelText('Para quem')).toBeNull()
      expect(screen.queryByText(/Quem criou continua convidado/)).toBeNull()
      fireEvent.click(within(bloco).getByLabelText('Bia'))
      fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))
      await waitFor(() => expect(a.editar).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1', filhos: ['leo'], soAdultos: true, paraTodos: false })))
    })

    it('editar compromisso comum: sem bloco de filhos e sem filhos no envio', async () => {
      const a = acoes()
      render(<QuadroAgenda dias={dias(comp())} convites={CONVITES} membros={MEMBROS_F} eu="ana" papel="adulto" hoje={HOJE} acoes={a} />)
      fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
      expect(screen.queryByRole('group', { name: 'Filhos deste compromisso' })).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))
      await waitFor(() => expect(a.editar).toHaveBeenCalled())
      expect((a.editar as ReturnType<typeof vi.fn>).mock.calls[0][0]).not.toHaveProperty('filhos')
    })

    it('só o filho liberado, num compromisso de filhos, vê "Pedir alteração"', () => {
      const al = { pedir: vi.fn() } as never
      const { rerender } = render(<QuadroAgenda dias={dias(compF({ filhos: ['leo'] }))} convites={[]} membros={MEMBROS_F} eu="leo" papel="filho" hoje={HOJE} acoes={acoes()} acoesAlteracao={al} />)
      expect(screen.getByRole('button', { name: 'Pedir alteração' })).toBeTruthy()
      rerender(<QuadroAgenda dias={dias(comp())} convites={CONVITES} membros={MEMBROS_F} eu="leo" papel="filho" hoje={HOJE} acoes={acoes()} acoesAlteracao={al} />)
      expect(screen.queryByRole('button', { name: 'Pedir alteração' })).toBeNull()
      rerender(<QuadroAgenda dias={dias(compF())} convites={[]} membros={MEMBROS_F} eu="ana" papel="adulto" hoje={HOJE} acoes={acoes()} acoesAlteracao={al} />)
      expect(screen.queryByRole('button', { name: 'Pedir alteração' })).toBeNull()
    })

    it('o filho liberado vê "Para: você", sem editar, apagar, custo nem resposta', () => {
      render(<QuadroAgenda dias={dias(compF({ filhos: ['leo'] }))} convites={[]} membros={MEMBROS_F} eu="leo" papel="filho" hoje={HOJE} acoes={acoes()} custos={[{ compromissoId: 'c1', valor: 90, categoria: 'Saúde' }]} />)
      expect(screen.getByText('Para: você')).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Apagar' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Novo compromisso' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Vou' })).toBeNull()
      expect(screen.queryByText(/Custo previsto/)).toBeNull()
    })
  })
})
