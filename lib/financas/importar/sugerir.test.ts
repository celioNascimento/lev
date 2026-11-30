import { describe, expect, it } from 'vitest'
import { inferirTitular, sugerirCategoria } from './sugerir'
import type { LinhaImportada } from './tipos'

const l = (descricao: string, valor = -10): LinhaImportada => ({ data: '2026-08-04', valor, descricao, idExterno: null })
const T = 'celio roberto'

describe('sugerirCategoria', () => {
  it('reconhece pagamento de fatura e investimentos', () => {
    expect(sugerirCategoria(l('Pagamento de fatura'), 'BANK', T).categoria).toBe('Credit card payment')
    expect(sugerirCategoria(l('Aplicação RDB'), 'BANK', T).categoria).toBe('Investments')
    expect(sugerirCategoria(l('Resgate Fundo - Nu Reserva Imediata - Resp. Ltda', 50), 'BANK', T).categoria).toBe('Investments')
  })
  it('contas da casa por palavra', () => {
    expect(sugerirCategoria(l('Pagamento de boleto efetuado - COPEL-DIS'), 'BANK', T).categoria).toBe('Electricity')
    expect(sugerirCategoria(l('Pagamento de boleto efetuado - COND RESID VISTA BELA III'), 'BANK', T).categoria).toBe('Housing')
    expect(sugerirCategoria(l('Transferência enviada pelo Pix - TIM S A - 02.421.421/0001-11'), 'BANK', T).categoria).toBe('Mobile')
  })
  it('cartão: padaria, mercado, farmácia', () => {
    expect(sugerirCategoria(l('Mp *Padariamaxpan', 6.4), 'CREDIT', T).categoria).toBe('Eating out')
    expect(sugerirCategoria(l('Supermercado W Brasil', 80), 'CREDIT', T).categoria).toBe('Groceries')
    expect(sugerirCategoria(l('Raia3806', 30), 'CREDIT', T).categoria).toBe('Pharmacy')
  })
  it('Pix de você mesmo: entrada grande vira renda; o resto é transferência própria', () => {
    const sal = l('Transferência recebida pelo Pix - CELIO ROBERTO RAMOS DO NASCIMENTO - •••.835.839-•• - BCO SANTANDER', 3022.83)
    expect(sugerirCategoria(sal, 'BANK', T)).toEqual({ categoria: null, renda: true })
    const saida = l('Transferência enviada pelo Pix - Celio Roberto Ramos do Nascimento - •••.835.839-••', -198.32)
    expect(sugerirCategoria(saida, 'BANK', T).categoria).toBe('Same person transfer')
  })
  it('sem palavra conhecida fica para revisar', () => {
    expect(sugerirCategoria(l('Transferência enviada pelo Pix - GUSTAVO SOBON DE ARAUJO - •••.1.6'), 'BANK', T)).toEqual({ categoria: null, renda: false })
  })
  it('sem saber o titular, não trata Pix como seu', () => {
    expect(sugerirCategoria(l('Transferência recebida pelo Pix - CELIO ROBERTO - •••.835.839-••', 3000), 'BANK', null).renda).toBe(false)
  })
})

describe('inferirTitular', () => {
  it('acha o seu nome pelo CPF que mais se repete nos Pix recebidos', () => {
    const linhas = [
      l('Transferência recebida pelo Pix - CELIO ROBERTO RAMOS NASCIMENTO - •••.835.839-•• - ITAÚ', 3000),
      l('Transferência recebida pelo Pix - CELIO ROBERTO RAMOS DO NASCIMENTO - •••.835.839-•• - SANTANDER', 3000),
      l('Transferência recebida pelo Pix - GISELLE GALDINO DE OLIVEIRA - •••.123.456-•• - NUBANK', 100),
    ]
    expect(inferirTitular(linhas)).toBe('celio roberto')
  })
  it('sem dados suficientes devolve null', () => {
    expect(inferirTitular([l('Pagamento de fatura')])).toBeNull()
  })
})
