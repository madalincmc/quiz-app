import type { Metadata } from "next";
import { CertNav } from "@/components/cert-nav";
import { certIds, getCert } from "@/lib/content/bank";
import { certFromParams } from "./cert";

// One static copy of every page per certification. New certifications appear after a rebuild.
export function generateStaticParams() {
  return certIds().map((cert) => ({ cert }));
}

export async function generateMetadata({ params }: LayoutProps<"/[cert]">): Promise<Metadata> {
  const cert = getCert((await params).cert);
  if (!cert) return {};
  return {
    title: { default: cert.title, template: `%s · ${cert.shortTitle} · CertPrep` },
    description: `Unofficial mock exams and chapter practice for the ${cert.title} certification.`,
  };
}

export default async function CertLayout({ children, params }: LayoutProps<"/[cert]">) {
  const cert = await certFromParams(params);
  return (
    <div>
      <CertNav certId={cert.id} title={cert.shortTitle} code={cert.code} />
      {children}
    </div>
  );
}
