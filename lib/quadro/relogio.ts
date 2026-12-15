// O "agora" do Quadro no fuso de São Paulo (AAAA-MM-DD e HH:MM), para a agenda tirar sozinha o que já passou.
// Regra pura: recebe a data e devolve o texto; quem escolhe quando perguntar é o hook.

export type AgoraDoQuadro = { hoje: string; agora: string }

const formato = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

export function agoraDoQuadro(data: Date = new Date()): AgoraDoQuadro {
  const p = Object.fromEntries(formato.formatToParts(data).map((x) => [x.type, x.value]))
  return { hoje: `${p.year}-${p.month}-${p.day}`, agora: `${p.hour}:${p.minute}` }
}
