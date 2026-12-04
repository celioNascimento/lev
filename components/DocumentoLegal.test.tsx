import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DocumentoLegal } from './DocumentoLegal'
import type { TextoLegal } from '@/lib/legal/tipos'
import { DATA_ATUALIZACAO, VERSAO_DOCUMENTOS } from '@/lib/legal/versoes'

const texto: TextoLegal = {
  titulo: 'Texto de teste',
  secoes: [
    { id: 'um', titulo: '1. Primeira', paragrafos: ['Um parágrafo da primeira seção.', 'Outro parágrafo.'], itens: ['Item A da lista', 'Item B da lista'] },
    { id: 'dois', titulo: '2. Segunda', paragrafos: ['Só um parágrafo na segunda seção.'] },
  ],
}
const outro = { href: '/termos', rotulo: 'Ler os Termos de Uso' }

describe('DocumentoLegal', () => {
  it('mostra o título, a versão e a data', () => {
    render(<DocumentoLegal texto={texto} outro={outro} revisado />)
    expect(screen.getByRole('heading', { level: 1, name: 'Texto de teste' })).toBeTruthy()
    expect(screen.getByText(`Versão ${VERSAO_DOCUMENTOS} · atualizada em ${DATA_ATUALIZACAO}`)).toBeTruthy()
  })

  it('cada seção tem título, âncora própria, parágrafos e a lista', () => {
    render(<DocumentoLegal texto={texto} outro={outro} revisado />)
    const um = screen.getByRole('region', { name: '1. Primeira' })
    expect(um.id).toBe('um')
    expect(within(um).getByText('Um parágrafo da primeira seção.')).toBeTruthy()
    expect(within(um).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Item A da lista', 'Item B da lista'])
    const dois = screen.getByRole('region', { name: '2. Segunda' })
    expect(within(dois).queryByRole('list')).toBeNull()
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2)
  })

  it('enquanto não foi revisado, avisa que o advogado ainda vai revisar', () => {
    render(<DocumentoLegal texto={texto} outro={outro} revisado={false} />)
    expect(screen.getByRole('note').textContent).toContain('revisado por um advogado')
  })

  it('depois da revisão, o aviso some', () => {
    render(<DocumentoLegal texto={texto} outro={outro} revisado />)
    expect(screen.queryByRole('note')).toBeNull()
  })

  it('o padrão vem do arquivo de versões (hoje ainda sem revisão)', () => {
    render(<DocumentoLegal texto={texto} outro={outro} />)
    expect(screen.getByRole('note')).toBeTruthy()
  })

  it('leva ao Início e ao outro documento', () => {
    render(<DocumentoLegal texto={texto} outro={outro} revisado />)
    expect(screen.getByRole('link', { name: /Início/ }).getAttribute('href')).toBe('/')
    expect(screen.getByRole('link', { name: 'Ler os Termos de Uso' }).getAttribute('href')).toBe('/termos')
  })
})
