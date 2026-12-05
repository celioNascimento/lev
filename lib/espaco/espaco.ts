// Espaços do Levia: a FAMÍLIA (compartilhada) e o MEU (só da pessoa). "Tudo" é só uma forma de olhar os dois juntos.
// Regras puras, sem rede e sem Next, para testar fácil.

export const ESPACOS = ['tudo', 'meu', 'familia'] as const
export type Espaco = (typeof ESPACOS)[number]

// Quem nunca escolheu fica na família (é onde estão os dados de hoje).
export const ESPACO_PADRAO: Espaco = 'familia'

// Guarda só a preferência de tela (não é segredo). O servidor confere tudo de novo pelo login da pessoa.
export const COOKIE_ESPACO = 'lev_espaco'

export const ROTULO_ESPACO: Record<Espaco, string> = { tudo: 'Tudo', meu: 'Meu', familia: 'Família' }

export type TipoCasa = 'familia' | 'pessoal'
export type CasaVisivel = { id: string; tipo: TipoCasa }

// Qualquer valor estranho (cookie apagado, editado à mão) vira o padrão.
export function espacoValido(valor: unknown): Espaco {
  return (ESPACOS as readonly unknown[]).includes(valor) ? (valor as Espaco) : ESPACO_PADRAO
}

// Só há o que escolher quando a pessoa tem a família E o espaço dela. Antes disso o seletor nem aparece.
export function temVariosEspacos(casas: CasaVisivel[]): boolean {
  return casas.some((c) => c.tipo === 'familia') && casas.some((c) => c.tipo === 'pessoal')
}

// A casa onde gravar. Devolve null quando não dá para decidir (em "Tudo", ou casa que não existe): quem chama NÃO grava.
// Com uma casa só (como hoje), é ela, sem depender do cookie.
export function casaDoEspaco(casas: CasaVisivel[], espaco: Espaco): string | null {
  if (casas.length === 1) return casas[0].id
  if (espaco === 'tudo') return null
  const tipo: TipoCasa = espaco === 'meu' ? 'pessoal' : 'familia'
  const dele = casas.filter((c) => c.tipo === tipo)
  return dele.length === 1 ? dele[0].id : null
}

// A casa da família, para quem não tem pessoa na frente (a leitura dos bancos em segundo plano).
export function casaDaFamilia(casas: CasaVisivel[]): string | null {
  const familias = casas.filter((c) => c.tipo === 'familia')
  return familias.length === 1 ? familias[0].id : null
}

// Quais casas as LEITURAS devem mostrar. null = sem filtro (tudo o que a pessoa enxerga): com uma casa só, ou em "Tudo".
export function casaIdsDoEspaco(casas: CasaVisivel[], espaco: Espaco): string[] | null {
  if (casas.length <= 1 || espaco === 'tudo') return null
  const tipo: TipoCasa = espaco === 'meu' ? 'pessoal' : 'familia'
  return casas.filter((c) => c.tipo === tipo).map((c) => c.id)
}
