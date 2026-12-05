import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AbasVeiculo } from './AbasVeiculo'

const paineis = { resumo: <p>conteúdo resumo</p>, manutencao: <p>conteúdo manutenção</p>, custos: <p>conteúdo custos</p>, uso: <p>conteúdo uso</p> }
const montar = (extra: Partial<Parameters<typeof AbasVeiculo>[0]> = {}) => render(<AbasVeiculo veiculoId="v1" eletrico={false} inicial="resumo" paineis={paineis} {...extra} />)

describe('AbasVeiculo', () => {
  it('mostra só o painel da aba ativa e troca sem sair da tela', () => {
    const troca = vi.spyOn(window.history, 'replaceState')
    montar()
    expect(screen.getByRole('tab', { name: 'Resumo' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('conteúdo resumo').closest('[role="tabpanel"]')?.hasAttribute('hidden')).toBe(false)
    expect(screen.getByText('conteúdo custos').closest('[role="tabpanel"]')?.hasAttribute('hidden')).toBe(true)
    fireEvent.click(screen.getByRole('tab', { name: 'Custos' }))
    expect(screen.getByText('conteúdo custos').closest('[role="tabpanel"]')?.hasAttribute('hidden')).toBe(false)
    expect(screen.getByText('conteúdo resumo').closest('[role="tabpanel"]')?.hasAttribute('hidden')).toBe(true)
    expect(troca).toHaveBeenCalledWith(null, '', '/veiculos/v1?aba=custos')
  })

  it('abre na aba pedida', () => {
    montar({ inicial: 'uso' })
    expect(screen.getByRole('tab', { name: 'Uso' }).getAttribute('aria-selected')).toBe('true')
  })

  it('o ponto de atenção aparece só nas abas marcadas', () => {
    montar({ marcas: ['manutencao'] })
    expect(screen.getAllByRole('img', { name: 'Pede atenção' })).toHaveLength(1)
    expect(screen.getByRole('tab', { name: /Manutenção/ }).querySelector('[role="img"]')).toBeTruthy()
  })

  it('Resumo não tem +; Custos e Manutenção têm o + direto; Uso abre uma escolha', () => {
    montar()
    expect(screen.queryByRole('link', { name: 'Lançar gasto' })).toBeNull()
    fireEvent.click(screen.getByRole('tab', { name: 'Custos' }))
    expect(screen.getByRole('link', { name: 'Lançar gasto' }).getAttribute('href')).toBe('/veiculos/v1?gasto=1')
    fireEvent.click(screen.getByRole('tab', { name: 'Manutenção' }))
    expect(screen.getByRole('link', { name: 'Registrar serviço' }).getAttribute('href')).toBe('/veiculos/v1?servico=1')
    fireEvent.click(screen.getByRole('tab', { name: 'Uso' }))
    expect(screen.queryByRole('link', { name: 'Atualizar km' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Opções para registrar' }))
    expect(screen.getByRole('link', { name: 'Registrar abastecimento' }).getAttribute('href')).toBe('/veiculos/v1?abastecer=1')
    expect(screen.getByRole('link', { name: 'Atualizar km' }).getAttribute('href')).toBe('/veiculos/v1?km=1')
  })

  it('elétrico usa "Registrar carga"', () => {
    montar({ inicial: 'uso', eletrico: true })
    fireEvent.click(screen.getByRole('button', { name: 'Opções para registrar' }))
    expect(screen.getByRole('link', { name: 'Registrar carga' })).toBeTruthy()
  })
})
