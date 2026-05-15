import * as React from 'react'

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-testid="skeleton"
      className={`animate-pulse rounded-md bg-muted ${className ?? ''}`}
      {...props}
    />
  )
}
