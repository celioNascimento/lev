import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ItemOrcamento } from './ItemOrcamento'
import { PainelProjeto } from './PainelProjeto'
import { montarOrcamento } from '@/lib/projetos/orcamento'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }))
vi.mock('@/app/projetos/acoes', () => ({
  criarItemProjetoAcao: vi.fn(), apagarItemProjetoAcao: vi.fn(), salvarPrevistoAcao: vi.fn(), removerPrevistoAcao: vi.fn(),
  atualizarProjetoAcao: vi.fn(), salvarNotaMesAcao: vi.fn(), apagarProjetoAcao: vi.fn(), adicionarLinksItemAcao: vi.fn(), apagarLinkItemAcao: vi.fn(), escolherLinkItemAcao: vi.fn(),
}))

const projeto = { id: 'p1', nome: 'Reforma', tipo: 'obra', status: 'planejando', observacao: null } as const
const itens = [{ id: 'i1', projetoId: 'p1', nome: 'Pintura' }, { id: 'i2', projetoId: 'p1', nome: 'Piso' }]
const previstos = [{ itemId: 'i1', mes: '2027-01', valor: 1200 }, { itemId: 'i1', mes: '2027-02', valor: 800 }, { itemId: 'i2', mes: '2027-02', valor: 2000 }]

describe('PainelProjeto', () => {
  it('o ⋮ leva a cada parte da tela e as seções têm as âncoras', () => {
    render(<PainelProjeto projeto={projeto} orcamento={montarOrcamento(itens, previstos)} mesAtual="2026-12" />)
    fireEvent.click(screen.getByRole('button', { name: 'Mais ações' }))
    const folha = within(screen.getByRole('dialog', { name: 'Mais ações' }))
    expect(folha.getByRole('link', { name: 'Orçamento previsto' }).getAttribute('href')).toBe('#orcamento')
    expect(folha.getByRole('link', { name: 'Plano por mês' }).getAttribute('href')).toBe('#plano')
    expect(document.getElementById('orcamento')).toBeTruthy()
    expect(document.getElementById('plano')).toBeTruthy()
    // As configurações saíram da tela: abrem numa folha pelo ⋮.
    expect(screen.queryByRole('region', { name: 'Configurações' })).toBeNull()
    fireEvent.click(folha.getByRole('button', { name: 'Configurações do projeto' }))
    expect(screen.queryByRole('dialog', { name: 'Mais ações' })).toBeNull()
    const config = within(screen.getByRole('dialog', { name: 'Configurações' }))
    expect(config.getByRole('region', { name: 'Dados do projeto' })).toBeTruthy()
    expect(config.getByRole('button', { name: /Apagar/ })).toBeTruthy()
    fireEvent.click(config.getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('mostra o total no topo, os itens e o previsto por mês', () => {
    render(<PainelProjeto projeto={projeto} orcamento={montarOrcamento(itens, previstos)} mesAtual="2026-12" />)
    // A barra mostra o nome do projeto; o número vem com o rótulo "Previsto".
    expect(screen.getByRole('heading', { level: 1, name: 'Reforma' })).toBeTruthy()
    expect(screen.getByText('Previsto', { selector: 'p' })).toBeTruthy()
    expect(screen.getByText(/4\.000,00/, { selector: 'p' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: /Pintura/ })).toBeTruthy()
    const plano = within(screen.getByRole('region', { name: 'Plano por mês' }))
    expect(plano.getByText('Fevereiro de 2027')).toBeTruthy()
    expect(plano.getByText(/2\.800,00/)).toBeTruthy()
  })

  it('cada item fica no seu próprio cartão, abaixo do botão de adicionar item', () => {
    render(<PainelProjeto projeto={projeto} orcamento={montarOrcamento(itens, previstos)} mesAtual="2026-12" />)
    const lista = screen.getByRole('list', { name: 'Itens do orçamento' })
    expect(lista.children).toHaveLength(2)
    expect(within(lista.children[0] as HTMLElement).getByRole('heading', { name: /Pintura/ })).toBeTruthy()
    expect(within(lista.children[1] as HTMLElement).getByRole('heading', { name: /Piso/ })).toBeTruthy()
    for (const cartao of Array.from(lista.children)) expect(cartao.className).toContain('rounded-2xl')
    const adicionar = screen.getByRole('button', { name: '+ Adicionar item' })
    expect(adicionar.compareDocumentPosition(lista) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('mostra no topo a soma das opções escolhidas, à parte do previsto, só quando há escolha', () => {
    const link = (id: string, escolhido: boolean) => ({ id, itemId: 'i2', titulo: id, url: 'https://x.com/' + id, preco: 1500.5, escolhido })
    const { unmount } = render(<PainelProjeto projeto={projeto} orcamento={montarOrcamento(itens, previstos, [link('a', true), link('b', false)])} mesAtual="2026-12" />)
    expect(screen.getByText('Opções escolhidas')).toBeTruthy()
    expect(screen.getByText(/1\.500,50/, { selector: 'dd' })).toBeTruthy()
    expect(screen.getByText(/4\.000,00/, { selector: 'p' })).toBeTruthy()
    unmount()
    render(<PainelProjeto projeto={projeto} orcamento={montarOrcamento(itens, previstos, [link('a', false)])} mesAtual="2026-12" />)
    expect(screen.queryByText('Opções escolhidas')).toBeNull()
  })

  it('dados do projeto e zona de perigo ficam na folha "Configurações", aberta pelo ⋮ (fora da tela)', () => {
    render(<PainelProjeto projeto={projeto} orcamento={montarOrcamento(itens, previstos)} mesAtual="2026-12" />)
    expect(screen.queryByRole('button', { name: 'Apagar projeto' })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Dados do projeto' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Mais ações' }))
    fireEvent.click(screen.getByRole('button', { name: 'Configurações do projeto' }))
    const config = within(screen.getByRole('dialog', { name: 'Configurações' }))
    expect(config.getByText('Obra ou reforma')).toBeTruthy()
    expect(config.getByRole('region', { name: 'Dados do projeto' })).toBeTruthy()
    expect(config.getAllByRole('button', { name: 'Apagar projeto' })).toHaveLength(1)
    expect(within(config.getByRole('region', { name: 'Dados do projeto' })).queryByRole('button', { name: /Apagar/ })).toBeNull()
    const secoes = config.getAllByRole('region').map((r) => r.getAttribute('aria-label'))
    expect(secoes[secoes.length - 1]).toBe('Zona de perigo')
  })

  it('projeto sem itens explica e o plano mensal fica vazio, mas com "Adicionar mês"', () => {
    render(<PainelProjeto projeto={projeto} orcamento={montarOrcamento([], [])} mesAtual="2026-12" />)
    expect(screen.getByText(/Nenhum item ainda/)).toBeTruthy()
    expect(screen.queryByRole('list', { name: 'Itens do orçamento' })).toBeNull()
    expect(screen.getByRole('button', { name: '+ Adicionar item' })).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Plano por mês' })).getByText(/Nenhum mês ainda/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Adicionar mês' })).toBeTruthy()
  })
})

describe('ItemOrcamento', () => {
  const item = montarOrcamento(itens, previstos).itens[0]
  const acoes = () => ({
    salvarPrevisto: vi.fn(async () => ({ ok: true as const })),
    removerPrevisto: vi.fn(async () => ({ ok: true as const })),
    apagarItem: vi.fn(async () => ({ ok: true as const })),
  })

  it('salva o previsto do mês escolhido e limpa o valor', async () => {
    const a = acoes()
    render(<ul><ItemOrcamento item={item} mesAtual="2026-12" acoes={a} inicialAberto /></ul>)
    fireEvent.change(screen.getByLabelText('Mês'), { target: { value: '2027-03' } })
    fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '1.500,00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar previsto' }))
    await waitFor(() => expect(a.salvarPrevisto).toHaveBeenCalledWith({ itemId: 'i1', mes: '2027-03', valor: '1.500,00' }))
    await waitFor(() => expect((screen.getByLabelText('Valor (R$)') as HTMLInputElement).value).toBe(''))
  })

  it('tira o previsto de um mês', async () => {
    const a = acoes()
    render(<ul><ItemOrcamento item={item} mesAtual="2026-12" acoes={a} inicialAberto /></ul>)
    fireEvent.click(screen.getByRole('button', { name: 'Tirar o previsto de janeiro de 2027' }))
    await waitFor(() => expect(a.removerPrevisto).toHaveBeenCalledWith({ itemId: 'i1', mes: '2027-01' }))
  })

  it('só apaga o item depois de confirmar', async () => {
    const a = acoes()
    render(<ul><ItemOrcamento item={item} mesAtual="2026-12" acoes={a} inicialAberto /></ul>)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar o item Pintura' }))
    expect(a.apagarItem).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Sim, apagar o item' }))
    await waitFor(() => expect(a.apagarItem).toHaveBeenCalledWith('i1'))
  })

  it('mostra o erro devolvido ao salvar', async () => {
    const a = { ...acoes(), salvarPrevisto: vi.fn(async () => ({ ok: false as const, erro: 'Informe um valor maior que zero.' })) }
    render(<ul><ItemOrcamento item={item} mesAtual="2026-12" acoes={a} inicialAberto /></ul>)
    fireEvent.click(screen.getByRole('button', { name: 'Salvar previsto' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Informe um valor maior que zero.')
  })

  it('começa recolhido; o nome abre e recolhe, e "Recolher item" também', () => {
    render(<ul><ItemOrcamento item={item} mesAtual="2026-12" acoes={acoes()} /></ul>)
    const cabecalho = screen.getByRole('button', { name: /Pintura/ })
    expect(cabecalho.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('button', { name: 'Salvar previsto' })).toBeNull()
    fireEvent.click(cabecalho)
    expect(cabecalho.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('button', { name: 'Salvar previsto' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Recolher item' }))
    expect(cabecalho.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('button', { name: 'Salvar previsto' })).toBeNull()
    fireEvent.click(cabecalho)
    fireEvent.click(cabecalho)
    expect(screen.queryByRole('button', { name: 'Salvar previsto' })).toBeNull()
  })

  it('recolhido ainda mostra o previsto e o que foi escolhido', () => {
    const comEscolha = montarOrcamento(itens, previstos, [
      { id: 'a', itemId: 'i1', titulo: 'Tinta A', url: 'https://x.com/a', preco: 300, escolhido: true },
      { id: 'b', itemId: 'i1', titulo: 'Tinta B', url: 'https://x.com/b', preco: 150.5, escolhido: true },
    ]).itens[0]
    render(<ul><ItemOrcamento item={comEscolha} mesAtual="2026-12" acoes={acoes()} /></ul>)
    const cabecalho = screen.getByRole('button', { name: /Pintura/ })
    const texto = (cabecalho.textContent ?? '').replace(/\u00a0/g, ' ')
    expect(texto).toContain('R$ 2.000,00')
    expect(texto).toContain('Escolhido: R$ 450,50 · 2 opções')
  })

  it('recolher não perde o que a pessoa estava digitando', () => {
    render(<ul><ItemOrcamento item={item} mesAtual="2026-12" acoes={acoes()} inicialAberto /></ul>)
    fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '777' } })
    fireEvent.click(screen.getByRole('button', { name: 'Recolher item' }))
    fireEvent.click(screen.getByRole('button', { name: /Pintura/ }))
    expect((screen.getByLabelText('Valor (R$)') as HTMLInputElement).value).toBe('777')
  })
})
