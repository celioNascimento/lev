import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FormNovaCategoria, LinhaCategoria } from './GerenciarCategorias'
import { PainelCategorias } from './PainelCategorias'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ criarCategoriaAcao: vi.fn(), renomearCategoriaAcao: vi.fn(), apagarCategoriaAcao: vi.fn(), criarCategoriaRendaAcao: vi.fn(), renomearCategoriaRendaAcao: vi.fn(), apagarCategoriaRendaAcao: vi.fn() }))

const ok = async () => ({ ok: true as const })

describe('FormNovaCategoria', () => {
  it('envia o nome e limpa o campo quando dá certo', async () => {
    const criar = vi.fn(ok)
    render(<FormNovaCategoria acoes={{ criar }} />)
    const campo = screen.getByLabelText('Nome da nova categoria') as HTMLInputElement
    await userEvent.type(campo, 'Academia')
    await userEvent.click(screen.getByRole('button', { name: 'Criar categoria' }))
    expect(criar).toHaveBeenCalledWith({ nome: 'Academia' })
    expect(await screen.findByText('Salvo.')).toBeTruthy()
    expect(campo.value).toBe('')
  })
  it('mostra o erro e mantém o que foi digitado', async () => {
    const criar = vi.fn(async () => ({ ok: false as const, erro: 'Já existe uma categoria com esse nome.' }))
    render(<FormNovaCategoria acoes={{ criar }} />)
    await userEvent.type(screen.getByLabelText('Nome da nova categoria'), 'Mercado')
    await userEvent.click(screen.getByRole('button', { name: 'Criar categoria' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/Já existe/)
    expect((screen.getByLabelText('Nome da nova categoria') as HTMLInputElement).value).toBe('Mercado')
  })
})

describe('LinhaCategoria', () => {
  it('mostra quantas compras tem', () => {
    render(<ul><LinhaCategoria nome="Padaria" compras={3} acoes={{ renomear: vi.fn(ok), apagar: vi.fn(ok) }} /></ul>)
    expect(screen.getByText('3 compras nos últimos meses')).toBeTruthy()
  })
  it('renomeia e volta para a lista', async () => {
    const renomear = vi.fn(ok)
    render(<ul><LinhaCategoria nome="Padaria" compras={1} acoes={{ renomear, apagar: vi.fn(ok) }} /></ul>)
    await userEvent.click(screen.getByRole('button', { name: /Renomear Padaria/ }))
    const campo = screen.getByLabelText('Novo nome de Padaria')
    await userEvent.clear(campo)
    await userEvent.type(campo, 'Padaria e café')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar nome' }))
    expect(renomear).toHaveBeenCalledWith({ de: 'Padaria', para: 'Padaria e café' })
    expect(await screen.findByRole('button', { name: /Renomear Padaria/ })).toBeTruthy()
  })
  it('pede confirmação antes de apagar e explica o que acontece', async () => {
    const apagar = vi.fn(ok)
    render(<ul><LinhaCategoria nome="Pet" compras={0} acoes={{ renomear: vi.fn(ok), apagar }} /></ul>)
    await userEvent.click(screen.getByRole('button', { name: /Apagar Pet/ }))
    expect(apagar).not.toHaveBeenCalled()
    expect(screen.getByText(/voltam para a categoria automática/)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Apagar categoria' }))
    expect(apagar).toHaveBeenCalledWith({ nome: 'Pet' })
  })
  it('cancelar não muda nada', async () => {
    const apagar = vi.fn(ok)
    render(<ul><LinhaCategoria nome="Pet" compras={0} acoes={{ renomear: vi.fn(ok), apagar }} /></ul>)
    await userEvent.click(screen.getByRole('button', { name: /Apagar Pet/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(apagar).not.toHaveBeenCalled()
    expect(screen.getByText('Pet', { selector: 'span.block' })).toBeTruthy()
  })
})

describe('PainelCategorias', () => {
  it('separa as suas das do Levia e explica quando ainda não há nenhuma sua', () => {
    render(<PainelCategorias proprias={[]} doLev={['Mercado', 'Saúde']} />)
    expect(screen.getByText(/ainda não criou nenhuma/)).toBeTruthy()
    expect(screen.getByText('Saúde')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar para Configurações' }).getAttribute('href')).toBe('/contas/configuracoes')
  })
})

describe('categorias de renda', () => {
  it('FormNovaCategoria de renda usa o texto de renda', () => {
    render(<FormNovaCategoria tipo="renda" acoes={{ criar: vi.fn(ok) }} />)
    expect(screen.getByLabelText('Nome da nova categoria de renda')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Criar categoria de renda' })).toBeTruthy()
  })

  it('LinhaCategoria de renda conta entradas, não compras', () => {
    render(<ul><LinhaCategoria tipo="renda" nome="Projeto PQF" compras={3} acoes={{ renomear: vi.fn(ok), apagar: vi.fn(ok) }} /></ul>)
    expect(screen.getByText('3 entradas nos últimos meses')).toBeTruthy()
  })
})
