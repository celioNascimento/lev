import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// O chip do espaço é um componente de servidor assíncrono (lê a sessão e o cookie): não dá para montá-lo nos testes de tela.
// Os testes dele ficam no SeletorEspaco; aqui o chip some. Quem quiser ver o chip troca este mock no próprio arquivo.
vi.mock('@/components/ChipEspaco', () => ({ ChipEspaco: () => null }))

// Sem globals do Vitest, o Testing Library não limpa a tela sozinho entre os testes.
afterEach(() => cleanup())
