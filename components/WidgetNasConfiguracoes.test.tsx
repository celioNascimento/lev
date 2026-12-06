import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { WidgetNasConfiguracoes } from './WidgetNasConfiguracoes'

describe('WidgetNasConfiguracoes', () => {
  it('dentro do app Android mostra o item e ele leva à tela nativa', async () => {
    render(<WidgetNasConfiguracoes detectar={() => Promise.resolve(true)} />)
    const link = await screen.findByRole('link', { name: /Widget da tela inicial/ })
    expect(link.getAttribute('href')).toBe('levia://widget')
  })
  it('no navegador comum não mostra nada', async () => {
    const { container } = render(<WidgetNasConfiguracoes detectar={() => Promise.resolve(false)} />)
    await waitFor(() => expect(container.textContent).toBe(''))
  })
})
