import Link from 'next/link'
import type { ComponentProps } from 'react'

import { Button } from './button'

type ButtonProps = ComponentProps<typeof Button>

type ButtonLinkProps = Omit<ButtonProps, 'render' | 'nativeButton'> &
  Pick<ComponentProps<typeof Link>, 'href' | 'prefetch' | 'replace' | 'scroll'>

/**
 * Buton görünümünde bağlantı.
 *
 * Base UI'ın Button bileşeni varsayılan olarak gerçek bir <button> bekler ve
 * yerine <a> konulduğunda erişilebilirlik uyarısı verir. Doğru davranış
 * nativeButton={false} geçmek; bunu her çağrı yerinde tekrarlamak yerine
 * burada bir kez yapıyoruz.
 */
export function ButtonLink({
  href,
  prefetch,
  replace,
  scroll,
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Button
      render={<Link href={href} prefetch={prefetch} replace={replace} scroll={scroll} />}
      nativeButton={false}
      {...props}
    >
      {children}
    </Button>
  )
}
