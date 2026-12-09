import "server-only";
import { notFound } from "next/navigation";
import { getCert } from "@/lib/content/bank";

/** Resolves the [cert] route segment, or shows the 404 page for an unknown id. */
export async function certFromParams(params: Promise<{ cert: string }>) {
  const { cert: id } = await params;
  const cert = getCert(id);
  if (!cert) notFound();
  return cert;
}
