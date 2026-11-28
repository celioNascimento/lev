// Aparece enquanto os dados chegam: já mostra o topo azul para a tela não "piscar".
export function EsqueletoContas() {
  return (
    <div role="status" aria-live="polite">
      <div className="bg-linear-to-b from-lev-azul-escuro via-lev-azul via-55% to-lev-azul-claro px-5 pb-14 pt-5">
        <p className="mx-auto max-w-2xl pt-24 text-base text-white/80">Carregando…</p>
      </div>
    </div>
  )
}
