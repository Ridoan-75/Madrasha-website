"use client";

import { Tooltip as T } from "radix-ui";

/** Accessible tooltip: shown on hover and keyboard focus; content is also announced. */
export function Tooltip({ content, children, side = "top" }: { content: React.ReactNode; children: React.ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <T.Provider delayDuration={250}>
      <T.Root>
        <T.Trigger asChild>{children}</T.Trigger>
        <T.Portal>
          <T.Content
            side={side}
            sideOffset={6}
            collisionPadding={8}
            className="z-50 max-w-64 rounded-sm bg-brand-950 px-2.5 py-1.5 text-xs leading-snug text-white shadow-raised data-[state=delayed-open]:animate-fade-in"
          >
            {content}
            <T.Arrow className="fill-brand-950" />
          </T.Content>
        </T.Portal>
      </T.Root>
    </T.Provider>
  );
}
