import * as React from 'react'

export function Badge({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      data-testid="badge"
      className={`inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground${className ? ` ${className}` : ''}`}
      {...props}
    >
      {children}
    </span>
  )
}
