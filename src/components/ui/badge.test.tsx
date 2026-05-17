import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Badge } from './badge'

describe('Badge', () => {
  it('renders its children as text content', () => {
    render(<Badge>Large Cap Fund</Badge>)
    expect(screen.getByText('Large Cap Fund')).toBeInTheDocument()
  })

  it('applies caller-provided className in addition to defaults', () => {
    render(<Badge className="extra-class">Label</Badge>)
    const el = screen.getByText('Label')
    expect(el.className).toContain('extra-class')
    expect(el.className).toContain('rounded-full')
  })

  it('forwards caller-provided data-testid', () => {
    render(<Badge data-testid="my-badge">Tag</Badge>)
    expect(screen.getByTestId('my-badge')).toBeInTheDocument()
  })
})
