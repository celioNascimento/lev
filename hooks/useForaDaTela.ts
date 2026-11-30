'use client'

import { useEffect, useRef, useState } from 'react'

// Diz se um elemento saiu da tela por causa da rolagem. Só estado, nada de tela.
// Em navegador sem IntersectionObserver devolve sempre "false" (o botão original continua valendo).
export function useForaDaTela<T extends Element>() {
  const ref = useRef<T | null>(null)
  const [fora, setFora] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observador = new IntersectionObserver(([entrada]) => setFora(!entrada.isIntersecting))
    observador.observe(el)
    return () => observador.disconnect()
  }, [])
  return { ref, fora }
}
