import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }), usePathname: () => '/contas/pagar', useSearchParams: () => new URLSearchParams() }))
vi.mock('@/app/contas/acoes', () => ({
  criarContaAPagarAcao: vi.fn(), editarContaAPagarAcao: vi.fn(), encerrarContaAPagarAcao: vi.fn(),
  excluirContaAPagarAcao: vi.fn(), marcarContaPagaAcao: vi.fn(), desmarcarContaPagaAcao: vi.fn(),
  confirmarPagamentoExtratoAcao: vi.fn(), recusarSugestaoAcao: vi.fn(), resolverDuplicidadeAcao: vi.fn(), vincularAoExtratoAcao: vi.fn(),
  definirValorDoMesAcao: vi.fn(), voltarAoEstimadoAcao: vi.fn(),
}))
vi.mock('@/components/MenuLev', () => ({ MenuLev: () => null }))
vi.mock('@/components/MenuAcoes', () => ({ MenuAcoes: () => null }))

import type { AcoesContasAPagar } from '@/hooks/useContasAPagar'
import type { Candidata, Correspondencia } from '@/lib/financas/contas-a-pagar-extrato'
import { linhaDeFatura, resumirContas, type OcorrenciaConta } from '@/lib/financas/contas-a-pagar'
import { PainelContasAPagar } from './PainelContasAPagar'

const HOJE = '2026-12-04'
const base = { tipo: 'conta' as const, grupo: 'Moradia', sub: null, recorrencia: 'mensal' as const, competencia: '2026-12' }
const luz: OcorrenciaConta = { ...base, contaId: 'a', nome: 'Luz', vencimento: '2026-12-10', valorEstimado: 120, valorDaConta: 120, ajustadoNoMes: false, pagamento: null, situacao: 'a_vencer' }
const agua: OcorrenciaConta = { ...base, contaId: 'b', nome: 'Água', vencimento: '2026-12-02', valorEstimado: 80, valorDaConta: 80, ajustadoNoMes: false, pagamento: null, situacao: 'atrasada' }
const internet: OcorrenciaConta = {
  ...base, contaId: 'c', nome: 'Internet', vencimento: '2026-12-01', valorEstimado: 100, valorDaConta: 100, ajustadoNoMes: false, situacao: 'paga',
  pagamento: { contaId: 'c', competencia: '2026-12', valorReal: 99.9, pagoEm: '2026-12-01', forma: 'banco', transacaoId: null },
}
const antiga: OcorrenciaConta = { ...base, contaId: 'd', nome: 'Gás', competencia: '2026-11', vencimento: '2026-11-20', valorEstimado: 60, valorDaConta: 60, ajustadoNoMes: false, pagamento: null, situacao: 'atrasada' }
const fatura = linhaDeFatura({ cartaoId: 'k1', nome: 'Fatura Nubank', competencia: '2026-12', vencimento: '2026-12-07', valor: 900, paga: false }, HOJE)

const ok = async () => ({ ok: true as const })
const acoesFalsas = (): AcoesContasAPagar => ({ criar: vi.fn(ok), editar: vi.fn(ok), encerrar: vi.fn(ok), excluir: vi.fn(ok), marcar: vi.fn(ok), desmarcar: vi.fn(ok), confirmarExtrato: vi.fn(ok), recusar: vi.fn(ok), duplicidade: vi.fn(ok), vincular: vi.fn(ok), valorDoMes: vi.fn(ok), voltarAoEstimado: vi.fn(ok) }) as unknown as AcoesContasAPagar

function montar(acoes = acoesFalsas(), extras: Partial<Parameters<typeof PainelContasAPagar>[0]> = {}) {
  const doMes = [internet, agua, luz, fatura]
  const atrasadas = [antiga]
  render(
    <PainelContasAPagar
      mes={{ atual: '2026-12', hoje: '2026-12', limite: '2027-12' }}
      doMes={doMes}
      atrasadas={atrasadas}
      resumo={resumirContas([...atrasadas, ...doMes])}
      grupos={['Moradia', 'Mercado']}
      manuais={[{ id: 'm1', nome: 'Dinheiro' }]}
      hoje={HOJE}
      acoes={acoes}
      {...extras}
    />,
  )
  return acoes
}

describe('PainelContasAPagar', () => {
  it('a aba não leva mais o card de avisos no celular (ele fica em Configurações)', () => {
    montar()
    expect(screen.queryByText('Avisos no celular')).toBeNull()
  })
  it('mostra o que falta (pelo estimado), o já pago (pelo real) e as atrasadas', () => {
    montar()
    // falta: gás 60 + água 80 + luz 120 + fatura 900 = 1.160; pago: 99,90
    expect(screen.getByText(/1\.160,00/)).toBeTruthy()
    expect(screen.getAllByText(/99,90/)).toHaveLength(2) // no resumo e na linha da Internet
    expect(screen.getByText(/4 contas, 2 atrasadas/)).toBeTruthy()
    const atrasadas = screen.getByRole('region', { name: /Atrasadas de meses anteriores/ })
    expect(within(atrasadas).getByText('Gás')).toBeTruthy()
    expect(within(atrasadas).getByText('Venceu 20/11')).toBeTruthy()
  })

  it('cada linha diz a situação; a fatura do cartão abre o cartão e não tem botão de pagar', () => {
    montar()
    expect(screen.getByText('Paga em 01/12')).toBeTruthy()
    expect(screen.getByText('Vence 10/12')).toBeTruthy()
    const link = screen.getByRole('link', { name: /Fatura Nubank/ })
    expect(link.getAttribute('href')).toBe('/contas/cartao/k1?mes=2026-12')
    expect(screen.queryByRole('button', { name: 'Pagar Fatura Nubank' })).toBeNull()
    expect(screen.getByLabelText('Paga')).toBeTruthy()
  })

  it('pagar pelo banco: valor em branco, só envia a forma e o mês', async () => {
    const acoes = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Pagar Luz' }))
    await userEvent.click(screen.getByRole('button', { name: 'Pago pelo banco' }))
    await waitFor(() => expect(acoes.marcar).toHaveBeenCalledTimes(1))
    expect(acoes.marcar).toHaveBeenCalledWith({ contaId: 'a', competencia: '2026-12', forma: 'banco', valorReal: '', pagoEm: HOJE, contaManualId: undefined })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('pagar em dinheiro com valor real e conta manual', async () => {
    const acoes = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Pagar Água' }))
    await userEvent.type(screen.getByLabelText(/Valor pago/), '77,50')
    await userEvent.click(screen.getByRole('button', { name: /Pago em dinheiro/ }))
    await waitFor(() => expect(acoes.marcar).toHaveBeenCalledWith({ contaId: 'b', competencia: '2026-12', forma: 'dinheiro', valorReal: '77,50', pagoEm: HOJE, contaManualId: 'm1' }))
  })

  it('mostra o erro do servidor e mantém a folha aberta', async () => {
    const acoes = acoesFalsas()
    ;(acoes.marcar as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: false, erro: 'Esta conta já está marcada como paga neste mês.' })
    montar(acoes)
    await userEvent.click(screen.getByRole('button', { name: 'Pagar Luz' }))
    await userEvent.click(screen.getByRole('button', { name: 'Pago pelo banco' }))
    expect((await screen.findByRole('alert')).textContent).toContain('já está marcada')
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('desmarcar uma conta paga e avisar quando o gasto em dinheiro também sai', async () => {
    const acoes = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Opções de Internet' }))
    await userEvent.click(screen.getByRole('button', { name: 'Desmarcar como paga' }))
    await waitFor(() => expect(acoes.desmarcar).toHaveBeenCalledWith({ contaId: 'c', competencia: '2026-12' }))
  })

  it('encerrar a partir do mês seguinte e excluir com confirmação', async () => {
    const acoes = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Opções de Luz' }))
    await userEvent.click(screen.getByRole('button', { name: 'Encerrar a partir deste mês' }))
    await waitFor(() => expect(acoes.encerrar).toHaveBeenCalledWith({ id: 'a', mes: '2027-01' }))
    await userEvent.click(screen.getByRole('button', { name: 'Opções de Luz' }))
    await userEvent.click(screen.getByRole('button', { name: 'Excluir conta' }))
    expect(acoes.excluir).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Sim, excluir a conta' }))
    await waitFor(() => expect(acoes.excluir).toHaveBeenCalledWith('a'))
  })

  it('valor deste mês: muda só o mês aberto; conta paga não oferece', async () => {
    const acoes = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Opções de Luz' }))
    expect(screen.getByText(/Os outros meses continuam com o estimado de R\$\s?120,00/)).toBeTruthy()
    const campo = screen.getByLabelText(/Valor deste mês/)
    await userEvent.clear(campo)
    await userEvent.type(campo, '98,40')
    await userEvent.click(screen.getByRole('button', { name: /Salvar o valor de/ }))
    await waitFor(() => expect(acoes.valorDoMes).toHaveBeenCalledWith({ contaId: 'a', competencia: '2026-12', valor: '98,40' }))
    expect(screen.queryByRole('button', { name: /Voltar ao estimado/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Opções de Internet' }))
    expect(screen.queryByLabelText(/Valor deste mês/)).toBeNull()
  })

  it('mês com valor próprio: a linha avisa, o valor sai sem "~" e dá para voltar ao estimado', async () => {
    const acoes = acoesFalsas()
    const ajustada: OcorrenciaConta = { ...luz, valorEstimado: 98.4, valorDaConta: 120, ajustadoNoMes: true }
    render(<PainelContasAPagar mes={{ atual: '2026-12', hoje: '2026-12', limite: '2027-12' }} doMes={[ajustada]} atrasadas={[]} resumo={resumirContas([ajustada])} grupos={['Moradia']} manuais={[]} hoje={HOJE} acoes={acoes} />)
    expect(screen.getByText(/valor do mês/)).toBeTruthy()
    expect(screen.queryByText(/~R\$\s?98,40/)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Opções de Luz' }))
    expect((screen.getByLabelText(/Valor estimado/) as HTMLInputElement).value).toBe('120')
    await userEvent.click(screen.getByRole('button', { name: /Voltar ao estimado/ }))
    await waitFor(() => expect(acoes.voltarAoEstimado).toHaveBeenCalledWith({ contaId: 'a', competencia: '2026-12' }))
  })

  it('nova conta mensal: envia os campos digitados', async () => {
    const acoes = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Nova conta' }))
    await userEvent.type(screen.getByLabelText('Nome'), 'Internet')
    await userEvent.type(screen.getByLabelText(/Dia do vencimento/), '15')
    await userEvent.type(screen.getByLabelText(/Valor estimado/), '99,90')
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar conta' }))
    await waitFor(() => expect(acoes.criar).toHaveBeenCalledWith({ nome: 'Internet', grupo: 'Moradia', sub: '', recorrencia: 'mensal', dia: '15', mes: '1', data: '', valorEstimado: '99,90' }))
  })

  it('nova conta avulsa pede a data, anual pede o mês', async () => {
    montar()
    await userEvent.click(screen.getByRole('button', { name: 'Nova conta' }))
    await userEvent.click(screen.getByLabelText('Uma vez'))
    expect(screen.getByLabelText('Vence em')).toBeTruthy()
    expect(screen.queryByLabelText(/Dia do vencimento/)).toBeNull()
    await userEvent.click(screen.getByLabelText('Todo ano'))
    expect(screen.getByLabelText('Mês')).toBeTruthy()
  })

  it('sem nenhuma conta, convida a cadastrar a primeira', () => {
    montar(acoesFalsas(), { doMes: [], atrasadas: [], resumo: resumirContas([]) })
    expect(screen.getByText(/Nenhuma conta para este mês/)).toBeTruthy()
    expect(screen.getByText('Tudo pago')).toBeTruthy()
  })

  const sugestao: Correspondencia = { tipo: 'sugestao', contaId: 'a', competencia: '2026-12', transacaoId: 't1', descricao: 'ENEL', dia: '2026-12-09', valor: 118.4 }
  const duplicidade: Correspondencia = { tipo: 'duplicidade', contaId: 'c', competencia: '2026-12', transacaoId: 't2', descricao: 'NET SERVICOS', dia: '2026-12-02', valor: 99.9 }

  it('sugestão do extrato: mostra a saída achada e confirma com um toque', async () => {
    const acoes = montar(acoesFalsas(), { correspondencias: [sugestao] })
    expect(screen.getByText(/Parece paga:/)).toBeTruthy()
    expect(screen.getByText(/ENEL · R\$\s*118,40 em 09\/12/)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(acoes.confirmarExtrato).toHaveBeenCalledWith({ contaId: 'a', competencia: '2026-12', transacaoId: 't1' }))
  })

  it('"Não é essa" guarda a recusa', async () => {
    const acoes = montar(acoesFalsas(), { correspondencias: [sugestao] })
    await userEvent.click(screen.getByRole('button', { name: 'Não é essa' }))
    await waitFor(() => expect(acoes.recusar).toHaveBeenCalledWith({ contaId: 'a', competencia: '2026-12', transacaoId: 't1' }))
  })

  it('duplicidade: explica e oferece "É o mesmo" e "São dois"', async () => {
    const acoes = montar(acoesFalsas(), { correspondencias: [duplicidade] })
    expect(screen.getByText(/Parece o mesmo pagamento:/)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'É o mesmo' }))
    await waitFor(() => expect(acoes.duplicidade).toHaveBeenCalledWith({ contaId: 'c', competencia: '2026-12', transacaoId: 't2', mesmo: true }))
    await userEvent.click(screen.getByRole('button', { name: 'São dois' }))
    await waitFor(() => expect(acoes.duplicidade).toHaveBeenLastCalledWith({ contaId: 'c', competencia: '2026-12', transacaoId: 't2', mesmo: false }))
  })

  it('mostra o erro do servidor no aviso', async () => {
    const acoes = acoesFalsas()
    ;(acoes.confirmarExtrato as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: false, erro: 'Essa movimentação já está ligada a outro pagamento.' })
    montar(acoes, { correspondencias: [sugestao] })
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect((await screen.findByRole('alert')).textContent).toContain('já está ligada')
  })

  it('sem correspondência, nenhum aviso', () => {
    montar()
    expect(screen.queryByText(/Parece/)).toBeNull()
  })
})

describe('PainelContasAPagar: vincular a um lançamento', () => {
  const enel: Candidata = { id: 't-enel', dia: '2026-12-09', valor: 118.4, descricao: 'ENEL DISTRIBUICAO', grupo: 'Moradia', sub: null, categoria: 'grupo' }
  const mercado: Candidata = { id: 't-mercado', dia: '2026-12-08', valor: 45, descricao: 'MERCADO CENTRAL', grupo: 'Mercado', sub: null, categoria: null }

  it('conta aberta: escolhe a saída, confere o texto e vincula só depois do toque em Vincular', async () => {
    const acoes = montar(acoesFalsas(), { candidatas: { 'a|2026-12': [enel, mercado] } })
    await userEvent.click(screen.getByRole('button', { name: 'Opções de Luz' }))
    await userEvent.click(screen.getByRole('button', { name: 'Vincular a um lançamento' }))
    expect(screen.getByText(/marcada como paga pelo banco, com o valor e o dia do lançamento/)).toBeTruthy()
    expect(screen.getByText(/Mesmo grupo/)).toBeTruthy()
    const vincular = screen.getByRole('button', { name: 'Vincular' }) as HTMLButtonElement
    expect(vincular.disabled).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: /ENEL DISTRIBUICAO/ }))
    expect(acoes.vincular).not.toHaveBeenCalled()
    await userEvent.click(vincular)
    await waitFor(() => expect(acoes.vincular).toHaveBeenCalledWith({ contaId: 'a', competencia: '2026-12', transacaoId: 't-enel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('conta paga pelo banco sem ligação: oferece "Vincular ao extrato" e avisa que o valor e o dia mudam', async () => {
    const acoes = montar(acoesFalsas(), { candidatas: { 'c|2026-12': [enel] } })
    await userEvent.click(screen.getByRole('button', { name: 'Opções de Internet' }))
    await userEvent.click(screen.getByRole('button', { name: 'Vincular ao extrato' }))
    expect(screen.getByText(/passam a ser os do lançamento/)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: /ENEL DISTRIBUICAO/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Vincular' }))
    await waitFor(() => expect(acoes.vincular).toHaveBeenCalledWith({ contaId: 'c', competencia: '2026-12', transacaoId: 't-enel' }))
  })

  it('sem candidatas na conta (já ligada, em dinheiro ou fatura), o botão nem aparece', async () => {
    montar(acoesFalsas(), { candidatas: { 'a|2026-12': [enel] } })
    await userEvent.click(screen.getByRole('button', { name: 'Opções de Internet' }))
    expect(screen.queryByRole('button', { name: 'Vincular ao extrato' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Vincular a um lançamento' })).toBeNull()
  })

  it('sem nenhuma saída parecida, explica e não deixa vincular', async () => {
    montar(acoesFalsas(), { candidatas: { 'a|2026-12': [] } })
    await userEvent.click(screen.getByRole('button', { name: 'Opções de Luz' }))
    await userEvent.click(screen.getByRole('button', { name: 'Vincular a um lançamento' }))
    expect(screen.getByText(/Não encontrei saídas recentes/)).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Vincular' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('erro do servidor aparece e a folha continua aberta', async () => {
    const acoes = acoesFalsas()
    acoes.vincular = vi.fn(async () => ({ ok: false as const, erro: 'Essa movimentação já está ligada a outro pagamento.' })) as unknown as AcoesContasAPagar['vincular']
    montar(acoes, { candidatas: { 'a|2026-12': [enel] } })
    await userEvent.click(screen.getByRole('button', { name: 'Opções de Luz' }))
    await userEvent.click(screen.getByRole('button', { name: 'Vincular a um lançamento' }))
    await userEvent.click(screen.getByRole('button', { name: /ENEL DISTRIBUICAO/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Vincular' }))
    expect((await screen.findByRole('alert')).textContent).toContain('já está ligada a outro pagamento')
    expect(screen.getByRole('dialog')).toBeTruthy()
  })
})
