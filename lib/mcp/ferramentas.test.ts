import { describe, expect, it } from 'vitest'
import { CAMPOS_DO_PEDIDO } from '@/lib/muse/agenda-pedidos'
import { CAMPOS_DO_PEDIDO_DE_CONTA } from '@/lib/muse/conta-pedidos'
import { CAMPOS_DO_PEDIDO_DE_VALOR } from '@/lib/muse/conta-valor-pedidos'
import { CAMPOS_DO_PEDIDO_DE_GASTO } from '@/lib/muse/gasto-pedidos'
import { CAMPOS_DO_PEDIDO_DE_PLANO } from '@/lib/muse/plano-pedidos'
import { CAMPOS_DO_PEDIDO_DE_VEICULO } from '@/lib/muse/veiculo-pedidos'
import { FERRAMENTAS, NOMES_DAS_FERRAMENTAS, acharFerramenta, dicasDaFerramenta, ferramentasDaConexao, podeUsarFerramenta } from './ferramentas'

const porTipo = (tipo: string) => FERRAMENTAS.filter((f) => f.tipo === tipo).map((f) => f.nome)
const campos = (nome: string) => Object.keys(acharFerramenta(nome)!.entrada.properties).sort()

describe('catálogo de ferramentas do conector', () => {
  // Trava o catálogo: acrescentar ou tirar uma ferramenta exige mexer aqui, de propósito, na revisão da PR.
  it('as ferramentas são exatamente estas, por tipo', () => {
    expect(porTipo('leitura')).toEqual([
      'ver_o_que_pede_atencao',
      'ver_resumo_do_mes',
      'ver_contas_a_pagar',
      'ver_agenda',
      'ver_orcamentos',
      'ver_gastos_por_categoria',
      'ver_previsao',
      'ver_se_cabe_no_orcamento',
      'ver_analise_do_mes',
      'ver_datas_da_familia',
      'ver_saude_financeira',
      'ver_veiculos',
      'ver_lista_de_compras',
      'ver_tarefas',
      'ver_lembretes',
      'ver_pedido',
      'ver_compromissos_criados_pelo_claude',
    ])
    expect(porTipo('pedido')).toEqual([
      'propor_compromisso',
      'propor_compromisso_com_custo',
      'propor_excluir_compromisso',
      'propor_gasto',
      'propor_conta_a_pagar',
      'propor_valor_da_conta',
      'propor_km',
      'propor_abastecimento',
      'propor_servico_do_veiculo',
      'propor_vencimento_do_veiculo',
    ])
    expect(porTipo('direta')).toEqual(['adicionar_item_de_compra', 'marcar_item_comprado', 'criar_tarefa', 'marcar_tarefa_feita', 'criar_lembrete', 'marcar_lembrete_feito'])
  })

  it('gasto, conta, compromisso e veículo nunca são escrita direta', () => {
    for (const f of FERRAMENTAS.filter((x) => x.tipo === 'direta')) expect(f.nome).not.toMatch(/gasto|conta|compromisso|veiculo|km|abastecimento|servico|vencimento/)
  })

  it('nomes únicos e no formato aceito pelo MCP', () => {
    expect(new Set(NOMES_DAS_FERRAMENTAS).size).toBe(NOMES_DAS_FERRAMENTAS.length)
    for (const n of NOMES_DAS_FERRAMENTAS) expect(n).toMatch(/^[a-z0-9_]{1,64}$/)
  })

  it('cada entrada é fechada e todo campo obrigatório existe', () => {
    for (const f of FERRAMENTAS) {
      expect(f.entrada.type).toBe('object')
      expect(f.entrada.additionalProperties).toBe(false)
      for (const r of f.entrada.required) expect(Object.keys(f.entrada.properties)).toContain(r)
      expect(f.titulo.length).toBeGreaterThan(3)
      expect(f.descricao.length).toBeGreaterThan(20)
      expect(f.descricao).not.toMatch(/Muse/)
    }
  })

  it('os pedidos usam os mesmos campos das rotas do Muse (as validações de lib/muse servem sem mudança)', () => {
    expect(campos('propor_compromisso')).toEqual([...CAMPOS_DO_PEDIDO].sort())
    expect(campos('propor_compromisso_com_custo')).toEqual([...CAMPOS_DO_PEDIDO_DE_PLANO].sort())
    expect(campos('propor_excluir_compromisso')).toEqual(['compromissoId'])
    expect(campos('propor_gasto')).toEqual([...CAMPOS_DO_PEDIDO_DE_GASTO].sort())
    expect(campos('propor_conta_a_pagar')).toEqual([...CAMPOS_DO_PEDIDO_DE_CONTA].sort())
    expect(campos('propor_km')).toEqual([...CAMPOS_DO_PEDIDO_DE_VEICULO.km].sort())
    expect(campos('propor_abastecimento')).toEqual([...CAMPOS_DO_PEDIDO_DE_VEICULO.abastecimento].sort())
    expect(campos('propor_servico_do_veiculo')).toEqual([...CAMPOS_DO_PEDIDO_DE_VEICULO.servico].sort())
    expect(campos('propor_vencimento_do_veiculo')).toEqual([...CAMPOS_DO_PEDIDO_DE_VEICULO.vencimento].sort())
    expect(campos('propor_valor_da_conta')).toEqual([...CAMPOS_DO_PEDIDO_DE_VALOR].sort())
  })

  it('todo pedido avisa que espera confirmação no Levia', () => {
    for (const f of FERRAMENTAS.filter((x) => x.tipo === 'pedido')) expect(f.descricao).toContain('confirmar no app')
  })

  it('a CNH não passa pelo conector', () => {
    expect(acharFerramenta('propor_vencimento_do_veiculo')!.entrada.properties.tipo.enum).toEqual(['ipva', 'licenciamento', 'seguro', 'outro'])
  })
})

describe('quem usa cada ferramenta', () => {
  it('conexão só de leitura vê e usa só as de leitura', () => {
    const vistas = ferramentasDaConexao('leitura')
    expect(vistas.every((f) => f.tipo === 'leitura')).toBe(true)
    expect(podeUsarFerramenta('ver_agenda', 'leitura')).toBe(true)
    expect(podeUsarFerramenta('propor_gasto', 'leitura')).toBe(false)
    expect(podeUsarFerramenta('adicionar_item_de_compra', 'leitura')).toBe(false)
  })
  it('conexão com escrita usa todas', () => {
    expect(ferramentasDaConexao('leitura_e_escrita')).toHaveLength(FERRAMENTAS.length)
    expect(podeUsarFerramenta('propor_gasto', 'leitura_e_escrita')).toBe(true)
    expect(podeUsarFerramenta('criar_lembrete', 'leitura_e_escrita')).toBe(true)
  })
  it('permissão estranha conta como leitura', () => {
    expect(podeUsarFerramenta('criar_tarefa', 'agenda')).toBe(false)
    expect(podeUsarFerramenta('criar_tarefa', undefined)).toBe(false)
  })
  it('ferramenta desconhecida nunca passa', () => {
    for (const n of ['apagar_tudo', '', null, undefined, 42, 'VER_AGENDA']) expect(podeUsarFerramenta(n, 'leitura_e_escrita')).toBe(false)
    expect(acharFerramenta('apagar_tudo')).toBeNull()
  })
})

describe('dicas para o Claude', () => {
  it('leitura é só leitura; nada apaga; nada sai do Levia', () => {
    for (const f of FERRAMENTAS) {
      const d = dicasDaFerramenta(f)
      expect(d.readOnlyHint).toBe(f.tipo === 'leitura')
      expect(d.destructiveHint).toBe(false)
      expect(d.openWorldHint).toBe(false)
    }
  })
  it('marcar é idempotente; criar e propor não', () => {
    expect(dicasDaFerramenta(acharFerramenta('marcar_item_comprado')!).idempotentHint).toBe(true)
    expect(dicasDaFerramenta(acharFerramenta('criar_tarefa')!).idempotentHint).toBe(false)
    expect(dicasDaFerramenta(acharFerramenta('propor_gasto')!).idempotentHint).toBe(false)
  })
})
