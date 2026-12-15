import { SECOES_DO_QUE_O_MUSE_VE } from '@/lib/muse/textos'

// O que sai do Levia para o Muse, o que ele pode propor e o que nunca sai (textos em lib/muse/textos.ts).
export function OQueOMuseVe() {
  return (
    <div className="flex flex-col gap-4">
      {SECOES_DO_QUE_O_MUSE_VE.map((s) => (
        <section key={s.titulo} aria-label={s.titulo} className="flex flex-col gap-2 rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
          <h2 className="text-base font-semibold text-zinc-900">{s.titulo}</h2>
          <ul className="list-disc pl-5 text-base text-zinc-800">
            {s.itens.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
