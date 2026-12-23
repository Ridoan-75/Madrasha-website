import { notFound } from "next/navigation";

/** Any unmatched path under /bn or /en renders the localised 404 page. */
export default function CatchAll() {
  notFound();
}
