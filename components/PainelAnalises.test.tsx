import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PainelAnalises } from './PainelAnalises'
import { ROTA_DA_ATENCAO, ROTA_DA_SOLUCAO } from './AbasDasAnalises'
import { formatarReais } from '@/lib/financas/formatar'
import { montarAnalise, rotuloDaVariacao, type EntradaDaAnalise } from '@/lib/analises/analise'

const f = (grupo: string, total: number, sub: string | null = null) => ({ grupo, sub, total })

const entrada: EntradaDaAnalise = {
  hoje: '2026-12-13',
  tetos: [{ grupo: 'Mercado', sub: null, teto: 800, gasto: 900 }],
  atual: [f('Mercado', 500), f('Mercado', 220, 'Padaria'), f('Lazer', 100), f('Viagem', 300)],
  anterior: [f('Mercado', 600), f('Lazer', 400)],
  contas: [
    { nome: 'Luz', valor: 100, vencimento: '2026-12-10', situacao: 'atrasada' },
    { nome: 'Água', valor: 80.5, vencimento: '2026-12-15', situacao: 'a-vencer' },
  ],
  agenda: [{ tipo: 'compromisso', titulo: 'Dentista', dia: '2026-12-14', hora: '09:00' }],
  sobraDoMes: -50,
}
const analise = montarAnalise(entrada)
const calma = montarAnalise({ ...entrada, tetos: [], contas: [], sobraDoMes: 200 })
const vazia = montarAnalise({ ...entrada, tetos: [], atual: [], anterior: [], contas: [], agenda: [], sobraDoMes: 0 })

const painel = () => within(screen.getByRole('tabpanel'))
const categorias = () => within(painel().getByRole('list', { name: 'Categorias' }))

describe('PainelAnalises: o topo', () => {
  it('título, três números e a frase principal (a urgente primeiro)', () => {
    render(<PainelAnalises analise={analise} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Análises' })).toBeTruthy()
    expect(screen.getByText('Sobra do mês')).toBeTruthy()
    expect(screen.getByText(formatarReais(-50))).toBeTruthy()
    expect(screen.getByText('Pedem atenção')).toBeTruthy()
    expect(screen.getByText('Gasto vs novembro')).toBeTruthy()
    expect(screen.getByText('A sobra do mês está negativa. Faltam R$ 50,00 para fechar o mês.')).toBeTruthy()
    expect(screen.getByText(/Comparado com novembro até o dia 13\./)).toBeTruthy()
  })
  it('sem dado: traços onde não há como comparar e a frase de calma', () => {
    render(<PainelAnalises analise={vazia} />)
    expect(screen.getByText('Nada a pagar nem compromissos nos próximos 7 dias.')).toBeTruthy()
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  })
})

describe('PainelAnalises: abas', () => {
  it('tem três abas; abre na Atenção se há urgência, senão em Mês × mês', () => {
    const { unmount } = render(<PainelAnalises analise={analise} />)
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Atenção3', 'Mês × mês', 'Semana2'])
    expect(screen.getByRole('tab', { name: /Atenção/ }).getAttribute('aria-selected')).toBe('true')
    unmount()
    render(<PainelAnalises analise={calma} />)
    expect(screen.getByRole('tab', { name: /Mês × mês/ }).getAttribute('aria-selected')).toBe('true')
  })
  it('mostra uma seção por vez e troca ao tocar', async () => {
    const u = userEvent.setup()
    render(<PainelAnalises analise={analise} />)
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1)
    expect(painel().getByText('Luz: atrasada')).toBeTruthy()
    await u.click(screen.getByRole('tab', { name: /Semana/ }))
    expect(screen.getByRole('tab', { name: /Semana/ }).getAttribute('aria-selected')).toBe('true')
    expect(painel().queryByText('Luz: atrasada')).toBeNull()
    expect(painel().getByText('Dentista')).toBeTruthy()
  })
})

describe('Atenção', () => {
  it('urgentes marcados com a palavra e cada ponto leva à tela onde se resolve', () => {
    render(<PainelAnalises analise={analise} />)
    const links = within(painel().getByRole('list', { name: 'Pontos de atenção' })).getAllByRole('link')
    expect(links.map((l) => l.getAttribute('href'))).toEqual([ROTA_DA_ATENCAO.sobra, ROTA_DA_ATENCAO.conta, ROTA_DA_ATENCAO.teto])
    expect(ROTA_DA_ATENCAO).toEqual({ teto: '/contas/orcamentos', conta: '/contas/pagar', sobra: '/contas' })
    expect(painel().getAllByText('Urgente')).toHaveLength(3)
  })
  it('sem nada: mensagem tranquila', () => {
    render(<PainelAnalises analise={{ ...vazia, resumo: { ...vazia.resumo, urgentes: 1 } }} />)
    expect(painel().getByText(/Nada pedindo atenção agora/)).toBeTruthy()
  })
})

describe('Mês × mês', () => {
  const abrir = async () => {
    const u = userEvent.setup()
    render(<PainelAnalises analise={calma} />)
    return u
  }
  it('uma linha por categoria com valores dos dois meses, sinal escrito e "novo"', async () => {
    await abrir()
    const linhas = painel().getAllByRole('listitem').filter((l) => l.parentElement?.getAttribute('aria-label') === 'Categorias').map((l) => l.textContent ?? '')
    const mercado = linhas.find((l) => l.startsWith('Mercado')) ?? ''
    expect(mercado).toContain('R$ 720,00 agora')
    expect(mercado).toContain('R$ 600,00 em novembro')
    expect(mercado).toContain('+ 20%')
    expect(linhas.find((l) => l.startsWith('Lazer'))).toContain('− 75%')
    expect(linhas.find((l) => l.startsWith('Viagem'))).toContain('novo')
  })
  it('tocar numa categoria com subcategorias abre e fecha o detalhe', async () => {
    const u = await abrir()
    const botao = categorias().getByRole('button', { name: /^Mercado/ })
    expect(botao.getAttribute('aria-expanded')).toBe('false')
    expect(painel().queryByRole('list', { name: 'Subcategorias de Mercado' })).toBeNull()
    await u.click(botao)
    expect(botao.getAttribute('aria-expanded')).toBe('true')
    const subs = within(painel().getByRole('list', { name: 'Subcategorias de Mercado' }))
    expect(subs.getByText('Padaria')).toBeTruthy()
    expect(subs.getByText('Sem subcategoria')).toBeTruthy()
    await u.click(botao)
    expect(painel().queryByRole('list', { name: 'Subcategorias de Mercado' })).toBeNull()
  })
  it('categoria sem subcategoria não vira botão', async () => {
    await abrir()
    expect(categorias().queryByRole('button', { name: /^Lazer/ })).toBeNull()
  })
  it('o filtro por categoria deixa só ela e "Todas" volta tudo; tocar de novo desfaz', async () => {
    const u = await abrir()
    const filtro = within(painel().getByRole('group', { name: 'Filtrar por categoria' }))
    const itens = () => painel().getByRole('list', { name: 'Categorias' }).children.length
    expect(itens()).toBe(3)
    await u.click(filtro.getByRole('button', { name: 'Lazer' }))
    expect(itens()).toBe(1)
    expect(filtro.getByRole('button', { name: 'Lazer' }).getAttribute('aria-pressed')).toBe('true')
    await u.click(filtro.getByRole('button', { name: 'Lazer' }))
    expect(itens()).toBe(3)
    await u.click(filtro.getByRole('button', { name: 'Viagem' }))
    await u.click(filtro.getByRole('button', { name: 'Todas' }))
    expect(itens()).toBe(3)
  })
  it('sem gasto nos dois meses: mensagem em vez de lista', () => {
    render(<PainelAnalises analise={vazia} />)
    expect(painel().getByText(/Ainda não há gasto neste mês nem no anterior/)).toBeTruthy()
  })
})

describe('Semana', () => {
  it('agrupa por dia com "Hoje"/"Amanhã", mostra tipo, hora e valor; conta leva a Pagar', async () => {
    const u = userEvent.setup()
    render(<PainelAnalises analise={montarAnalise({ ...entrada, contas: [{ nome: 'Água', valor: 80.5, vencimento: '2026-12-13', situacao: 'vence-hoje' }, ...entrada.contas.slice(1)] })} />)
    await u.click(screen.getByRole('tab', { name: /Semana/ }))
    const dias = painel().getAllByRole('region').map((r) => r.getAttribute('aria-label'))
    expect(dias).toEqual(['Hoje', 'Amanhã', 'ter 15/12'])
    const hoje = within(painel().getByRole('region', { name: 'Hoje' }))
    expect(hoje.getByRole('link', { name: /Água/ }).getAttribute('href')).toBe('/contas/pagar')
    expect(hoje.getByText('R$ 80,50')).toBeTruthy()
    expect(within(painel().getByRole('region', { name: 'Amanhã' })).getByText('Compromisso · 09:00')).toBeTruthy()
  })
  it('sem nada na semana: mensagem', async () => {
    const u = userEvent.setup()
    render(<PainelAnalises analise={vazia} />)
    await u.click(screen.getByRole('tab', { name: /Semana/ }))
    expect(painel().getByText(/Nenhuma conta a vencer nem compromisso nesta semana/)).toBeTruthy()
  })
})

describe('segurança da tela', () => {
  it('não traz formulário nem botão de gravar: a tela só mostra', () => {
    render(<PainelAnalises analise={analise} />)
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button', { name: /salvar|gravar|enviar/i })).toBeNull()
  })
  it('rotuloDaVariacao: sinal escrito, igual e novo', () => {
    expect(rotuloDaVariacao({ variacaoPercentual: 20 })).toBe('+ 20%')
    expect(rotuloDaVariacao({ variacaoPercentual: -66.7 })).toBe('− 67%')
    expect(rotuloDaVariacao({ variacaoPercentual: 0 })).toBe('igual')
    expect(rotuloDaVariacao({ variacaoPercentual: null })).toBe('novo')
  })
})

describe('PainelAnalises: soluções (causa do mês e ritmo)', () => {
  const negativo = montarAnalise({
    ...entrada,
    hoje: '2026-12-14',
    sobraDoMes: -4646.04,
    caixa: { entrou: 20.74, saiu: 3138.66, fatura: 1528.12, faturaAberta: true },
    entrouNoMesAnterior: 8200,
  })

  it('a aba Atenção abre com o card da causa: número grande, o que explica e o botão que leva à renda', () => {
    render(<PainelAnalises analise={negativo} />)
    const card = within(painel().getByRole('list', { name: 'O que fazer' }))
    expect(card.getByText('Causa do mês')).toBeTruthy()
    expect(card.getByRole('heading', { name: /Por que faltam/ })).toBeTruthy()
    const causas = within(card.getByRole('list', { name: 'O que explica' }))
    expect(causas.getByText('A renda ainda não entrou')).toBeTruthy()
    expect(causas.getByText('A fatura do cartão pesa')).toBeTruthy()
    expect(card.getByRole('link', { name: /Conferir a renda do mês/ }).getAttribute('href')).toBe(ROTA_DA_SOLUCAO.renda)
  })
  it('os avisos de sempre continuam abaixo dos cards', () => {
    render(<PainelAnalises analise={negativo} />)
    expect(within(painel().getByRole('list', { name: 'Pontos de atenção' })).getByText(/Luz: atrasada/)).toBeTruthy()
  })
  it('sem solução, a aba Atenção fica como era', () => {
    render(<PainelAnalises analise={montarAnalise({ ...entrada, caixa: undefined })} />)
    expect(screen.queryByRole('list', { name: 'O que fazer' })).toBeNull()
  })
})

describe('PainelAnalises: Leitura do Muse', () => {
  const leitura = {
    quando: 'enviada hoje às 14h05',
    achados: [
      { titulo: 'Renda não entrou', causa: 'Entrou R$ 20,74 em dezembro.', acao: 'Conferir se o salário foi lançado.', tela: 'renda' as const, urgente: true },
      { titulo: 'Fatura alta', causa: 'A fatura passou da média.', acao: 'Ver as maiores compras.', tela: 'cartao' as const, urgente: false },
    ],
  }
  it('mostra uma seção própria, com a data, o aviso de que o Levia não conferiu e um botão por achado', () => {
    render(<PainelAnalises analise={analise} leitura={leitura} />)
    const secao = within(painel().getByRole('region', { name: 'Leitura do Muse' }))
    expect(secao.getByText(/enviada hoje às 14h05/)).toBeTruthy()
    expect(secao.getByText(/o Levia não conferiu/)).toBeTruthy()
    expect(secao.getByText('Renda não entrou')).toBeTruthy()
    expect(secao.getByText('Urgente')).toBeTruthy()
    const links = secao.getAllByRole('link', { name: /Abrir a tela/ })
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['/contas/renda', '/contas/cartao'])
  })
  it('sem leitura, a seção não existe; com ela e sem nada do Levia, a aba abre em Atenção', () => {
    const { unmount } = render(<PainelAnalises analise={analise} />)
    expect(screen.queryByRole('region', { name: 'Leitura do Muse' })).toBeNull()
    unmount()
    render(<PainelAnalises analise={calma} leitura={leitura} />)
    expect(screen.getByRole('tab', { name: /Atenção/ }).getAttribute('aria-selected')).toBe('true')
    expect(within(painel().getByRole('region', { name: 'Leitura do Muse' })).getByText('Fatura alta')).toBeTruthy()
  })
})

describe('PainelAnalises: tetos no limite', () => {
  it('desenha as barras antes das soluções e leva aos orçamentos', () => {
    render(<PainelAnalises analise={analise} />)
    const barras = painel().getByRole('region', { name: 'Tetos no limite' })
    expect(within(barras).getByText('Mercado')).toBeTruthy()
    expect(within(barras).getByText('113%')).toBeTruthy()
    expect(within(barras).getByRole('link', { name: /Ver todos os orçamentos/ }).getAttribute('href')).toBe('/contas/orcamentos')
    const regioes = painel().getAllByRole('region').map((r) => r.getAttribute('aria-label'))
    expect(regioes.indexOf('Tetos no limite')).toBe(0)
  })
  it('sem teto no limite, a seção não aparece', () => {
    render(<PainelAnalises analise={calma} />)
    expect(screen.queryByRole('region', { name: 'Tetos no limite' })).toBeNull()
  })
})
