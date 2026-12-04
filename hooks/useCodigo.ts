'use client'

import { useEffect, useState } from 'react'
import { codigoDaChavePublica } from '@/lib/cofre/codigo'

// O código de conferência (4 palavras) de uma chave pública. Calculado no aparelho; nulo enquanto calcula ou se a pessoa não tem chave.
export function useCodigo(chavePublica: string | null): string | null {
  const [calculado, setCalculado] = useState<{ chave: string; codigo: string } | null>(null)
  useEffect(() => {
    if (!chavePublica) return
    let cancelado = false
    codigoDaChavePublica(chavePublica)
      .then((codigo) => {
        if (!cancelado) setCalculado({ chave: chavePublica, codigo })
      })
      .catch(() => {})
    return () => {
      cancelado = true
    }
  }, [chavePublica])
  return calculado && calculado.chave === chavePublica ? calculado.codigo : null
}
