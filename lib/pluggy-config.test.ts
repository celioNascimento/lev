import { describe, expect, it } from 'vitest'
import { extrairItemId, itemIdsDaVercel, itemIdValido, juntarItemIds, lerEnderecoDashboard, lerConfigPluggy, lerCredenciaisPluggy } from './pluggy-config'

describe('lerCredenciaisPluggy', () => {
  it('lê só o id e o segredo, sem exigir conexão', () => {
    expect(lerCredenciaisPluggy({ PLUGGY_CLIENT_ID: ' id ', PLUGGY_CLIENT_SECRET: 'segredo' })).toEqual({ clientId: 'id', clientSecret: 'segredo' })
  })
  it('diz só os NOMES do que falta, nunca os valores', () => {
    expect(() => lerCredenciaisPluggy({ PLUGGY_CLIENT_SECRET: 'valor-secreto' })).toThrow(/PLUGGY_CLIENT_ID/)
    try {
      lerCredenciaisPluggy({ PLUGGY_CLIENT_SECRET: 'valor-secreto' })
    } catch (e) {
      expect(String(e)).not.toContain('valor-secreto')
    }
  })
})

describe('lerConfigPluggy', () => {
  it('lê as três variáveis e tira espaços das pontas', () => {
    const c = lerConfigPluggy({
      PLUGGY_CLIENT_ID: ' id ',
      PLUGGY_CLIENT_SECRET: 'segredo',
      PLUGGY_ITEM_ID: 'item',
    })
    expect(c).toEqual({ clientId: 'id', clientSecret: 'segredo', itemId: 'item', itemIds: ['item'] })
  })

  it('diz só os NOMES do que falta, sem valores', () => {
    expect(() => lerConfigPluggy({ PLUGGY_CLIENT_SECRET: 'valor-secreto' })).toThrow(
      /PLUGGY_CLIENT_ID, PLUGGY_ITEM_ID/,
    )
    try {
      lerConfigPluggy({ PLUGGY_CLIENT_SECRET: 'valor-secreto' })
    } catch (e) {
      expect(String(e)).not.toContain('valor-secreto')
    }
  })

  it('trata valor vazio como faltando', () => {
    expect(() =>
      lerConfigPluggy({ PLUGGY_CLIENT_ID: '', PLUGGY_CLIENT_SECRET: 'a', PLUGGY_ITEM_ID: 'b' }),
    ).toThrow(/PLUGGY_CLIENT_ID/)
  })
  it('aceita vários bancos em PLUGGY_ITEM_IDS, sem repetir e ignorando espaços e vazios', () => {
    const c = lerConfigPluggy({ PLUGGY_CLIENT_ID: 'id', PLUGGY_CLIENT_SECRET: 's', PLUGGY_ITEM_ID: 'a', PLUGGY_ITEM_IDS: ' b, a ,,c ' })
    expect(c.itemIds).toEqual(['a', 'b', 'c'])
    expect(c.itemId).toBe('a')
  })
  it('só PLUGGY_ITEM_IDS também basta', () => {
    expect(lerConfigPluggy({ PLUGGY_CLIENT_ID: 'id', PLUGGY_CLIENT_SECRET: 's', PLUGGY_ITEM_IDS: 'x,y' }).itemIds).toEqual(['x', 'y'])
  })
})

describe('juntarItemIds', () => {
  it('une Vercel e guardadas sem repetir, com as da Vercel primeiro', () => {
    expect(juntarItemIds(['a', 'b'], ['c', 'a', ' d '])).toEqual(['a', 'b', 'c', 'd'])
  })
  it('sem guardadas, fica só o que já existia; ignora vazios', () => {
    expect(juntarItemIds(['a'], [])).toEqual(['a'])
    expect(juntarItemIds(['a'], ['', ' '])).toEqual(['a'])
  })
})

describe('itemIdsDaVercel', () => {
  it('lê PLUGGY_ITEM_ID e PLUGGY_ITEM_IDS sem repetir e sem exigir credenciais', () => {
    expect(itemIdsDaVercel({ PLUGGY_ITEM_ID: 'a', PLUGGY_ITEM_IDS: ' a , b ,' })).toEqual(['a', 'b'])
    expect(itemIdsDaVercel({})).toEqual([])
  })
})

describe('itemIdValido', () => {
  it('só aceita uuid', () => {
    expect(itemIdValido('e062ab2b-9006-45e8-b689-defabba53647')).toBe(true)
    for (const v of ['', 'abc', 123, null, 'e062ab2b-9006-45e8-b689-defabba5364', "x'; drop table"]) expect(itemIdValido(v)).toBe(false)
  })
})

describe('lerEnderecoDashboard', () => {
  const base = 'https://dashboard.pluggy.ai/applications/4c2f288c-e9a4-4a41-97c0-96f33efc698b/demo'
  it('devolve o endereço sem o ?itemId e sem #', () => {
    expect(lerEnderecoDashboard({ PLUGGY_DASHBOARD_URL: ` ${base}?itemId=480368f7-3576-42f1-b3a3-134e72b4206d#x ` })).toBe(base)
    expect(lerEnderecoDashboard({ PLUGGY_DASHBOARD_URL: base })).toBe(base)
  })
  it('nulo se faltar, não for https ou for de outro site', () => {
    expect(lerEnderecoDashboard({})).toBeNull()
    expect(lerEnderecoDashboard({ PLUGGY_DASHBOARD_URL: '' })).toBeNull()
    expect(lerEnderecoDashboard({ PLUGGY_DASHBOARD_URL: 'http://dashboard.pluggy.ai/x' })).toBeNull()
    expect(lerEnderecoDashboard({ PLUGGY_DASHBOARD_URL: 'https://dashboard.pluggy.ai.evil.com/x' })).toBeNull()
    expect(lerEnderecoDashboard({ PLUGGY_DASHBOARD_URL: 'javascript:alert(1)' })).toBeNull()
    expect(lerEnderecoDashboard({ PLUGGY_DASHBOARD_URL: 'não é endereço' })).toBeNull()
  })
})

describe('extrairItemId', () => {
  const id = '480368f7-3576-42f1-b3a3-134e72b4206d'
  it('aceita o id puro, com espaços, ou o endereço inteiro da página', () => {
    expect(extrairItemId(`  ${id}\n`)).toBe(id)
    expect(extrairItemId(`https://dashboard.pluggy.ai/applications/x/demo?itemId=${id}`)).toBe(id)
    expect(extrairItemId(`https://x/demo?a=1&itemId=${id}&b=2`)).toBe(id)
  })
  it('texto sem itemId volta como veio (a validação recusa depois)', () => {
    expect(extrairItemId(' abc ')).toBe('abc')
  })
})
