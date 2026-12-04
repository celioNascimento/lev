import { estimarForca } from '@/lib/cofre/forca'

const COR = ['bg-lev-vermelho', 'bg-lev-ouro', 'bg-lev-verde', 'bg-lev-verde'] as const

// Uma barrinha de 4 trechos e o nome do nível. Só avisa (não bloqueia): a regra da mestra fica em `avaliarMestra`.
export function MedidorForca({ senha }: { senha: string }) {
  if (!senha) return null
  const f = estimarForca(senha)
  return (
    <div className="flex items-center gap-3" role="status" aria-label={`Força da senha: ${f.rotulo}`}>
      <div aria-hidden className="grid flex-1 grid-cols-4 gap-1">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-1.5 rounded-full ${i <= f.nivel ? COR[f.nivel] : 'bg-zinc-200'}`} />
        ))}
      </div>
      <span className="w-20 text-sm text-zinc-600">{f.rotulo}</span>
    </div>
  )
}
