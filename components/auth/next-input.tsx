"use client";

import { useSearchParams } from "next/navigation";

/** Repassa ?next= da URL de login/cadastro para a Server Action (ex.: app mobile). */
export function NextInput() {
  const next = useSearchParams().get("next");
  return next ? <input type="hidden" name="next" value={next} /> : null;
}

/** Link entre login e cadastro que mantém o ?next= (fluxo do app mobile). */
export function NextLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  const next = useSearchParams().get("next");
  const to = next ? `${href}?next=${encodeURIComponent(next)}` : href;
  return (
    <a href={to} className={className}>
      {children}
    </a>
  );
}
