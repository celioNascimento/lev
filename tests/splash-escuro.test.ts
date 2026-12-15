import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// A tela de abertura do app Android tem versão escura (pasta "night" dos recursos do Android) e o fundo dela
// tem de ser o mesmo do tema escuro do site (--tema-fundo), para não haver salto de cor quando o site aparece.

const res = join(process.cwd(), 'android/app/src/main/res')
const ler = (caminho: string) => readFileSync(join(res, caminho), 'utf8')

const css = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const fundoEscuro = /:root\.dark\s*{[^}]*--tema-fundo:\s*(#[0-9a-fA-F]{6})/.exec(css)?.[1]

describe('tela de abertura no modo escuro', () => {
  it('lê o fundo do tema escuro do site', () => {
    expect(fundoEscuro).toBeDefined()
  })

  it('o fundo do drawable escuro é o do tema escuro', () => {
    const xml = ler('drawable-night/splash.xml')
    expect(xml.toLowerCase()).toContain(`android:color="${fundoEscuro!.toLowerCase()}"`)
    expect(xml).toContain('@drawable/splash_logo')
  })

  it('o tema de abertura escuro (Android 12+) usa o mesmo fundo', () => {
    const xml = ler('values-night/styles.xml')
    expect(xml).toContain('name="AppTheme.NoActionBarLaunch"')
    expect(xml.toLowerCase()).toContain(`name="windowsplashscreenbackground">${fundoEscuro!.toLowerCase()}<`)
    expect(xml).toContain('@drawable/splash')
  })

  it('no Android 12+ o ícone da abertura escura fica sobre o mesmo fundo (sem círculo branco)', () => {
    const xml = ler('values-night/styles.xml').toLowerCase()
    expect(xml).toContain('name="windowsplashscreeniconbackgroundcolor">' + fundoEscuro!.toLowerCase() + '<')
    expect(xml).toContain('name="windowsplashscreenanimatedicon">@mipmap/ic_launcher_foreground<')
  })

  it('a abertura clara segue branca', () => {
    expect(ler('drawable/splash.xml')).toContain('android:color="#FFFFFF"')
    expect(ler('values/styles.xml')).toContain('name="windowSplashScreenBackground">#FFFFFF<')
  })

  it.each(['drawable-night/splash.xml', 'values-night/styles.xml', 'drawable/splash.xml'])(
    '%s não tem "--" dentro de comentário (o XML do Android quebra o build)',
    (arquivo) => {
      const comentarios = ler(arquivo).match(/<!--[\s\S]*?-->/g) ?? []
      for (const c of comentarios) expect(c.slice(4, -3)).not.toContain('--')
    },
  )
})
