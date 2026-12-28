import { describe, expect, it } from 'vitest'
import { CAMPOS_DO_MUSE, ROTAS_DO_MUSE, aplicarListaBranca, aplicarListaBrancaEmLista } from './lista-branca'

describe('lista branca de campos', () => {
  // Trava a lista: acrescentar ou tirar um campo exige mexer aqui, de propósito, na revisão da PR.
  it('os campos de cada rota são exatamente estes', () => {
    expect(CAMPOS_DO_MUSE).toEqual({
      atencao: ['id', 'fonte', 'titulo', 'detalhe', 'dia', 'hora', 'urgente'],
      mes: ['mes', 'entrou', 'gastou', 'faturaDoMes', 'faturaPaga', 'sobrou', 'faturaEmAberto'],
      'contas-a-pagar': ['id', 'nome', 'valor', 'valorDaConta', 'vencimento', 'situacao'],
      agenda: ['id', 'tipo', 'titulo', 'dia', 'hora', 'detalhe'],
      pedido: ['id', 'acao', 'situacao', 'expiraEm', 'titulo', 'dia', 'horaInicio', 'horaFim', 'local', 'compromissoId', 'valor', 'grupo', 'sub', 'nota', 'apelido', 'km', 'quantidade', 'tanqueCheio', 'itens', 'tipoVencimento', 'contaId', 'competencia', 'alcance', 'valorAnterior'],
      'criados-pelo-muse': ['id', 'titulo', 'dia', 'horaInicio'],
      orcamentos: ['grupo', 'sub', 'teto', 'gasto', 'percentualUsado', 'restante'],
      'gastos-por-categoria': ['grupo', 'sub', 'total'],
      previsao: ['mes', 'entra', 'sai', 'sobra'],
      impacto: ['categoria', 'mes', 'valor', 'teto', 'gasto', 'restante', 'restanteAposValor', 'cabe', 'sobraDoMesAposValor'],
      analise: ['hoje', 'mes', 'mesAnterior', 'ateODia'],
      'analise-atencao': ['id', 'tipo', 'titulo', 'detalhe', 'urgente'],
      'analise-comparativo': ['grupo', 'atual', 'anterior', 'diferenca', 'variacaoPercentual'],
      'analise-proximos': ['id', 'tipo', 'titulo', 'dia', 'hora', 'detalhe'],
      'analise-frases': ['texto'],
      datas: ['id', 'tipo', 'titulo', 'dia', 'faltam', 'lembrarPresente'],
      saude: ['mes', 'semRenda', 'gastoPct', 'projecaoPct', 'ritmo', 'reservaMeses', 'reservaFaixa', 'cartaoPctRenda', 'cartaoParcelasFuturas', 'conferirPendentes', 'orcamentosPerto', 'orcamentosEstourados'],
      'saude-orcamentos': ['grupo', 'sub', 'teto', 'gasto', 'percentualUsado', 'estado'],
      veiculos: ['apelido', 'tipo', 'ano', 'kmAtual', 'kmAtualEm', 'consumoMedio', 'consumoUltimo', 'consumoUnidade', 'pedemAtencao', 'gastoMes', 'gastoAno', 'custoPorKmMes', 'custoPorKmAno'],
      'veiculos-vencimentos': ['nome', 'venceEm', 'estado', 'texto'],
      'veiculos-manutencao': ['item', 'estado', 'texto', 'ultimaData', 'ultimoKm'],
      avisos: ['id', 'tipo', 'versao', 'titulo', 'dia', 'horaInicio', 'horaFim', 'local', 'criadoPor'],
    })
  })
  it('nenhuma rota libera campo que identifica pessoa, e-mail, caminho interno ou investimento', () => {
    const proibidos = ['userId', 'user_id', 'casaId', 'casa_id', 'email', 'href', 'convidados', 'investimentos', 'placa', 'marca', 'modelo', 'valorCompra', 'cpf', 'chave', 'hash', 'token']
    for (const rota of ROTAS_DO_MUSE) for (const campo of CAMPOS_DO_MUSE[rota]) expect(proibidos).not.toContain(campo)
  })
  it('um campo novo que o servidor monte por engano é descartado', () => {
    const saida = aplicarListaBranca('atencao', { id: 'conta:1', fonte: 'conta', titulo: 'Luz', detalhe: 'Vence hoje', dia: '2026-12-12', hora: null, urgente: true, href: '/contas/pagar', userId: 'abc', email: 'a@b.c', casaId: 'x' })
    expect(saida).toEqual({ id: 'conta:1', fonte: 'conta', titulo: 'Luz', detalhe: 'Vence hoje', dia: '2026-12-12', hora: null, urgente: true })
    expect(Object.keys(saida).sort()).toEqual([...CAMPOS_DO_MUSE.atencao].sort())
  })
  it('campo ausente não aparece (não vira undefined nem nulo)', () => {
    expect(aplicarListaBranca('mes', { mes: '2026-12', entrou: 100 })).toEqual({ mes: '2026-12', entrou: 100 })
  })
  it('campo da lista com objeto, lista ou função dentro é descartado', () => {
    const saida = aplicarListaBranca('agenda', { id: '1', tipo: 'compromisso', titulo: { nome: 'x' }, dia: ['2026-12-12'], hora: () => 1, detalhe: 'ok' })
    expect(saida).toEqual({ id: '1', tipo: 'compromisso', detalhe: 'ok' })
  })
  it('aplica em cada item da lista, na ordem', () => {
    expect(aplicarListaBrancaEmLista('contas-a-pagar', [{ id: 'a', nome: 'Luz', valor: 10, extra: 1 }, { id: 'b', nome: 'Água', valor: 5, vencimento: '2026-12-20', situacao: 'pendente' }])).toEqual([
      { id: 'a', nome: 'Luz', valor: 10 },
      { id: 'b', nome: 'Água', valor: 5, vencimento: '2026-12-20', situacao: 'pendente' },
    ])
  })
})
