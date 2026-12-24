"use client";

import Link, { type LinkProps } from "next/link";
import { useState } from "react";

type IntentPrefetchLinkProps = LinkProps & {
  children: React.ReactNode;
  className?: string;
  "aria-current"?: React.AriaAttributes["aria-current"];
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
};

export function IntentPrefetchLink({ children, ...props }: IntentPrefetchLinkProps) {
  const [prefetch, setPrefetch] = useState(false);

  return (
    <Link
      {...props}
      prefetch={prefetch}
      onPointerEnter={() => setPrefetch(true)}
      onFocus={() => setPrefetch(true)}
    >
      {children}
    </Link>
  );
}
