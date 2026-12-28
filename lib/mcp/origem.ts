// Conector do Claude, PR 1: a marca de origem do que entra por pedido do Claude. Regra pura.
// O compromisso confirmado ganha `origem = 'claude'` (a coluna hoje aceita só 'muse'; a migration é da PR 4) e o selo "via Claude".
// O Claude só pode propor excluir o que entrou por pedido dele. Os criados no app, ou pelo Muse, nunca.

export const ORIGEM_DO_CLAUDE = 'claude'
export const SELO_DO_CLAUDE = 'via Claude'

export const podeExcluirPeloClaude = (c: { origem: string | null | undefined }): boolean => c.origem === ORIGEM_DO_CLAUDE
