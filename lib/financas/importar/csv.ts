// Leitor mínimo de CSV: aspas duplas, vírgula dentro de aspas e quebras de linha do Windows.

export function lerCsv(texto: string): string[][] {
  const limpo = texto.replace(/^﻿/, '')
  const linhas: string[][] = []
  let campo = ''
  let linha: string[] = []
  let entreAspas = false
  for (let i = 0; i < limpo.length; i++) {
    const c = limpo[i]
    if (entreAspas) {
      if (c === '"' && limpo[i + 1] === '"') {
        campo += '"'
        i++
      } else if (c === '"') entreAspas = false
      else campo += c
    } else if (c === '"') entreAspas = true
    else if (c === ',') {
      linha.push(campo)
      campo = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && limpo[i + 1] === '\n') i++
      linha.push(campo)
      campo = ''
      if (linha.some((x) => x.trim() !== '')) linhas.push(linha)
      linha = []
    } else campo += c
  }
  linha.push(campo)
  if (linha.some((x) => x.trim() !== '')) linhas.push(linha)
  return linhas
}
