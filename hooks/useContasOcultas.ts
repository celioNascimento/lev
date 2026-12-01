'use client'

import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { alternarOculta, CHAVE_CONTAS_OCULTAS, serializarOcultas } from '@/lib/contas-visiveis'

const AVISO = 'lev-contas-ocultas-mudou'

function assinar(avisar: () => void) {
  window.addEventListener(AVISO, avisar)
  window.addEventListener('storage', avisar)
  return () => {
    window.removeEventListener(AVISO, avisar)
    window.removeEventListener('storage', avisar)
  }
}

// O texto guardado (ou nada). Ler o texto, e não a lista, mantém o valor estável entre leituras.
function ler(): string {
  try {
    return localStorage.getItem(CHAVE_CONTAS_OCULTAS) ?? ''
  } catch {
    return ''
  }
}

// Contas escondidas do card "Contas", guardadas neste aparelho. `pronto` é falso no servidor e na primeira
// pintura: quem usa deve esperar (sem piscar a lista inteira antes de esconder).
export function useContasOcultas() {
  const bruto = useSyncExternalStore(assinar, ler, () => null)
  const pronto = bruto !== null
  const lista = useMemo(() => {
    try {
      const dado: unknown = bruto ? JSON.parse(bruto) : []
      return Array.isArray(dado) ? dado.filter((x): x is string => typeof x === 'string') : []
    } catch {
      return []
    }
  }, [bruto])

  const gravar = useCallback((ids: string[]) => {
    try {
      localStorage.setItem(CHAVE_CONTAS_OCULTAS, serializarOcultas(ids))
    } catch {
      // Sem armazenamento (aba privada): a escolha vale só até recarregar.
    }
    window.dispatchEvent(new Event(AVISO))
  }, [])

  const alternar = useCallback((id: string) => gravar(alternarOculta(lista, id)), [gravar, lista])
  const mostrarTodas = useCallback(() => gravar([]), [gravar])
  return { pronto, ocultas: lista, alternar, mostrarTodas }
}
