import { Geist, Geist_Mono, Poppins } from "next/font/google";
import Script from "next/script";
import "./globals.css";

import AuthProvider from "@/components/AuthProvider/AuthProvider";
import Header from "@/components/common/Header/Header";
import Footer from "@/components/common/Footer/Footer";
import { UserProvider } from "@/context/UserContext";
import { SocketProvider } from "@/context/SocketContext";
import { Toaster } from "react-hot-toast";
import ScrollToTop from "@/components/common/ScrollToTop/ScrollToTop";
import SariaAI from "@/components/common/Footer/SariaAI/SariaAI";
import AuthWrapper from "@/components/AuthWrapper/AuthWrapper";
import BottomNav from "@/components/common/BottomNav/BottomNav";
import { OG_IMAGE, SITE_NAME, SITE_URL } from "@/lib/seo";
import QueryProvider from "@/components/QueryProvider/QueryProvider";

const geistSans = Geist({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
  preload: true,
});

const geistMono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
  preload: true,
});

const poppins = Poppins({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  preload: true,
});

const SITE_KEYWORDS = [
  "hansaria food",
  "Hansaria Food Private Limited",
  "Gopal Agarwal",
  "leading maize supplier in India",
  "maize supplier India",
  "maize rate today",
  "maize corn supplier West Bengal",
  "bulk maize suppliers",
  "maize exporters India",
  "soya DOC supplier",
  "soya DOC rate today",
  "M DOC rate",
  "DDGS supplier India",
  "rice DDGS rate",
  "poultry feed raw material supplier",
  "poultry feed ingredients India",
  "animal feed ingredients supplier",
  "cattle feed raw materials",
  "feed mill raw material supplier",
  "brokerage services India",
  "commodity broker Kolkata",
  "agribusiness commodity trading India",
  "landing cost calculator India",
  "freight rate management",
  "animal feed exports India",
].join(", ");

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      legalName: SITE_NAME,
      alternateName: "Hansaria Food",
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}${OG_IMAGE.url}`,
        width: OG_IMAGE.width,
        height: OG_IMAGE.height,
      },
      image: `${SITE_URL}${OG_IMAGE.url}`,
      description:
        "Hansaria Food Private Limited, led by Gopal Agarwal, is a leading maize supplier in India and a trusted brokerage firm for poultry and animal feed raw materials like soya DOC, M DOC and DDGS.",
      slogan: "Leading maize supplier and feed raw material brokerage in India",
      foundingDate: "2018-06-15",

      founder: [
        { "@type": "Person", name: "Gopal Agarwal" },
        { "@type": "Person", name: "Sunita Agarwalla" },
      ],

      address: {
        "@type": "PostalAddress",
        streetAddress:
          "Primarc Square, Plot No.1, Salt Lake Bypass, LA Block, Sector 3, Bidhannagar",
        addressLocality: "Kolkata",
        addressRegion: "West Bengal",
        postalCode: "700098",
        addressCountry: "IN",
      },

      telephone: "+91-98304-33535",
      email: "info@hansariafood.com",

      contactPoint: [
        {
          "@type": "ContactPoint",
          telephone: "+91-98304-33535",
          contactType: "customer service",
          email: "info@hansariafood.com",
          areaServed: "IN",
          availableLanguage: ["en", "hi"],
        },
      ],

      areaServed: { "@type": "Country", name: "India" },

      knowsAbout: [
        "Maize (corn) supply",
        "Soya DOC",
        "M DOC",
        "DDGS",
        "Poultry feed raw materials",
        "Animal feed ingredients",
        "Commodity brokerage",
        "Freight and landing cost",
      ],

      sameAs: [
        "https://www.facebook.com/hansariafood",
        "https://www.instagram.com/hansaria_food",
        "https://www.youtube.com/@hansariafood",
        "https://www.linkedin.com/company/hansaria-food",
        "https://www.x.com/hansariafood",
      ],
    },

    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      inLanguage: "en-IN",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },

    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/#webpage`,
      url: SITE_URL,
      name: "Hansaria Food Private Limited | Leading Maize Supplier in India",
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en-IN",
    },

    {
      "@type": "Person",
      "@id": `${SITE_URL}/#developer`,
      name: "Santu De",
      jobTitle: "Full Stack Developer",
      url: SITE_URL,
      worksFor: { "@id": `${SITE_URL}/#organization` },
      knowsAbout: [
        "Next.js",
        "React",
        "Node.js",
        "MongoDB",
        "Web Application Development",
      ],
    },
  ],
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0F766E" },
    { media: "(prefers-color-scheme: dark)", color: "#020617" },
  ],
};

export async function generateMetadata() {
  return {
    metadataBase: new URL(SITE_URL),

    title: {
      default:
        "Hansaria Food Private Limited | Leading Maize Supplier in India",
      template: "%s | Hansaria Food Pvt. Ltd.",
    },

    description:
      "Hansaria Food Private Limited, led by Gopal Agarwal in Kolkata, is a leading maize supplier in India and a trusted provider of brokerage services for poultry and animal feed raw materials including soya DOC, rice DDGS and bulk feed ingredients.",

    keywords: SITE_KEYWORDS,

    authors: [{ name: "Santu De" }],
    creator: "Santu De",
    publisher: SITE_NAME,
    category: "Agriculture & Commodity Trading",
    applicationName: "Hansaria Food",

    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "Hansaria Food",
    },

    formatDetection: {
      telephone: true,
    },

    manifest: "/manifest.json",

    robots: {
      index: false,
      follow: false,
      googleBot: {
        index: false,
        follow: false,
      },
    },

    verification: {
      google: "qNgZXgdAbtQGvjpywCOVEEPeJ39bHnbAS8fkwPfBuao",
    },

    openGraph: {
      title:
        "Hansaria Food Pvt. Ltd. | Leading Maize Supplier in India & Brokerage Services",
      description:
        "Hansaria Food Pvt. Ltd., led by Gopal Agarwal, is India's leading maize supplier and brokerage firm for soya DOC, DDGS and poultry feed ingredients.",
      url: SITE_URL,
      siteName: SITE_NAME,
      locale: "en_IN",
      images: [OG_IMAGE],
      type: "website",
    },

    twitter: {
      card: "summary_large_image",
      title:
        "Hansaria Food Pvt. Ltd. | Leading Maize Supplier & Brokerage Services",
      description:
        "Leading supplier of maize, soya DOC, DDGS and animal feed ingredients across India, led by Gopal Agarwal Kolkata.",
      images: [OG_IMAGE.url],
    },

    icons: {
      icon: [
        { url: "/favicon.ico" },
        { url: "/icons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      ],
      apple: [{ url: "/icons/apple-touch-icon.png" }],
    },
  };
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
          new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
          j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
          'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
          })(window,document,'script','dataLayer','GTM-5VPLHWSD');`}
        </Script>
        <meta name="geo.region" content="IN-WB" />
        <meta name="geo.placename" content="Kolkata" />
        <meta name="distribution" content="global" />
        <script
          type="application/ld+json"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData),
          }}
        />
      </head>

      <body
        className={`${geistSans.variable} ${geistMono.variable} ${poppins.variable} antialiased flex flex-col min-h-dvh overflow-x-clip`}
      >
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-5VPLHWSD"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          ></iframe>
        </noscript>
        <AuthProvider>
          <AuthWrapper>
            <UserProvider>
              <SocketProvider>
                <Header className="fixed top-0 w-full z-50 bg-white shadow-md" />

                <main className="min-w-0 w-full flex-1 shell-top">
                  <QueryProvider>{children}</QueryProvider>
                  <Toaster
                    position="top-right"
                    toastOptions={{
                      duration: 3000,
                      style: {
                        background: "var(--toast-bg)",
                        color: "var(--toast-fg)",
                        border: "1px solid var(--toast-border)",
                        fontSize: "0.875rem",
                        maxWidth: "22rem",
                      },
                    }}
                  />
                </main>

                <Footer className="mt-auto" />
                <BottomNav />
                {/* <TaskChat /> */}
                <SariaAI />
                {/* <ScrollToTop /> */}
              </SocketProvider>
            </UserProvider>
          </AuthWrapper>
        </AuthProvider>
      </body>
    </html>
  );
}
