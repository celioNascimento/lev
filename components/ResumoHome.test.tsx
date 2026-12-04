import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FichasDoResumo, ProjetosAtivos, type FichaId } from './ResumoHome'

const projetos = {
  faltaNoMes: 1000,
  projetos: [
    { id: 'p1', nome: 'Reforma', previsto: 3000, gasto: 1000, falta: 2000 },
    { id: 'p2', nome: 'Viagem', previsto: 500, gasto: 650, falta: -150 },
  ],
}

const ORDEM: FichaId[] = ['saldo', 'fatura', 'falta-pagar', 'investimentos', 'falta-projetos']

// A tela inicial completa: as fichas (na ordem pedida) e a lista dos projetos.
function Tela({ ordem = ORDEM, ...dados }: Omit<Parameters<typeof FichasDoResumo>[0], 'ordem'> & { ordem?: FichaId[] }) {
  return (
    <>
      <FichasDoResumo ordem={ordem} {...dados} />
      <ProjetosAtivos projetos={dados.projetos} />
    </>
  )
}

describe('blocos do resumo', () => {
  it('cada assunto em seu card, com link para a tela', () => {
    render(<Tela saldoContas={5400} fatura={900} investimentos={20000} projetos={null} />)
    const r = within(screen.getByRole('region', { name: 'Resumo das contas' }))
    expect(r.getByText('Contas').previousElementSibling?.textContent).toMatch(/5\.400,00/)
    expect(r.getByText('Fatura em aberto').previousElementSibling?.textContent).toMatch(/900,00/)
    expect(r.getByText('Investimentos').previousElementSibling?.textContent).toMatch(/20\.000,00/)
    expect(r.getByRole('link', { name: /Investimentos/ }).getAttribute('href')).toBe('/contas/investimentos')
  })

  it('quem não tem cartão ou investimento não vê esses cards', () => {
    render(<Tela saldoContas={100} fatura={null} investimentos={null} projetos={null} />)
    expect(screen.queryByText('Fatura em aberto')).toBeNull()
    expect(screen.queryByText('Investimentos')).toBeNull()
  })

  it('os projetos ganham um bloco com o que falta no mês, ao lado dos de dinheiro', () => {
    render(<Tela saldoContas={100} fatura={null} investimentos={null} projetos={projetos} />)
    const r = within(screen.getByRole('region', { name: 'Resumo das contas' }))
    expect(r.getByText('Falta nos projetos').previousElementSibling?.textContent).toMatch(/1\.000,00/)
    expect(r.getByRole('link', { name: /Falta nos projetos/ }).getAttribute('href')).toBe('/projetos')
  })

  it('lista os projetos com o que falta e avisa quando passou do previsto', () => {
    render(<Tela saldoContas={null} fatura={null} investimentos={null} projetos={projetos} />)
    const s = within(screen.getByRole('region', { name: 'Resumo dos projetos' }))
    expect(s.getByText(/Ainda deve sair R\$\s*1\.000,00 neste mês/)).toBeTruthy()
    expect(s.getByText(/Falta R\$\s*2\.000,00/)).toBeTruthy()
    expect(s.getByText(/Passou R\$\s*150,00/)).toBeTruthy()
    expect(s.getByText(/Gasto R\$\s*1\.000,00 de R\$\s*3\.000,00 previstos/)).toBeTruthy()
    expect(s.getByRole('link', { name: 'Abrir o projeto Reforma' }).getAttribute('href')).toBe('/projetos/p1')
  })

  it('sem nada a pagar dos projetos no mês, diz isso', () => {
    render(<Tela saldoContas={null} fatura={null} investimentos={null} projetos={{ ...projetos, faltaNoMes: 0 }} />)
    expect(screen.getByText('Nada a pagar dos projetos neste mês')).toBeTruthy()
  })

  it('projeto sem orçamento avisa que não há previsto', () => {
    render(<Tela saldoContas={null} fatura={null} investimentos={null} projetos={{ faltaNoMes: 0, projetos: [{ id: 'p', nome: 'Novo', previsto: 0, gasto: 0, falta: 0 }] }} />)
    expect(screen.getByText('Sem orçamento previsto ainda')).toBeTruthy()
  })

  it('sem nenhum dado, não desenha nada', () => {
    const { container } = render(<Tela saldoContas={null} fatura={null} investimentos={null} projetos={{ faltaNoMes: 0, projetos: [] }} />)
    expect(container.firstChild).toBeNull()
  })

  it('contas a pagar: bloco com o que falta e o aviso de atrasadas', () => {
    render(<Tela saldoContas={100} fatura={null} investimentos={null} projetos={null} contasAPagar={{ falta: 850, atrasadas: 2 }} />)
    const r = within(screen.getByRole('region', { name: 'Resumo das contas' }))
    expect(r.getByText('Falta pagar · 2 atrasadas').previousElementSibling?.textContent).toMatch(/850,00/)
    expect(r.getByRole('link', { name: /Falta pagar/ }).getAttribute('href')).toBe('/contas/pagar')
  })

  it('contas a pagar em dia: só "Falta pagar"; sem contas cadastradas, não aparece', () => {
    const { unmount } = render(<Tela saldoContas={100} fatura={null} investimentos={null} projetos={null} contasAPagar={{ falta: 0, atrasadas: 0 }} />)
    expect(screen.getByText('Falta pagar')).toBeTruthy()
    unmount()
    render(<Tela saldoContas={100} fatura={null} investimentos={null} projetos={null} />)
    expect(screen.queryByText(/Falta pagar/)).toBeNull()
  })

  it('as fichas seguem a ordem escolhida e só aparece a que a pessoa ligou', () => {
    render(<Tela saldoContas={100} fatura={900} investimentos={20000} projetos={null} contasAPagar={{ falta: 850, atrasadas: 0 }} ordem={['falta-pagar', 'saldo']} />)
    const r = within(screen.getByRole('region', { name: 'Resumo das contas' }))
    expect(r.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/contas/pagar', '/contas'])
    expect(r.queryByText('Fatura em aberto')).toBeNull()
    expect(r.queryByText('Investimentos')).toBeNull()
  })

  it('sem nenhuma ficha ligada, a grade não é desenhada', () => {
    const { container } = render(<FichasDoResumo ordem={[]} saldoContas={100} fatura={null} investimentos={null} projetos={null} />)
    expect(container.firstChild).toBeNull()
  })
})
