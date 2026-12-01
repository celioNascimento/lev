import { cookies } from 'next/headers'
import { COOKIE_ESPACO, espacoValido, type Espaco } from './espaco'

// O espaço que a pessoa escolheu neste aparelho. Sem cookie (ou com valor estranho), é a família.
export async function lerEspacoDoPedido(): Promise<Espaco> {
  const jar = await cookies()
  return espacoValido(jar.get(COOKIE_ESPACO)?.value)
}
