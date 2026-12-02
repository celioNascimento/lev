import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EsqueletoCartaoUnico, EsqueletoContas, EsqueletoHome, EsqueletoResumoHome } from './EsqueletoContas'

describe('esqueletos', () => {
  it.each([
    ['lista', <EsqueletoContas key="a" />],
    ['mês', <EsqueletoContas key="b" variante="mes" />],
    ['investimentos', <EsqueletoContas key="f" variante="investimentos" />],
    ['resumo da home', <EsqueletoResumoHome key="c" />],
    ['home', <EsqueletoHome key="d" />],
    ['cartão único', <EsqueletoCartaoUnico key="e" />],
  ])('%s: avisa o leitor de tela e desenha blocos pulsando', (_nome, tela) => {
    const { container } = render(tela)
    const aviso = screen.getByRole('status')
    expect(aviso.getAttribute('aria-busy')).toBe('true')
    expect(aviso.textContent).toBe('Carregando…')
    expect(container.querySelectorAll('[class*="animate-pulse"]').length).toBeGreaterThan(2)
  })

  it('os blocos são escondidos do leitor de tela e param de pulsar para quem pediu menos movimento', () => {
    const { container } = render(<EsqueletoContas variante="mes" />)
    for (const bloco of container.querySelectorAll('[class*="animate-pulse"]')) {
      expect(bloco.getAttribute('aria-hidden')).toBe('true')
      expect(bloco.className).toContain('motion-safe:animate-pulse')
    }
  })

  it('a tela do mês tem gráfico e quatro blocos de números; a lista não', () => {
    const mes = render(<EsqueletoContas variante="mes" />)
    expect(mes.container.querySelectorAll('.h-20.rounded-2xl')).toHaveLength(4)
    mes.unmount()
    const lista = render(<EsqueletoContas />)
    expect(lista.container.querySelectorAll('.h-20.rounded-2xl')).toHaveLength(0)
  })

  it('investimentos: três números, a rosca (anel) e três linhas; sem os quatro blocos da tela do mês', () => {
    const { container } = render(<EsqueletoContas variante="investimentos" />)
    expect(container.querySelectorAll('.h-20.rounded-2xl')).toHaveLength(0)
    expect(container.querySelectorAll('.grid-cols-3 > div')).toHaveLength(3)
    const anel = container.querySelector('.size-40.rounded-full')
    expect(anel?.getAttribute('aria-hidden')).toBe('true')
    expect(anel?.className).toContain('motion-safe:animate-pulse')
    expect(container.querySelectorAll('.divide-y > div')).toHaveLength(3)
  })

  it('as duas rotas de Investimentos usam o esqueleto de investimentos', () => {
    for (const rota of ['app/contas/investimentos/page.tsx', 'app/contas/investimentos/[instituicao]/page.tsx']) {
      expect(readFileSync(join(process.cwd(), rota), 'utf8')).toContain('variante="investimentos"')
    }
  })
})
