import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { SOLUTIONS, getSolution, type Solution } from "@/lib/marketing/solutions";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.biglead.site").replace(/\/$/, "");
const LOGO =
  "https://res.cloudinary.com/dy2zpgv6q/image/upload/v1779118448/Gemini_Generated_Image_2kpsnp2kpsnp2kps_1_-Photoroom_ddqkxb.png";

export function solutionMetadata(slug: string): Metadata {
  const s = getSolution(slug)!;
  return {
    title: { absolute: s.title },
    description: s.description,
    alternates: { canonical: `/${s.slug}` },
    openGraph: { title: s.title, description: s.description, url: `/${s.slug}`, type: "website" },
  };
}

/** Structured data: the page, its place on the site, and its questions. */
function jsonLd(s: Solution) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${SITE}/${s.slug}#page`,
        url: `${SITE}/${s.slug}`,
        name: s.title,
        description: s.description,
        about: { "@type": "SoftwareApplication", name: "BigLead CRM", url: SITE, applicationCategory: "BusinessApplication" },
        isPartOf: { "@type": "WebSite", name: "BigLead CRM", url: SITE },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "BigLead CRM", item: SITE },
          { "@type": "ListItem", position: 2, name: s.label, item: `${SITE}/${s.slug}` },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: s.faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
}

/** A public page about one thing people search for. Content: lib/marketing/solutions.ts. */
export function SolutionPage({ slug }: { slug: string }) {
  const s = getSolution(slug)!;
  const others = SOLUTIONS.filter((o) => o.slug !== s.slug);

  return (
    <div className="min-h-screen bg-white font-sans text-zinc-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(s)).replace(/</g, "\\u003c") }}
      />

      <header className="sticky top-0 z-40 border-b border-zinc-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <Link href="/" aria-label="BigLead home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={LOGO} alt="BigLead" className="h-10 w-auto object-contain" />
          </Link>
          <nav className="flex items-center gap-2 text-sm">
            <Link href="/guides" className="hidden rounded-full px-3 py-2 text-zinc-600 hover:text-zinc-900 sm:inline">
              Guides
            </Link>
            <Link href="/login" className="rounded-full px-3 py-2 text-zinc-600 hover:text-zinc-900">
              Log in
            </Link>
            <Link href="/signup" className="rounded-full bg-zinc-900 px-4 py-2 font-semibold text-white hover:bg-zinc-800">
              Start free trial
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-3xl px-4 pb-12 pt-16 text-center sm:pt-24">
          <p className="mb-4 inline-flex rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-zinc-600">
            {s.eyebrow}
          </p>
          <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-5xl">{s.h1}</h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-zinc-600 sm:text-lg">{s.intro}</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/signup"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-zinc-900 px-8 font-semibold text-white hover:bg-zinc-800 sm:w-auto"
            >
              Start free trial <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex h-12 w-full items-center justify-center rounded-full border border-zinc-200 px-8 font-semibold hover:bg-zinc-50 sm:w-auto"
            >
              Talk to us
            </Link>
          </div>
        </section>

        <div className="mx-auto max-w-4xl space-y-14 px-4 pb-16">
          {s.sections.map((sec) => (
            <section key={sec.heading}>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{sec.heading}</h2>
              {sec.body?.map((p) => (
                <p key={p.slice(0, 40)} className="mt-4 leading-relaxed text-zinc-600">
                  {p}
                </p>
              ))}
              {sec.points && (
                <ul className={sec.points.some((p) => p.text) ? "mt-6 grid gap-4 sm:grid-cols-2" : "mt-6 space-y-2.5"}>
                  {sec.points.map((p) =>
                    p.text ? (
                      <li key={p.title} className="rounded-2xl border border-zinc-100 bg-zinc-50/60 p-5">
                        <p className="font-semibold">{p.title}</p>
                        <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{p.text}</p>
                      </li>
                    ) : (
                      <li key={p.title} className="flex gap-3 text-zinc-700">
                        <Check className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                        <span>{p.title}</span>
                      </li>
                    )
                  )}
                </ul>
              )}
            </section>
          ))}

          <section>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Common questions</h2>
            <div className="mt-6 divide-y divide-zinc-100 rounded-2xl border border-zinc-100">
              {s.faqs.map((f) => (
                <details key={f.q} className="group p-5">
                  <summary className="cursor-pointer list-none font-semibold marker:hidden">
                    <span className="flex items-center justify-between gap-4">
                      {f.q}
                      <span className="text-zinc-400 transition-transform group-open:rotate-45">+</span>
                    </span>
                  </summary>
                  <p className="mt-3 leading-relaxed text-zinc-600">{f.a}</p>
                </details>
              ))}
            </div>
          </section>

          <section className="rounded-3xl bg-zinc-900 px-6 py-10 text-center text-white sm:px-10">
            <h2 className="text-2xl font-bold sm:text-3xl">See your leads in one place this week</h2>
            <p className="mx-auto mt-3 max-w-xl text-zinc-300">
              Connect your first lead source in about ten minutes. No card needed to start the trial.
            </p>
            <Link
              href="/signup"
              className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-8 font-semibold text-zinc-900 hover:bg-zinc-100"
            >
              Start free trial <ArrowRight className="size-4" />
            </Link>
          </section>

          <nav aria-label="More about BigLead">
            <p className="text-sm font-semibold text-zinc-500">More about BigLead</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {others.map((o) => (
                <Link key={o.slug} href={`/${o.slug}`} className="rounded-full border border-zinc-200 px-4 py-2 text-sm hover:bg-zinc-50">
                  {o.label}
                </Link>
              ))}
              <Link href="/integrations" className="rounded-full border border-zinc-200 px-4 py-2 text-sm hover:bg-zinc-50">
                Integrations
              </Link>
              <Link href="/guides" className="rounded-full border border-zinc-200 px-4 py-2 text-sm hover:bg-zinc-50">
                Setup guides
              </Link>
            </div>
          </nav>
        </div>
      </main>

      <footer className="border-t border-zinc-100 py-8 text-center text-xs text-zinc-500">
        BigLead CRM · Gurgaon, Haryana, India ·{" "}
        <Link href="/privacy" className="hover:text-zinc-900">
          Privacy
        </Link>{" "}
        ·{" "}
        <Link href="/terms" className="hover:text-zinc-900">
          Terms
        </Link>
      </footer>
    </div>
  );
}
