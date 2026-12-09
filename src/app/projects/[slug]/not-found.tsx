import Link from "next/link";
import { PageHeader } from "@/components/content/page-header";
import { SealedField } from "@/components/content/sealed-field";
import { buttonVariants } from "@/components/ui/button-variants";

export default function ProjectNotFound() {
  return (
    <main className="space-y-6">
      <p className="text-sm font-bold text-ansi-red">error 404</p>
      <PageHeader title="Project not found">This project doesn&apos;t exist or isn&apos;t published.</PageHeader>
      <div className="flex flex-wrap gap-2">
        <Link href="/projects" className={buttonVariants({ variant: "primary", size: "sm" })}>
          projects
        </Link>
        <Link href="/" className={buttonVariants({ variant: "secondary", size: "sm" })}>
          home
        </Link>
      </div>
      <p className="text-xs text-fg-subtle">
        or press <span className="text-accent">:</span> to search
      </p>
      <SealedField sealed={1} rows={8} />
    </main>
  );
}
