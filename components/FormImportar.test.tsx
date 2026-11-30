import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FormImportar } from './FormImportar'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/importar/acoes', () => ({ previaImportacaoAcao: vi.fn(), confirmarImportacaoAcao: vi.fn() }))

const destinos = [{ id: 'c1', nome: 'Nubank', tipo: 'BANK' as const }, { id: 'c2', nome: 'Nubank (cartão)', tipo: 'CREDIT' as const }]
const arquivo = (name: string, texto = 'x') => ({ name, size: texto.length, text: async () => texto })
const linha = { data: '2026-08-07', valor: -80, descricao: 'Padaria', idExterno: 'a', categoria: 'Eating out', renda: false }
const arquivoPrevia = (sobre = {}) => ({ nome: 'ago.csv', formato: 'conta-csv', erro: null, novas: [linha], repetidas: 2, ignoradas: 0, invalidas: [], porMes: [{ mes: '2026-08', quantidade: 1, total: -80 }], rendas: 0, mesFatura: null, ...sobre })
const previa = (arquivos = [arquivoPrevia()], contaTipo = 'BANK') => ({ ok: true as const, dados: { contaNome: 'Nubank', contaTipo, arquivos } })

function escolher(...fs: ReturnType<typeof arquivo>[]) {
  fireEvent.change(screen.getByLabelText(/Arquivos do Nubank/), { target: { files: fs } })
}

describe('FormImportar', () => {
  it('lê os arquivos, mostra a prévia sem gravar e só grava ao tocar em Importar', async () => {
    const acoes = { previa: vi.fn().mockResolvedValue(previa()), confirmar: vi.fn().mockResolvedValue({ ok: true, dados: [{ arquivo: 'ago.csv', gravadas: 1 }] }) }
    render(<FormImportar destinos={destinos} acoes={acoes} />)
    escolher(arquivo('ago.csv', 'conteudo'))
    expect(await screen.findByText(/Nada foi gravado ainda/)).toBeTruthy()
    expect(acoes.previa).toHaveBeenCalledWith({ contaId: 'c1', arquivos: [{ nome: 'ago.csv', texto: 'conteudo' }] })
    expect(acoes.confirmar).not.toHaveBeenCalled()
    expect(screen.getByText(/1 novo · 2 já existem/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Importar' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/1 lançamentos importados de 1 arquivo/))
    expect(acoes.confirmar).toHaveBeenCalledWith({ contaId: 'c1', arquivos: [{ nome: 'ago.csv', texto: 'conteudo' }], mesesFatura: {} })
    expect(refresh).toHaveBeenCalled()
  })

  it('mostra o erro da prévia e volta a pedir arquivos', async () => {
    const acoes = { previa: vi.fn().mockResolvedValue({ ok: false, erro: 'Escolha uma conta do banco.' }), confirmar: vi.fn() }
    render(<FormImportar destinos={destinos} acoes={acoes} />)
    escolher(arquivo('a.csv'))
    expect((await screen.findByRole('alert')).textContent).toMatch(/Escolha uma conta/)
    expect(screen.queryByRole('button', { name: 'Importar' })).toBeNull()
  })

  it('recusa arquivo grande demais no aparelho, sem chamar o servidor', async () => {
    const acoes = { previa: vi.fn(), confirmar: vi.fn() }
    render(<FormImportar destinos={destinos} acoes={acoes} />)
    escolher({ name: 'enorme.csv', size: 3_000_000, text: async () => '' })
    expect((await screen.findByRole('alert')).textContent).toMatch(/grande demais/)
    expect(acoes.previa).not.toHaveBeenCalled()
  })

  it('cartão: pede o mês da fatura, usa o do nome do arquivo e deixa trocar', async () => {
    const acoes = {
      previa: vi.fn().mockResolvedValue(previa([arquivoPrevia({ nome: 'Nubank_2026-11-07.csv', mesFatura: '2026-11' })], 'CREDIT')),
      confirmar: vi.fn().mockResolvedValue({ ok: true, dados: [{ arquivo: 'Nubank_2026-11-07.csv', gravadas: 1 }] }),
    }
    render(<FormImportar destinos={destinos} acoes={acoes} />)
    fireEvent.change(screen.getByLabelText('Conta que vai receber'), { target: { value: 'c2' } })
    escolher(arquivo('Nubank_2026-11-07.csv'))
    const mes = (await screen.findByLabelText(/Mês da fatura/)) as HTMLInputElement
    expect(mes.value).toBe('2026-11')
    fireEvent.change(mes, { target: { value: '2026-12' } })
    fireEvent.click(screen.getByRole('button', { name: 'Importar' }))
    await waitFor(() => expect(acoes.confirmar).toHaveBeenCalledWith(expect.objectContaining({ contaId: 'c2', mesesFatura: { 'Nubank_2026-11-07.csv': '2026-12' } })))
  })

  it('cartão sem mês da fatura: o botão fica desligado', async () => {
    const acoes = { previa: vi.fn().mockResolvedValue(previa([arquivoPrevia({ nome: 'fatura.csv', mesFatura: null })], 'CREDIT')), confirmar: vi.fn() }
    render(<FormImportar destinos={destinos} acoes={acoes} />)
    fireEvent.change(screen.getByLabelText('Conta que vai receber'), { target: { value: 'c2' } })
    escolher(arquivo('fatura.csv'))
    await screen.findByLabelText(/Mês da fatura/)
    expect((screen.getByRole('button', { name: 'Importar' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('tudo já existe: botão desligado e aviso', async () => {
    const acoes = { previa: vi.fn().mockResolvedValue(previa([arquivoPrevia({ novas: [], porMes: [] })])), confirmar: vi.fn() }
    render(<FormImportar destinos={destinos} acoes={acoes} />)
    escolher(arquivo('ago.csv'))
    await screen.findByText(/Nada foi gravado ainda/)
    expect((screen.getByRole('button', { name: 'Importar' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('arquivo com erro aparece na prévia com o motivo', async () => {
    const acoes = { previa: vi.fn().mockResolvedValue(previa([arquivoPrevia({ nome: 'x.txt', formato: null, erro: 'Não reconheci esse arquivo.', novas: [], porMes: [] })])), confirmar: vi.fn() }
    render(<FormImportar destinos={destinos} acoes={acoes} />)
    escolher(arquivo('x.txt'))
    expect((await screen.findByText(/Não reconheci/)).textContent).toMatch(/Não reconheci/)
  })

  it('erro ao gravar mantém a prévia para tentar de novo', async () => {
    const acoes = { previa: vi.fn().mockResolvedValue(previa()), confirmar: vi.fn().mockResolvedValue({ ok: false, erro: 'Não foi possível importar agora.' }) }
    render(<FormImportar destinos={destinos} acoes={acoes} />)
    escolher(arquivo('ago.csv'))
    fireEvent.click(await screen.findByRole('button', { name: 'Importar' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/Não foi possível/)
    expect(screen.getByRole('button', { name: 'Importar' })).toBeTruthy()
  })

  it('sem contas do banco, explica o que fazer', () => {
    render(<FormImportar destinos={[]} acoes={{ previa: vi.fn(), confirmar: vi.fn() }} />)
    expect(screen.getByText(/Conecte um banco/)).toBeTruthy()
  })
})
