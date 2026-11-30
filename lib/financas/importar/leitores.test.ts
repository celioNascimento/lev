import { describe, expect, it } from 'vitest'
import { lerCartaoCsv, mesDaFaturaNoNome, valorBrasileiro } from './cartao-csv'
import { lerContaCsv } from './conta-csv'
import { lerCsv } from './csv'
import { lerOfx } from './ofx'

describe('lerCsv', () => {
  it('entende aspas, vírgula dentro de aspas e fim de linha do Windows', () => {
    expect(lerCsv('a,b\r\n"x, y",z\r\n')).toEqual([['a', 'b'], ['x, y', 'z']])
  })
})

describe('lerContaCsv', () => {
  const csv = [
    'Data,Valor,Identificador,Descrição',
    '04/08/2026,-2424.11,id-1,Pagamento de fatura',
    '04/08/2026,247.81,id-2,Transferência recebida pelo Pix - CELIO ROBERTO',
    '14/03/2026,1165.00,id-3,Pix no crédito',
    '14/03/2026,-1165.00,id-3,Pix no crédito',
  ].join('\n')

  it('lê data, valor com sinal, identificador e descrição', () => {
    const r = lerContaCsv(csv)
    expect(r.linhas[0]).toEqual({ data: '2026-08-04', valor: -2424.11, descricao: 'Pagamento de fatura', idExterno: 'id-1' })
    expect(r.linhas).toHaveLength(4)
  })
  it('mantém o par +/− que repete o identificador', () => {
    const r = lerContaCsv(csv)
    expect(r.linhas.filter((l) => l.idExterno === 'id-3').map((l) => l.valor)).toEqual([1165, -1165])
  })
  it('separa linhas que não dá para entender', () => {
    const r = lerContaCsv('Data,Valor,Identificador,Descrição\n99/99,abc,x,y')
    expect(r.linhas).toHaveLength(0)
    expect(r.invalidas).toHaveLength(1)
  })
  it('recusa arquivo de outro formato', () => {
    expect(lerContaCsv('date,title,amount\n').invalidas[0]).toMatch(/Cabeçalho/)
  })
})

describe('lerCartaoCsv', () => {
  const csv = ['date,title,amount', '2026-10-30,Mp *Padariamaxpan,"6,40"', '2026-10-03,Pagamento recebido,"- 1.937,70"', '2026-10-02,Loja,"1.234,50"'].join('\n')

  it('lê compras e ignora "Pagamento recebido"', () => {
    const r = lerCartaoCsv(csv)
    expect(r.linhas.map((l) => l.valor)).toEqual([6.4, 1234.5])
    expect(r.ignoradas).toBe(1)
    expect(r.linhas[0].idExterno).toBeNull()
  })
  it('entende valores brasileiros', () => {
    expect(valorBrasileiro('- 1.937,70')).toBe(-1937.7)
    expect(valorBrasileiro('6,40')).toBe(6.4)
    expect(valorBrasileiro('abc')).toBeNull()
  })
  it('tira o mês da fatura do nome do arquivo', () => {
    expect(mesDaFaturaNoNome('Nubank_2026-11-07.csv')).toBe('2026-11')
    expect(mesDaFaturaNoNome('Nubank_2026-11-07_1.csv')).toBe('2026-11')
    expect(mesDaFaturaNoNome('extrato.csv')).toBeNull()
  })
})

describe('lerOfx', () => {
  const ofx = `<OFX><CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS><BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261030000000[-3:BRT]
<TRNAMT>-6.40
<FITID>aaa-111
<MEMO>Mp *Padariamaxpan
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261003000000[-3:BRT]
<TRNAMT>1937.70
<FITID>bbb-222
<MEMO>Pagamento recebido
</STMTTRN>
</BANKTRANLIST></CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1></OFX>`

  it('lê a compra com a convenção do Pluggy e ignora o pagamento', () => {
    const r = lerOfx(ofx)
    expect(r.linhas).toEqual([{ data: '2026-10-30', valor: 6.4, descricao: 'Mp *Padariamaxpan', idExterno: 'aaa-111' }])
    expect(r.ignoradas).toBe(1)
  })
  it('recusa arquivo que não é OFX', () => {
    expect(lerOfx('olá').invalidas).toHaveLength(1)
  })
})
