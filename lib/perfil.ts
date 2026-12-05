// Nome da pessoa no Levia (o que os outros da casa veem). Só regras, sem React nem banco.

export const NOME_MAX = 30

export type ResultadoNome = { ok: true; nome: string } | { ok: false; erro: string }

// Tira espaços de sobra (início, fim e repetidos) e confere o tamanho. Recusa caracteres de controle (quebra de linha, etc.).
export function validarNomePessoa(texto: unknown): ResultadoNome {
  if (typeof texto !== 'string') return { ok: false, erro: 'Escreva como você quer ser chamado(a).' }
  if (/[\u0000-\u001f\u007f]/.test(texto)) return { ok: false, erro: 'Use só letras, números e espaços.' }
  const nome = texto.replace(/\s+/g, ' ').trim()
  if (nome.length === 0) return { ok: false, erro: 'Escreva como você quer ser chamado(a).' }
  if ([...nome].length > NOME_MAX) return { ok: false, erro: `Use até ${NOME_MAX} letras.` }
  return { ok: true, nome }
}
