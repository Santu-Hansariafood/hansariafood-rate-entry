import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BarChart3, Boxes, Handshake } from "lucide-react";
import { buildPageMetadata, SITE_NAME, SITE_URL } from "@/lib/seo";

const description =
  "Hansaria Food Private Limited connects businesses with maize, soya DOC, M DOC, DDGS and other poultry and animal feed raw materials.";

export const metadata = buildPageMetadata({
  title: "Commodity Sourcing and Brokerage in India",
  description,
  path: "/",
  indexable: true,
  keywords: [
    "maize supplier India",
    "soya DOC supplier India",
    "M DOC supplier",
    "DDGS supplier India",
    "animal feed raw materials",
    "commodity brokerage India",
  ],
});

const webpageStructuredData = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  "@id": `${SITE_URL}/#webpage`,
  url: SITE_URL,
  name: "Commodity Sourcing and Brokerage in India",
  description,
  isPartOf: { "@id": `${SITE_URL}/#website` },
  about: { "@id": `${SITE_URL}/#organization` },
  inLanguage: "en-IN",
};

const commodities = [
  {
    name: "Maize",
    description:
      "Commodity sourcing and supply for businesses across the animal feed value chain.",
    icon: Boxes,
  },
  {
    name: "Soya DOC, M DOC and DDGS",
    description:
      "Poultry and animal feed raw materials supported by Hansaria Food's trading and brokerage operations.",
    icon: BarChart3,
  },
  {
    name: "Trade support",
    description:
      "Rate, Sauda, freight and landing-cost tools for authorized Hansaria Food users.",
    icon: Handshake,
  },
];

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(webpageStructuredData),
        }}
      />
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <section className="grid items-center gap-10 rounded-3xl border border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-lime-50 p-6 shadow-sm dark:border-emerald-900/60 dark:from-gray-900 dark:via-gray-900 dark:to-emerald-950/30 sm:p-10 lg:grid-cols-[1.4fr_0.6fr]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-300">
              Hansaria Food Private Limited · Kolkata, India
            </p>
            <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-tight text-gray-950 dark:text-white sm:text-5xl">
              Commodity sourcing for poultry and animal feed businesses
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-gray-700 dark:text-gray-300 sm:text-lg">
              Hansaria Food works with maize, soya DOC, M DOC, DDGS and other
              poultry and animal feed raw materials. We connect buyers and
              sellers through commodity supply and brokerage services.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/seller"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                Explore sellers <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link
                href="/buyercompany"
                className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-800 transition hover:border-emerald-600 hover:text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
              >
                Buyer companies
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:text-emerald-200 dark:hover:bg-emerald-950"
              >
                Sign in
              </Link>
            </div>
          </div>
          <div className="flex justify-center">
            <Image
              src="/logo/logo1.png"
              alt={`${SITE_NAME} logo`}
              width={220}
              height={220}
              priority
              className="h-36 w-36 object-contain sm:h-48 sm:w-48"
            />
          </div>
        </section>

        <section
          aria-labelledby="commodities-heading"
          className="py-12 sm:py-16"
        >
          <div className="max-w-2xl">
            <h2
              id="commodities-heading"
              className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-3xl"
            >
              Commodity supply and trading support
            </h2>
            <p className="mt-3 leading-7 text-gray-600 dark:text-gray-300">
              Learn about the commodities and business tools available through
              Hansaria Food.
            </p>
          </div>
          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {commodities.map(({ name, description: itemDescription, icon: Icon }) => (
              <article
                key={name}
                className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-900"
              >
                <Icon
                  className="h-6 w-6 text-emerald-700 dark:text-emerald-300"
                  aria-hidden="true"
                />
                <h3 className="mt-4 font-semibold text-gray-900 dark:text-white">
                  {name}
                </h3>
                <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-300">
                  {itemDescription}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-gray-50 p-6 dark:bg-gray-800 sm:p-8">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Contact Hansaria Food
          </h2>
          <p className="mt-2 max-w-2xl leading-7 text-gray-600 dark:text-gray-300">
            Contact our Kolkata office for enquiries about commodity sourcing
            and brokerage.
          </p>
          <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-sm">
            <a
              href="tel:+919830433535"
              className="font-medium text-emerald-800 hover:underline dark:text-emerald-300"
            >
              +91 98304 33535
            </a>
            <a
              href="mailto:info@hansariafood.com"
              className="font-medium text-emerald-800 hover:underline dark:text-emerald-300"
            >
              info@hansariafood.com
            </a>
          </div>
        </section>
      </div>
    </>
  );
}
