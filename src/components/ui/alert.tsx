import * as React from 'react'

export function Alert({
  variant,
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { variant?: 'default' | 'destructive' }) {
  return (
    <div
      role="alert"
      data-variant={variant ?? 'default'}
      className={className}
      {...props}
    >
      {children}
    </div>
  )
}

export function AlertDescription({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={className} {...props}>
      {children}
    </p>
  )
}
