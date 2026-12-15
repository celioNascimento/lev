import { describe, expect, it } from 'vitest'
import { agoraDoQuadro } from './relogio'

describe('agoraDoQuadro', () => {
  it('devolve o dia e a hora de São Paulo (UTC-3)', () => {
    expect(agoraDoQuadro(new Date('2026-12-14T22:51:00-03:00'))).toEqual({ hoje: '2026-12-14', agora: '22:51' })
  })

  it('o dia vira à meia-noite de São Paulo, não à de Greenwich', () => {
    expect(agoraDoQuadro(new Date('2026-12-15T02:30:00Z'))).toEqual({ hoje: '2026-12-14', agora: '23:30' })
    expect(agoraDoQuadro(new Date('2026-12-15T03:05:00Z'))).toEqual({ hoje: '2026-12-15', agora: '00:05' })
  })
})
