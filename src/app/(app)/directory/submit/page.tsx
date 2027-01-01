import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { AddCompanyForm, SuggestEditForm } from "@/components/directory/SubmitForms";
import { COUNTRIES } from "@/lib/directory/countries";
import { getCompany } from "@/lib/directory/data";
import { createClient } from "@/lib/supabase/server";

export default function SubmitPage({ searchParams }: PageProps<"/directory/submit">) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <Link href="/directory" className="text-sm text-muted hover:text-fg">
        ← Directory
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg border border-line bg-surface" />}>
        <Submit searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Submit({ searchParams }: { searchParams: PageProps<"/directory/submit">["searchParams"] }) {
  await connection();
  const { edit } = await searchParams;
  if (typeof edit === "string" && edit) {
    const company = await getCompany(edit).catch(() => null);
    if (company) {
      return (
        <>
          <Header title="Suggest an edit" subtitle={`Tell us what's wrong or missing on the ${company.name} profile.`} />
          <SuggestEditForm slug={company.slug} name={company.name} />
        </>
      );
    }
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const countries = Object.entries(COUNTRIES)
    .map(([code, c]) => ({ code, name: c.name }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <Header
        title="Add your company"
        subtitle="Listing is free. We review every submission by hand before it appears in the directory."
      />
      <AddCompanyForm countries={countries} email={user?.email ?? null} />
    </>
  );
}

function Header({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="text-sm text-muted">{subtitle}</p>
    </div>
  );
}
