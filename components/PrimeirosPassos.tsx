import Link from 'next/link'
import { ROTAS_CONFIG } from '@/lib/configuracoes'
import { ROTAS_CONTAS } from '@/lib/listas-contas'

// Para quem acabou de entrar e ainda não tem nada: o Levia está em teste (MVP) e o jeito de começar é
// importar o extrato ou lançar à mão. Só apresenta, sem estado e sem buscar nada.
const PASSOS = [
  { titulo: 'Importar um extrato', texto: 'Traga o arquivo do app do banco ou do cartão (Nubank e XP já foram testados).', href: ROTAS_CONFIG.importar },
  { titulo: 'Lançar à mão', texto: 'Para dinheiro, Pix de fora ou qualquer gasto que você queira anotar.', href: ROTAS_CONTAS.lancamento },
] as const

export function PrimeirosPassos() {
  return (
    <section aria-label="Primeiros passos" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
      <p className="inline-block rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-950">Versão de teste (MVP)</p>
      <h2 className="mt-3 text-xl font-medium text-zinc-900">Por onde começar</h2>
      <p className="mt-1 text-base text-zinc-700">
        O Levia ainda está em teste e não se conecta sozinho ao banco. Escolha um jeito de trazer os seus números. Se algo não funcionar como esperado, é exatamente o que queremos saber.
      </p>
      <ol className="mt-4 flex flex-col gap-3">
        {PASSOS.map((p, i) => (
          <li key={p.href}>
            <Link href={p.href} className="flex min-h-14 items-center gap-3 rounded-xl bg-lev-fundo px-4 py-3 ring-1 ring-zinc-200">
              <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lev-destaque text-sm font-semibold text-white">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold text-zinc-900">{p.titulo}</span>
                <span className="block text-sm text-zinc-600">{p.texto}</span>
              </span>
              <span aria-hidden>›</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}
