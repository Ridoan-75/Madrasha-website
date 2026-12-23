import Image from "next/image";
import { StarEmblem } from "./ornament";
import type { ImageDto } from "@/server/queries/media-dto";
import { cn } from "@/lib/utils";

/** Institution logo, or a neutral geometric emblem when no logo has been uploaded. */
export function BrandMark({ logo, name, className }: { logo: ImageDto | null; name: string; className?: string }) {
  if (logo) {
    return (
      <Image
        src={logo.url}
        alt={name}
        width={logo.width ?? 96}
        height={logo.height ?? 96}
        className={cn("size-14 object-contain", className)}
        priority
      />
    );
  }
  return (
    <span className={cn("grid size-14 place-items-center rounded-full bg-brand-800 text-gold-300 ring-4 ring-gold-200/60", className)}>
      <StarEmblem className="size-8" />
    </span>
  );
}
