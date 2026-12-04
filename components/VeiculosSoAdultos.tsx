import Link from 'next/link'

// Quem não é adulto (filho, tablet) que abre /veiculos direto pelo endereço: explica em vez de mostrar uma tela vazia.
export function VeiculosSoAdultos() {
  return (
    <main className="mx-auto mt-8 flex w-full max-w-2xl flex-col gap-3 px-5 pb-10">
      <section aria-label="Veículos" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
        <h1 className="text-xl font-medium text-zinc-900">Veículos</h1>
        <p className="mt-2 text-base text-zinc-700">Esta tela é só para os adultos da família.</p>
        <Link href="/" className="mt-3 inline-flex min-h-11 items-center rounded-full bg-lev-azul px-4 text-base font-semibold text-white">Voltar ao início</Link>
      </section>
    </main>
  )
}
