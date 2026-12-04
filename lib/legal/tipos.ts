// Formato de um texto legal (política, termos): só dados, sem React, para poder testar o conteúdo.

export type SecaoLegal = {
  // Âncora estável (ex.: #cofre).
  id: string
  titulo: string
  paragrafos: string[]
  // Lista curta depois dos parágrafos.
  itens?: string[]
}

export type TextoLegal = {
  titulo: string
  secoes: SecaoLegal[]
}
