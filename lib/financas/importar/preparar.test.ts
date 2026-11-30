import { describe, expect, it } from 'vitest'
import { detectarFormato, prepararArquivos } from './preparar'

const CONTA = [
  'Data,Valor,Identificador,Descrição',
  '04/08/2026,-2424.11,id-1,Pagamento de fatura',
  '05/08/2026,3000.00,id-2,Transferência recebida pelo Pix - CELIO ROBERTO - •••.123.456-•• - SANTANDER',
  '06/08/2026,2000.00,id-3,Transferência recebida pelo Pix - CELIO ROBERTO - •••.123.456-•• - ITAU',
  '07/08/2026,-80.00,id-4,Compra no débito - Padaria Sol',
].join('\n')
const CARTAO = ['date,title,amount', '2026-10-02,Mercado Boa,"120,50"', '2026-10-03,Pagamento recebido,"- 500,00"', '2026-10-04,Uber,"18,90"'].join('\n')

describe('detectarFormato', () => {
  it('reconhece conta, cartão e OFX; recusa o resto', () => {
    expect(detectarFormato(CONTA)).toBe('conta-csv')
    expect(detectarFormato('﻿' + CARTAO)).toBe('cartao-csv')
    expect(detectarFormato('<OFX><BANKMSGSRSV1></BANKMSGSRSV1></OFX>')).toBe('ofx-conta')
    expect(detectarFormato('<OFX><CREDITCARDMSGSRSV1></CREDITCARDMSGSRSV1></OFX>')).toBe('ofx-cartao')
    expect(detectarFormato('qualquer coisa')).toBeNull()
  })
})

describe('prepararArquivos', () => {
  it('conta: separa novas e repetidas, sugere categoria e marca renda do Pix de você mesmo', () => {
    const [p] = prepararArquivos([{ nome: 'ago.csv', texto: CONTA }], 'BANK', [{ data: '2026-08-04', valor: -2424.11, idExterno: 'id-1' }])
    expect(p.erro).toBeNull()
    expect(p.repetidas).toBe(1)
    expect(p.novas).toHaveLength(3)
    expect(p.rendas).toBe(2)
    expect(p.novas.find((l) => l.descricao.includes('Padaria'))?.categoria).toBe('Eating out')
    expect(p.porMes).toEqual([{ mes: '2026-08', quantidade: 3, total: 4920 }])
  })
  it('cartão: ignora "Pagamento recebido" e lê o mês da fatura no nome do arquivo', () => {
    const [p] = prepararArquivos([{ nome: 'Nubank_2026-11-07.csv', texto: CARTAO }], 'CREDIT', [])
    expect(p.novas).toHaveLength(2)
    expect(p.ignoradas).toBe(1)
    expect(p.mesFatura).toBe('2026-11')
    expect(p.porMes[0]).toMatchObject({ mes: '2026-10', quantidade: 2, total: 139.4 })
  })
  it('cartão: compra do Pluggy um dia antes conta como repetida (tolerância de 1 dia)', () => {
    const [p] = prepararArquivos([{ nome: 'f.csv', texto: CARTAO }], 'CREDIT', [{ data: '2026-10-01', valor: 120.5 }])
    expect(p.repetidas).toBe(1)
    expect(p.novas).toHaveLength(1)
  })
  it('conta: dia diferente não é repetida (tolerância zero)', () => {
    const [p] = prepararArquivos([{ nome: 'a.csv', texto: CONTA }], 'BANK', [{ data: '2026-08-08', valor: -80 }])
    expect(p.repetidas).toBe(0)
  })
  it('arquivo repetido na mesma lista não duplica: o segundo vira tudo "já existe"', () => {
    const [a, b] = prepararArquivos([{ nome: 'f.csv', texto: CARTAO }, { nome: 'f_1.csv', texto: CARTAO }], 'CREDIT', [])
    expect(a.novas).toHaveLength(2)
    expect(b.novas).toHaveLength(0)
    expect(b.repetidas).toBe(2)
  })
  it('recusa arquivo desconhecido e arquivo de tipo errado, sem linhas', () => {
    const [x, y, z] = prepararArquivos([{ nome: 'x.txt', texto: 'oi' }, { nome: 'c.csv', texto: CARTAO }, { nome: 'a.csv', texto: CONTA }], 'BANK', [])
    expect(x.erro).toMatch(/Não reconheci/)
    expect(y.erro).toMatch(/de cartão/)
    expect(y.novas).toEqual([])
    expect(z.erro).toBeNull()
  })
  it('conta escolhida é cartão e o arquivo é de conta corrente: avisa', () => {
    const [p] = prepararArquivos([{ nome: 'a.csv', texto: CONTA }], 'CREDIT', [])
    expect(p.erro).toMatch(/conta corrente/)
  })
})
