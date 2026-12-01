'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { CHAVE_TEMA, ehEscuro, lerTema, type Tema } from '@/lib/tema'

const AVISO = 'lev-tema-mudou'

function aplicar(tema: Tema) {
  const escuro = ehEscuro(tema, window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', escuro)
}

function assinar(avisar: () => void) {
  const consulta = window.matchMedia('(prefers-color-scheme: dark)')
  const aoMudarAparelho = () => {
    aplicar(lerTema(localStorage.getItem(CHAVE_TEMA)))
    avisar()
  }
  window.addEventListener(AVISO, avisar)
  window.addEventListener('storage', aoMudarAparelho)
  consulta.addEventListener('change', aoMudarAparelho)
  return () => {
    window.removeEventListener(AVISO, avisar)
    window.removeEventListener('storage', aoMudarAparelho)
    consulta.removeEventListener('change', aoMudarAparelho)
  }
}

function ler(): Tema {
  try {
    return lerTema(localStorage.getItem(CHAVE_TEMA))
  } catch {
    return 'auto'
  }
}

// Estado do tema (automático, claro ou escuro). Guarda no aparelho e troca a classe "dark" do <html> na hora.
export function useTema() {
  const tema = useSyncExternalStore(assinar, ler, () => 'auto' as Tema)
  const escolher = useCallback((novo: Tema) => {
    try {
      localStorage.setItem(CHAVE_TEMA, novo)
    } catch {
      // Sem armazenamento (aba privada): o tema vale só até recarregar.
    }
    aplicar(novo)
    window.dispatchEvent(new Event(AVISO))
  }, [])
  return { tema, escolher }
}
