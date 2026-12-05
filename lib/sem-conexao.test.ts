import { afterEach, describe, expect, it, vi } from 'vitest'

// As listas são montadas quando o arquivo carrega, por isso cada caso recarrega os módulos com a variável certa.
async function carregar(valor?: string) {
  vi.resetModules()
  if (valor === undefined) vi.unstubAllEnvs()
  else vi.stubEnv('NEXT_PUBLIC_CONEXAO_BANCARIA', valor)
  const [listas, config] = await Promise.all([import('./listas-contas'), import('./configuracoes')])
  const rotulos = (secoes: { itens: { rotulo: string }[] }[]) => secoes.flatMap((s) => s.itens.map((i) => i.rotulo))
  return {
    mes: rotulos(listas.LISTA_MES),
    investimentos: rotulos(listas.LISTA_INVESTIMENTOS),
    config: rotulos(config.SECOES_CONFIG),
  }
}

afterEach(() => vi.unstubAllEnvs())

describe('listas sem a conexão automática com o banco', () => {
  it('ligada (padrão): o atalho "Adicionar outro banco" aparece onde sempre apareceu', async () => {
    const r = await carregar()
    expect(r.mes).toContain('Adicionar outro banco')
    expect(r.investimentos).toContain('Adicionar outro banco')
    expect(r.config).toContain('Adicionar outro banco')
  })

  it('desligada: o atalho some de todas as listas e o resto continua', async () => {
    const r = await carregar('desligada')
    for (const lista of [r.mes, r.investimentos, r.config]) expect(lista).not.toContain('Adicionar outro banco')
    expect(r.mes).toContain('Importar extratos')
    expect(r.mes).toContain('Lançar gasto ou entrada à mão')
    expect(r.investimentos).toContain('Nomes dos bancos')
    expect(r.config).toContain('Importar extratos')
  })
})
