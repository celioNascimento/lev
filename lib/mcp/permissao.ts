// Conector do Claude (servidor MCP do Levia), PR 1: o que cada conexão pode fazer. Só regras puras, sem banco e sem rede.
// Cada pessoa conecta o próprio Claude pelo login do Levia (senha + código) e escolhe, na tela de consentimento, entre "só leitura"
// e "leitura e escrita". A escolha fica guardada na conexão (PR 2), não no token, porque o servidor OAuth do Supabase não
// garante escopos próprios. Na dúvida, a conexão só lê (falha fechada).

export type PermissaoDaConexao = 'leitura' | 'leitura_e_escrita'
export const PERMISSOES: readonly PermissaoDaConexao[] = ['leitura', 'leitura_e_escrita']
export const PERMISSAO_PADRAO: PermissaoDaConexao = 'leitura'

// Valor ausente, desconhecido ou de outro tipo vira "leitura": a conexão nunca ganha poder por engano.
export const permissaoDaConexao = (v: unknown): PermissaoDaConexao => (v === 'leitura_e_escrita' ? 'leitura_e_escrita' : 'leitura')

export const podeEscrever = (permissao: unknown): boolean => permissao === 'leitura_e_escrita'

// Textos da tela de consentimento (PR 2). Ficam aqui para o teste travar o que a pessoa lê.
export const ROTULO_DA_PERMISSAO: Record<PermissaoDaConexao, string> = {
  leitura: 'Só leitura',
  leitura_e_escrita: 'Leitura e escrita',
}
export const EXPLICACAO_DA_PERMISSAO: Record<PermissaoDaConexao, string> = {
  leitura: 'O Claude consulta contas, agenda, orçamentos, veículos e o Quadro. Não muda nada.',
  leitura_e_escrita:
    'Além de consultar, o Claude mexe na lista de compras, nas suas tarefas e nos seus lembretes. Gasto, conta a pagar, compromisso e veículo ele só propõe: nada entra sem você confirmar no Levia.',
}
