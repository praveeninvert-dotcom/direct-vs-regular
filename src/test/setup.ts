import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Recharts' ResponsiveContainer uses ResizeObserver, which jsdom doesn't implement.
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// jsdom doesn't implement scrollIntoView; stub so keyboard-nav tests don't throw.
HTMLElement.prototype.scrollIntoView = vi.fn()
