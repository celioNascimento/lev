import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ dividirLancamentoAcao: vi.fn(), abrirOcultacaoAcao: vi.fn(), ocultarLancamentoAcao: vi.fn(), mostrarLancamentoAcao: vi.fn(), desfazerDivisaoAcao: vi.fn(), lerDivisaoAcao: vi.fn(), corrigirCategoriaAcao: vi.fn(), contarSemelhantesAcao: vi.fn(), salvarNotaAcao: vi.fn() }))

import { abrirOcultacaoAcao } from '@/app/contas/acoes'
import type { AcoesEditor } from '@/hooks/useEditorCategoria'
import { EditorCategoria } from './EditorCategoria'

const transacao = { id: 'tx-1', descricao: 'PADARIA SÃO JOÃO 0123', grupo: 'Mercado' }
const grupos = ['Mercado', 'Saúde', 'Comer fora']

function montar(contagem = 12, corrigir: AcoesEditor['corrigir'] = vi.fn(async () => ({ ok: true as const, afetadas: contagem })), nota = vi.fn(async () => ({ ok: true as const })), t = transacao) {
  const contar = vi.fn(async () => contagem)
  render(<EditorCategoria transacao={t} grupos={grupos} acoes={{ corrigir, contar, nota }} />)
  return { corrigir: corrigir as ReturnType<typeof vi.fn>, contar, nota }
}

describe('EditorCategoria', () => {
  it('cria uma categoria nova e aplica a todas as compras iguais', async () => {
    const u = userEvent.setup()
    const { corrigir, contar } = montar(12)
    await u.click(screen.getByRole('button', { name: /Mercado/ }))
    await u.type(screen.getByLabelText('Ou crie uma nova categoria'), 'Padaria')
    await u.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(screen.getByDisplayValue('padaria sao joao')).toBeTruthy() // sugestão limpa, editável
    await waitFor(() => expect(screen.getByText('Encontrei 12 compras com esse nome.')).toBeTruthy())
    expect(contar).toHaveBeenCalledWith('padaria sao joao')

    await u.click(screen.getByRole('button', { name: 'Mudar as 12 compras' }))
    expect(corrigir).toHaveBeenCalledWith({ transacaoId: 'tx-1', grupo: 'Padaria', trecho: 'padaria sao joao', sub: null })
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('"Só esta compra" não manda trecho', async () => {
    const u = userEvent.setup()
    const { corrigir } = montar(5)
    await u.click(screen.getByRole('button', { name: /Mercado/ }))
    await u.click(screen.getByLabelText('Saúde'))
    await u.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => screen.getByText(/Encontrei 5/))
    await u.click(screen.getByRole('button', { name: 'Só esta compra' }))
    expect(corrigir).toHaveBeenCalledWith({ transacaoId: 'tx-1', grupo: 'Saúde', trecho: null, sub: null })
  })

  it('quando só há esta compra, oferece apenas "Salvar"', async () => {
    const u = userEvent.setup()
    montar(1)
    await u.click(screen.getByRole('button', { name: /Mercado/ }))
    await u.click(screen.getByLabelText('Comer fora'))
    await u.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => screen.getByText('Só esta compra tem esse nome.'))
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Mudar as/ })).toBeNull()
  })

  it('não avança sem categoria e mostra o erro do servidor sem fechar', async () => {
    const u = userEvent.setup()
    const corrigir: AcoesEditor['corrigir'] = vi.fn(async () => ({ ok: false as const, erro: 'Não foi possível salvar agora.' }))
    montar(3, corrigir)
    await u.click(screen.getByRole('button', { name: /Mercado/ }))
    expect((screen.getByRole('button', { name: 'Continuar' }) as HTMLButtonElement).disabled).toBe(true)
    await u.click(screen.getByLabelText('Saúde'))
    await u.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => screen.getByText(/Encontrei 3/))
    await u.click(screen.getByRole('button', { name: 'Só esta compra' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível salvar agora.')
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('Escape e Cancelar fecham sem salvar', async () => {
    const u = userEvent.setup()
    const { corrigir } = montar()
    await u.click(screen.getByRole('button', { name: /Mercado/ }))
    await u.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(corrigir).not.toHaveBeenCalled()
  })

  it('salva só a observação, sem mexer na categoria', async () => {
    const u = userEvent.setup()
    const { corrigir, nota } = montar(1)
    await u.click(screen.getByRole('button', { name: /Mercado/ }))
    await u.type(screen.getByLabelText('Observação (opcional)'), 'celular da Giselle')
    await u.click(screen.getByRole('button', { name: 'Salvar observação' }))
    expect(nota).toHaveBeenCalledWith({ transacaoId: 'tx-1', nota: 'celular da Giselle' })
    expect(corrigir).not.toHaveBeenCalled()
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('categoria e observação juntas: grava a categoria e depois a observação', async () => {
    const u = userEvent.setup()
    const { corrigir, nota } = montar(1)
    await u.click(screen.getByRole('button', { name: /Mercado/ }))
    await u.click(screen.getByRole('radio', { name: 'Saúde' }))
    await u.type(screen.getByLabelText('Observação (opcional)'), 'presente')
    await u.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => expect(screen.getByText('Só esta compra tem esse nome.')).toBeTruthy())
    await u.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(corrigir).toHaveBeenCalledWith({ transacaoId: 'tx-1', grupo: 'Saúde', trecho: null, sub: null })
    expect(nota).toHaveBeenCalledWith({ transacaoId: 'tx-1', nota: 'presente' })
  })

  it('mostra a observação que já existe e só salva se ela mudar', async () => {
    const u = userEvent.setup()
    const { nota } = montar(1, undefined, undefined, { ...transacao, nota: 'celular da Giselle' } as typeof transacao)
    await u.click(screen.getByRole('button', { name: /Mercado/ }))
    expect((screen.getByLabelText('Observação (opcional)') as HTMLTextAreaElement).value).toBe('celular da Giselle')
    expect(screen.queryByRole('button', { name: 'Salvar observação' })).toBeNull()
    await u.clear(screen.getByLabelText('Observação (opcional)'))
    await u.click(screen.getByRole('button', { name: 'Salvar observação' }))
    expect(nota).toHaveBeenCalledWith({ transacaoId: 'tx-1', nota: '' })
  })

  it('erro ao salvar a observação aparece e a janela continua aberta', async () => {
    const u = userEvent.setup()
    const nota = vi.fn(async () => ({ ok: false as const, erro: 'A observação pode ter até 200 letras.' }))
    montar(1, undefined, nota as never)
    await u.click(screen.getByRole('button', { name: /Mercado/ }))
    await u.type(screen.getByLabelText('Observação (opcional)'), 'x')
    await u.click(screen.getByRole('button', { name: 'Salvar observação' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/200 letras/)
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('o campo de nova categoria fica junto das categorias, antes das subcategorias, com nomes que não se confundem', async () => {
    const u = userEvent.setup()
    montar(3)
    await u.click(screen.getByRole('button', { name: /Mercado/ }))
    await u.click(screen.getByLabelText('Saúde'))
    const novaCategoria = screen.getByLabelText('Ou crie uma nova categoria')
    const novaSub = screen.getByLabelText('Nova subcategoria')
    expect(novaCategoria.compareDocumentPosition(novaSub) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(novaSub.getAttribute('placeholder')).toMatch(/nova subcategoria/)
  })

  it('ao digitar uma categoria nova, explica que não há subcategorias sugeridas para ela', async () => {
    const u = userEvent.setup()
    montar(3)
    await u.click(screen.getByRole('button', { name: /Mercado/ }))
    expect(screen.queryByText(/Categoria nova: ainda não há subcategorias sugeridas/)).toBeNull()
    await u.type(screen.getByLabelText('Ou crie uma nova categoria'), 'Padaria')
    expect(screen.getByText(/Categoria nova: ainda não há subcategorias sugeridas/)).toBeTruthy()
    expect(screen.getByLabelText('Nova subcategoria')).toBeTruthy()
  })
})

describe('EditorCategoria: entrada (renda)', () => {
  const entrada = { id: 'tx-9', descricao: 'EMPRESA X PAGAMENTO', grupo: 'Sem categoria' }
  const gruposRenda = ['Salário', '13º salário', 'Rendimentos']

  function montarRenda(contagem = 4) {
    const corrigir = vi.fn(async () => ({ ok: true as const, afetadas: contagem }))
    const contar = vi.fn(async () => contagem)
    const nota = vi.fn(async () => ({ ok: true as const }))
    render(<EditorCategoria tipo="renda" transacao={entrada} grupos={gruposRenda} rotulo="Sem categoria" acoes={{ corrigir, contar, nota }} />)
    return { corrigir, contar }
  }

  it('só oferece categorias de renda: sem "Sem categoria" e sem subcategoria', async () => {
    const u = userEvent.setup()
    montarRenda()
    await u.click(screen.getByRole('button', { name: /Sem categoria/ }))
    expect(screen.getByLabelText('Salário')).toBeTruthy()
    expect(screen.getByLabelText('13º salário')).toBeTruthy()
    expect(screen.queryByLabelText('Sem categoria')).toBeNull()
    await u.click(screen.getByLabelText('Salário'))
    expect(screen.queryByText('Subcategoria (opcional)')).toBeNull()
  })

  it('fala em entradas e aplica a todas as entradas com o mesmo nome', async () => {
    const u = userEvent.setup()
    const { corrigir } = montarRenda(4)
    await u.click(screen.getByRole('button', { name: /Sem categoria/ }))
    await u.click(screen.getByLabelText('Salário'))
    await u.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => expect(screen.getByText('Encontrei 4 entradas com esse nome.')).toBeTruthy())
    expect(screen.getByText('Aplicar às outras entradas?')).toBeTruthy()
    await u.click(screen.getByRole('button', { name: 'Mudar as 4 entradas' }))
    expect(corrigir).toHaveBeenCalledWith({ transacaoId: 'tx-9', grupo: 'Salário', trecho: expect.any(String), sub: null })
  })

  it('"Só esta entrada" não manda trecho, e uma categoria nova vale como escolha', async () => {
    const u = userEvent.setup()
    const { corrigir } = montarRenda(3)
    await u.click(screen.getByRole('button', { name: /Sem categoria/ }))
    await u.type(screen.getByLabelText('Ou crie uma nova categoria'), 'Projeto PQF')
    await u.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => screen.getByText(/Encontrei 3/))
    await u.click(screen.getByRole('button', { name: 'Só esta entrada' }))
    expect(corrigir).toHaveBeenCalledWith({ transacaoId: 'tx-9', grupo: 'Projeto PQF', trecho: null, sub: null })
  })
})

describe('EditorCategoria: ocultar por um tempo', () => {
  const limpar = () => { document.cookie = 'lev_espaco=; path=/; max-age=0' }
  const dados = { hoje: '2026-12-03', membros: [{ id: 'u-gi', nome: 'Giselle' }], parcelas: null, atual: null }

  it('na Família, o link abre a folha de ocultar com o que o servidor devolve', async () => {
    limpar()
    vi.mocked(abrirOcultacaoAcao).mockResolvedValueOnce({ ok: true, dados })
    const u = userEvent.setup()
    montar()
    await u.click(screen.getByRole('button', { name: /Mercado/ }))
    await u.click(screen.getByRole('button', { name: 'Ocultar por um tempo' }))
    expect(abrirOcultacaoAcao).toHaveBeenCalledWith({ transacaoId: 'tx-1' })
    expect(await screen.findByLabelText('Giselle')).toBeTruthy()
    expect(screen.getByLabelText('Casa toda')).toBeTruthy()
    // A folha de categoria fechou para dar lugar à de ocultar.
    expect(screen.queryByText('Categoria e observação')).toBeNull()
  })

  it('em "Meu" o link nem aparece', async () => {
    document.cookie = 'lev_espaco=meu; path=/'
    try {
      const u = userEvent.setup()
      montar()
      await u.click(screen.getByRole('button', { name: /Mercado/ }))
      expect(screen.getByRole('button', { name: 'Dividir em várias categorias' })).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Ocultar por um tempo' })).toBeNull()
    } finally {
      limpar()
    }
  })

  it('só aparece na etapa de escolher a categoria, não na de confirmar', async () => {
    limpar()
    const u = userEvent.setup()
    montar(12)
    await u.click(screen.getByRole('button', { name: /Mercado/ }))
    await u.type(screen.getByLabelText('Ou crie uma nova categoria'), 'Padaria')
    await u.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(screen.queryByRole('button', { name: 'Ocultar por um tempo' })).toBeNull()
  })
})
