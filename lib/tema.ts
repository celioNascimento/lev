// Tema do Levia: claro, escuro ou automático (segue o aparelho). Só regra pura, sem React.
// A escolha fica no aparelho (localStorage), sem tabela nova.

export type Tema = 'auto' | 'claro' | 'escuro'

export const CHAVE_TEMA = 'lev-tema'

export const TEMAS: { valor: Tema; rotulo: string }[] = [
  { valor: 'auto', rotulo: 'Automático' },
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'escuro', rotulo: 'Escuro' },
]

// Qualquer valor estranho (ou vazio) vira automático.
export function lerTema(valor: string | null | undefined): Tema {
  return valor === 'claro' || valor === 'escuro' ? valor : 'auto'
}

export function ehEscuro(tema: Tema, aparelhoEscuro: boolean): boolean {
  return tema === 'escuro' || (tema === 'auto' && aparelhoEscuro)
}

// Roda no <head> antes da tela aparecer, para não piscar o tema errado. Mantém a mesma regra de `ehEscuro`.
export const SCRIPT_TEMA = `(function(){try{var t=localStorage.getItem('${CHAVE_TEMA}');var e=t==='escuro'||(t!=='claro'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',e)}catch(_){}})()`
