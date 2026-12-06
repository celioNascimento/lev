import { Suspense } from 'react'
import { ChipEspaco } from '@/components/ChipEspaco'

// O chip do espaço já atrás do Suspense (ele lê a sessão e o cookie no pedido), pronto para ir no encaixe `espaco` dos cabeçalhos.
// É de servidor: telas de cliente (como o Cofre) recebem este elemento pronto de quem as monta, em vez de importá-lo.
export function EspacoNaBarra() {
  return (
    <Suspense fallback={null}>
      <ChipEspaco />
    </Suspense>
  )
}
