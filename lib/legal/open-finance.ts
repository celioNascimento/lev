// Textos e regras puras do consentimento do Open Finance (LGPD, PR 2b).
// O consentimento é de uma conexão bancária (um banco conectado pelo Meu Pluggy). Retirar pausa a leitura; o que já foi lido continua.

export const ERRO_OPEN_FINANCE_SEM_MARCAR = 'Marque que você autoriza o Levia a ler os dados deste banco para continuar.'

export const TEXTO_OPEN_FINANCE = {
  // Frase da caixa de marcar.
  caixa: 'Autorizo o Levia a ler, pelo Pluggy, os dados deste banco (saldos, extrato, cartões e investimentos) para mostrar à minha família.',
  // Explicação curta, logo abaixo da caixa.
  explicacao:
    'O Levia só lê (nunca movimenta dinheiro). O Pluggy faz a conexão com o banco e entrega os dados ao Levia, que os guarda no Brasil e os mostra só a quem for da casa. Você pode retirar a autorização quando quiser: o Levia para de ler esse banco e os dados já lidos continuam até você pedir a exclusão da conta.',
  retirarPergunta: 'Retirar a autorização? O Levia para de ler este banco. Os dados já lidos continuam.',
} as const

export type EstadoDoConsentimento = 'registrado' | 'ausente' | 'retirado'

export const ROTULO_DO_CONSENTIMENTO: Record<EstadoDoConsentimento, string> = {
  registrado: 'Autorização registrada.',
  ausente: 'Sem autorização registrada. A leitura continua como antes; registre a sua autorização.',
  retirado: 'Leitura pausada: a autorização foi retirada.',
}

// Tira da lista de Item IDs os que estão com a leitura pausada (inclusive os que vêm das variáveis da Vercel).
export function semPausadas(itemIds: string[], pausadas: string[]): string[] {
  const p = new Set(pausadas)
  return itemIds.filter((i) => !p.has(i))
}
