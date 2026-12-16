// Os textos das telas de Configurações > Muse, num lugar só (e testados). O Muse é da Meta: o que ele lê sai do Levia e vai para os servidores dela,
// então estes textos precisam dizer, sem enfeite, o que sai, o que ele pode propor e o que nunca sai. Mudou uma rota ou uma regra do Muse, mude aqui também.

import type { EscopoDaChave } from './agenda-pedidos'

// Duas linhas no topo da tela inicial do Muse; o detalhe fica em "O que o Muse pode ver".
export const AVISO_CURTO_DO_MUSE = 'O Muse é da Meta: o que você liberar sai do Levia e vai para os servidores dela. Ele só lê e propõe; nada muda sem a sua confirmação.'

// Ao escolher o que a chave permite (curto; o detalhe fica em "O que o Muse pode ver").
export const ESCOPO_NA_TELA: Record<EscopoDaChave, { rotulo: string; descricao: string }> = {
  leitura: { rotulo: 'Só leitura', descricao: 'O Muse só lê. Não propõe nem muda nada.' },
  agenda: { rotulo: 'Leitura e agenda', descricao: 'Lê e também propõe compromissos, contas, gastos e lançamentos de veículo. Nada entra no Levia sem você confirmar em Pedidos do Muse.' },
}

export type SecaoDoQueOMuseVe = { titulo: string; itens: string[] }

export const SECOES_DO_QUE_O_MUSE_VE: SecaoDoQueOMuseVe[] = [
  {
    titulo: 'O que sai do Levia',
    itens: ['Só dados da casa Família, nunca do seu espaço Meu.', 'Eles vão para os servidores da Meta, que é quem faz o Muse.'],
  },
  {
    titulo: 'O que o Muse pode ler (qualquer chave)',
    itens: [
      'Contas a pagar e o que pede atenção.',
      'O mês: entrou, gastou, saldos e fatura do cartão.',
      'Agenda, tarefas, lembretes e datas da família (de adultos).',
      'Avisos de compromissos que outro adulto marcou para você (criado, alterado ou cancelado). Cada Muse lê só os avisos da própria pessoa.',
      'Orçamentos, gastos por categoria e previsão dos próximos meses.',
      'Saúde financeira, sem o saldo da reserva (só a faixa e os meses cobertos).',
      'Veículos da família: apelido, tipo, ano, vencimentos, manutenção, km, consumo e custos somados.',
    ],
  },
  {
    titulo: 'O que o Muse pode propor (só chave “Leitura e agenda”)',
    itens: [
      'Criar compromisso, e excluir os que ele mesmo criou.',
      'Criar uma conta a pagar avulsa e lançar um gasto manual.',
      'Lançar km, abastecimento, serviço feito ou renovar um vencimento de veículo.',
      'Propor um plano com custo previsto, para os adultos.',
      'Tudo isso só vale depois que você confirma em Pedidos do Muse, em até 24 horas.',
      'Marcar como entregue um aviso de compromisso que ele já passou a você. Isso não confirma nada: a resposta (Vou, Talvez, Não vou) é sempre no Levia.',
    ],
  },
  {
    titulo: 'O que nunca sai',
    itens: [
      'Dados dos filhos e os pedidos deles.',
      'Presente oculto.',
      'Investimentos e projetos.',
      'CNH e veículos do espaço Meu.',
      'Placa, marca, modelo e valor de compra dos veículos.',
    ],
  },
]
