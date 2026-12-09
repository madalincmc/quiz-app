"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { certHref } from "@/lib/routes";
import { cn } from "./ui";

export function CertNav({ certId, title, code }: { certId: string; title: string; code?: string }) {
  const pathname = usePathname();
  const tabs = [
    { href: certHref(certId), label: "Overview", exact: true },
    { href: certHref(certId, "/exam"), label: "Mock exam" },
    { href: certHref(certId, "/practice"), label: "Practice" },
    { href: certHref(certId, "/progress"), label: "Progress" },
  ];

  return (
    <div className="-mt-4 mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
      <Link href={certHref(certId)} className="flex items-center gap-2 font-medium">
        {title}
        {code && (
          <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
            {code}
          </span>
        )}
      </Link>
      <nav className="flex gap-1 text-sm" aria-label={`${title} sections`}>
        {tabs.map((t) => {
          const active = t.exact ? pathname === t.href : pathname.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1.5",
                active
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
