'use client'

import { useState } from 'react'

// Se o saldo do topo da aba Mês inclui os investimentos. Abre ligado; sem histórico dos investimentos, fica desligado.
// A escolha da pessoa continua ao trocar de mês (o componente não é refeito), mas não é guardada para a próxima visita.
export function useInvestimentosNoSaldo(disponivel: boolean) {
  const [escolha, setEscolha] = useState(true)
  return { ligado: disponivel && escolha, escolher: setEscolha }
}
