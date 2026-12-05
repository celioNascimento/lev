import Image from 'next/image'

type Props = {
  largura?: number
  className?: string
  // 'completo' = vela + nome (telas de entrada e início); 'nome-branco' = só "Levia" em branco, para o topo azul.
  variante?: 'completo' | 'nome' | 'nome-branco'
}

// Medidas reais das imagens em /public, para a altura sair na proporção certa.
const IMAGENS = {
  completo: { src: '/logo.png', largura: 520, altura: 411 },
  nome: { src: '/logo-nome.png', largura: 900, altura: 263 },
  'nome-branco': { src: '/logo-nome-branco.png', largura: 900, altura: 263 },
} as const

// Logo do Levia. Decorativo: o nome acessível fica no título da tela.
export function Logo({ largura = 120, className, variante = 'completo' }: Props) {
  const imagem = IMAGENS[variante]
  const altura = Math.round((largura * imagem.altura) / imagem.largura)
  return (
    <Image
      src={imagem.src}
      alt=""
      aria-hidden="true"
      width={largura}
      height={altura}
      priority
      className={className}
    />
  )
}
