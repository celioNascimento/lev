// Regras puras de "Meus dados" (LGPD, PR 3): o que entra no resumo e no arquivo que a pessoa baixa, e o que fica de fora.
//
// O dado do Levia mora numa casa (`casa_id`), não na pessoa. Por isso o arquivo tem três partes:
//  1. A CONTA da pessoa (perfil, participação nas casas, consentimentos, avisos no celular).
//  2. O espaço MEU: a casa pessoal inteira (é só dela).
//  3. A FAMÍLIA: só as linhas que apontam para a pessoa (o que ela criou, pediu ou respondeu). O resto da Família pertence à casa
//     e a dados de outras pessoas, e fica de fora (dados de terceiros).
// Cada tabela tem a ordem de leitura (a chave primária), para paginar sem repetir nem perder linha.

export type GrupoDeDados = 'conta' | 'dinheiro' | 'projetos' | 'veiculos' | 'cofre' | 'quadro' | 'familia'

export const ROTULO_DO_GRUPO: Record<GrupoDeDados, string> = {
  conta: 'Conta e acesso',
  dinheiro: 'Dinheiro',
  projetos: 'Projetos',
  veiculos: 'Veículos',
  cofre: 'Cofre (só texto cifrado)',
  quadro: 'Quadro',
  familia: 'Registro da família',
}

type Base = { tabela: string; rotulo: string; grupo: GrupoDeDados; ordem: string[]; omitir?: string[] }

// Tabela inteira de uma casa (o espaço Meu).
export type TabelaDaCasa = Base

// Linhas que apontam para a pessoa: qualquer uma das colunas igual ao id dela.
export type TabelaDaPessoa = Base & { colunas: string[] }

const T = (tabela: string, rotulo: string, grupo: GrupoDeDados, ordem: string[] = ['id'], omitir?: string[]): TabelaDaCasa => ({ tabela, rotulo, grupo, ordem, omitir })

// Tudo o que tem `casa_id`. Um teste confere, nas migrations, que nenhuma tabela nova com `casa_id` fica de fora (daqui ou da lista de exclusões).
export const TABELAS_DO_MEU: TabelaDaCasa[] = [
  // Dinheiro
  T('conexoes_bancarias', 'Bancos conectados', 'dinheiro', ['id'], ['pluggy_item_id']),
  T('contas_bancarias', 'Contas e cartões', 'dinheiro'),
  T('transacoes_bancarias', 'Lançamentos', 'dinheiro'),
  T('faturas_cartao', 'Faturas do cartão', 'dinheiro'),
  T('faturas_mes', 'Faturas por mês', 'dinheiro'),
  T('faturas_pagas', 'Faturas pagas', 'dinheiro'),
  T('compras_fatura', 'Compras da fatura', 'dinheiro'),
  T('investimentos', 'Investimentos', 'dinheiro'),
  T('historico_investimentos', 'Histórico dos investimentos', 'dinheiro'),
  T('categoria_investimento', 'Categorias dos investimentos', 'dinheiro'),
  T('ajustes_caixa', 'Ajustes de caixa', 'dinheiro'),
  T('apelidos_banco', 'Apelidos dos bancos', 'dinheiro', ['casa_id', 'nome_original']),
  T('categorias_usuario', 'Categorias suas', 'dinheiro', ['casa_id', 'nome']),
  T('categorias_renda_usuario', 'Categorias de renda suas', 'dinheiro', ['casa_id', 'nome']),
  T('config_cartao', 'Configuração dos cartões', 'dinheiro', ['casa_id']),
  T('config_cartao_conta', 'Configuração de cada cartão', 'dinheiro'),
  T('contas_a_pagar', 'Contas a pagar', 'dinheiro'),
  T('pagamentos_conta', 'Pagamentos das contas', 'dinheiro', ['conta_id', 'competencia']),
  T('contas_a_pagar_valores', 'Valores do mês das contas', 'dinheiro', ['conta_id', 'competencia']),
  T('divisoes_transacao', 'Divisões de lançamentos', 'dinheiro'),
  T('importacoes', 'Importações de extrato', 'dinheiro'),
  T('notas_transacao', 'Anotações nos lançamentos', 'dinheiro', ['transacao_id']),
  T('ocultacoes_transacao', 'Lançamentos escondidos', 'dinheiro'),
  T('orcamentos_categoria', 'Orçamentos por categoria', 'dinheiro', ['casa_id', 'grupo']),
  T('orcamentos_excluidos', 'Orçamentos excluídos', 'dinheiro', ['casa_id', 'grupo', 'sub']),
  T('orcamentos_subcategoria', 'Orçamentos por subcategoria', 'dinheiro', ['casa_id', 'grupo', 'sub']),
  T('regras_categoria', 'Regras de categoria', 'dinheiro'),
  T('renda_casa', 'Renda', 'dinheiro'),
  T('sugestoes_recusadas', 'Sugestões recusadas', 'dinheiro', ['conta_id', 'competencia', 'transacao_id']),
  T('lancamentos_consolidados', 'Lançamentos juntados', 'dinheiro', ['banco_id']),
  T('pares_recusados', 'Pares de lançamentos recusados', 'dinheiro', ['manual_id', 'banco_id']),
  T('tag_transacao', 'Tags nos lançamentos', 'dinheiro', ['tag_id', 'transacao_id']),
  T('tags', 'Tags', 'dinheiro'),
  T('transferencias_internas', 'Transferências entre suas contas', 'dinheiro'),
  // Projetos
  T('projetos', 'Projetos', 'projetos'),
  T('projeto_itens', 'Itens dos projetos', 'projetos'),
  T('projeto_previsto', 'Previsões dos projetos', 'projetos'),
  T('projeto_gastos', 'Gastos dos projetos', 'projetos'),
  T('projeto_notas_mes', 'Notas dos projetos', 'projetos'),
  T('projeto_item_links', 'Links dos itens dos projetos', 'projetos'),
  // Veículos
  T('veiculos', 'Veículos', 'veiculos'),
  T('veiculo_leituras', 'Quilometragem', 'veiculos'),
  T('veiculo_abastecimentos', 'Abastecimentos', 'veiculos'),
  T('veiculo_gastos', 'Gastos dos veículos', 'veiculos'),
  T('veiculo_planos', 'Planos de manutenção', 'veiculos'),
  T('veiculo_manutencoes', 'Manutenções', 'veiculos'),
  T('veiculo_vencimentos', 'Vencimentos (IPVA, seguro, CNH)', 'veiculos'),
  T('veiculo_vencimento_historico', 'Histórico dos vencimentos', 'veiculos'),
  // Cofre: o servidor só guarda texto cifrado, e é assim que sai.
  T('cofre_itens', 'Itens do cofre (cifrados)', 'cofre'),
  T('cofre_avisos_saida', 'Avisos de saída do cofre', 'cofre'),
  // Quadro
  T('quadro_compras', 'Lista de compras', 'quadro'),
  T('quadro_compromissos', 'Compromissos', 'quadro'),
  T('quadro_compromisso_custos', 'Custo previsto dos compromissos', 'dinheiro', ['compromisso_id']),
  T('quadro_convites', 'Respostas a compromissos', 'quadro'),
  T('quadro_lembretes', 'Lembretes', 'quadro'),
  T('quadro_pedidos', 'Pedidos de permissão', 'quadro'),
  T('quadro_pedidos_respostas', 'Respostas aos pedidos', 'quadro'),
  T('quadro_pedidos_vistos', 'Pedidos vistos', 'quadro'),
  T('quadro_tarefas', 'Tarefas', 'quadro'),
  // Registro
  T('casa_registro', 'Registro da casa', 'familia'),
  T('casa_convites', 'Convites feitos', 'familia', ['id'], ['codigo_hash']),
  T('casa_tablet_codigos', 'Códigos de tablet', 'familia', ['id'], ['codigo_hash']),
  T('casa_datas', 'Datas da família', 'familia'),
]

const P = (tabela: string, rotulo: string, grupo: GrupoDeDados, colunas: string[], ordem: string[] = ['id'], omitir?: string[]): TabelaDaPessoa => ({ tabela, rotulo, grupo, colunas, ordem, omitir })

// Na Família: só o que aponta para a pessoa.
export const TABELAS_DA_PESSOA_NA_FAMILIA: TabelaDaPessoa[] = [
  P('quadro_compromissos', 'Compromissos que você criou ou que foram marcados para você', 'quadro', ['criado_por', 'para_quem']),
  P('quadro_compras', 'Itens de compras que você criou', 'quadro', ['criado_por']),
  P('quadro_convites', 'Suas respostas a compromissos', 'quadro', ['user_id']),
  P('quadro_lembretes', 'Lembretes seus', 'quadro', ['responsavel_id', 'criado_por']),
  P('quadro_pedidos', 'Pedidos de permissão seus', 'quadro', ['filho_id']),
  P('quadro_pedidos_respostas', 'Respostas suas aos pedidos', 'quadro', ['user_id']),
  P('quadro_pedidos_vistos', 'Pedidos que você viu', 'quadro', ['user_id']),
  P('quadro_tarefas', 'Tarefas suas', 'quadro', ['responsavel_id', 'criado_por']),
  P('casa_registro', 'Registro da família sobre você', 'familia', ['ator_id', 'alvo_id']),
  P('casa_convites', 'Convites que você fez', 'familia', ['criado_por'], ['id'], ['codigo_hash']),
  P('casa_tablet_codigos', 'Códigos de tablet que você criou', 'familia', ['criado_por'], ['id'], ['codigo_hash']),
  P('cofre_itens', 'Itens do cofre que você criou (cifrados)', 'cofre', ['criado_por']),
]

// A conta da pessoa (não depende de casa).
export const TABELAS_DA_CONTA: TabelaDaPessoa[] = [
  P('perfis_pessoa', 'Perfil', 'conta', ['user_id'], ['user_id']),
  P('casa_membros', 'Casas de que você participa', 'conta', ['user_id'], ['casa_id', 'user_id']),
  P('consentimentos', 'Aceites e consentimentos', 'conta', ['user_id', 'responsavel_id']),
  // Só o fato de haver aviso ligado e quando; o endereço e as chaves do aparelho ficam de fora.
  P('assinaturas_push', 'Avisos no celular', 'conta', ['user_id'], ['id'], ['endpoint', 'p256dh', 'auth']),
  // Nome, modelo e datas do aparelho; o id da sessão fica de fora (é material de segurança).
  P('aparelhos_widget', 'Aparelhos do widget', 'conta', ['user_id'], ['id'], ['sessao_id', 'fcm_token']),
  // Nome, prefixo e datas da chave do Muse; o hash fica de fora (é material de segurança).
  P('chaves_muse', 'Chaves do Muse', 'conta', ['user_id'], ['id'], ['hash']),
  // Aplicativos conectados por OAuth (docs/passagem-mcp.md): nome do aplicativo, para onde o login volta, a permissão e as datas.
  P('conexoes_mcp', 'Aplicativos conectados', 'conta', ['user_id']),
  // Pedidos que o Muse fez em nome da pessoa (criar ou excluir compromisso) e o que ela decidiu; apagados após 30 dias.
  P('muse_pedidos', 'Pedidos do Muse e do Claude', 'conta', ['user_id']),
  P('muse_leituras', 'Leitura do Muse', 'conta', ['user_id']),
  // Avisos entre adultos (docs/passagem-muse-avisos-adultos.md): o que o Muse da pessoa consulta sobre compromissos marcados para ela. Só o cancelado guarda
  // texto (título, dia e hora de início); apagados 7 dias depois de entregues ou expirados.
  P('muse_avisos', 'Avisos de compromissos pelo Muse', 'conta', ['user_id']),
]

// Tabelas com `casa_id` que de propósito NÃO saem no arquivo, e por quê. O teste das migrations usa esta lista.
export const FORA_DO_ARQUIVO: Record<string, string> = {
  cofre_chave_casa: 'Chave cifrada do cofre da Família: material de segurança, não é dado seu para baixar.',
  // Ficha da criança: dado de menor (e de saúde) que pertence à criança, não à pessoa que baixa o arquivo. Sai pelo canal do titular (art. 18),
  // porque a parte sensível só o servidor decifra. A exclusão não depende disto: a ficha sai em cascata com a família ou com o filho.
  filho_fichas: 'Ficha da criança (parte aberta): dado de menor, sai pelo canal do titular.',
  filho_fichas_sensivel: 'Ficha da criança (parte sensível, cifrada): só o servidor decifra; sai pelo canal do titular.',
  // Quais filhos entram em cada compromisso: liga uma criança a um compromisso (às vezes uma consulta). A exclusão não depende disto: sai em cascata com o compromisso ou com o filho.
  quadro_compromisso_filhos: 'Ligação entre compromissos e filhos: dado de menor, sai pelo canal do titular (PR 6 de docs/passagem-compromissos-dos-filhos.md).',
}

// O que não está no arquivo, para a pessoa saber (vai dentro do próprio arquivo e na tela).
export const AVISOS_DO_ARQUIVO: string[] = [
  'Dados da Família que pertencem à casa (contas, lançamentos, projetos, veículos) não entram: eles são da família toda e trazem dados de outras pessoas. Peça ao canal de privacidade se precisar de algum deles.',
  'O cofre sai só com os itens cifrados. As chaves do cofre e o endereço do aviso no celular não são exportados, por segurança.',
  'O código dos convites e dos tablets não é guardado em texto, então não existe para exportar.',
  'A ficha da criança (dados de menor e de saúde preenchidos pelos pais) não entra neste arquivo, porque a parte de saúde fica cifrada e só o servidor abre. Peça pelo canal de privacidade em /titular.',
]

export function removerColunas(linhas: Record<string, unknown>[], omitir: string[] | undefined): Record<string, unknown>[] {
  if (!omitir || omitir.length === 0) return linhas
  return linhas.map((l) => Object.fromEntries(Object.entries(l).filter(([k]) => !omitir.includes(k))))
}

export const nomeDoArquivo = (agora: Date): string => `lev-meus-dados-${agora.toISOString().slice(0, 10)}.json`
