'use client'

import { useEffect, useState } from 'react'
import { estaNoAppAndroid } from '@/lib/native/app'

// Verdadeiro só quando o site roda dentro do app Android. Começa falso (e continua falso no navegador comum ou se a ponte falhar).
export function useNoAppAndroid(detectar: () => Promise<boolean> = estaNoAppAndroid): boolean {
  const [noApp, setNoApp] = useState(false)
  useEffect(() => {
    let ativo = true
    detectar()
      .then((v) => {
        if (ativo) setNoApp(v)
      })
      .catch(() => {})
    return () => {
      ativo = false
    }
  }, [detectar])
  return noApp
}
