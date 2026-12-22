import { SITE_URL } from "@/lib/seo";

export const revalidate = 86400;

const publicRoutes = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/buyercompany", changeFrequency: "weekly", priority: 0.8 },
  { path: "/seller", changeFrequency: "monthly", priority: 0.8 },
  { path: "/privacy-policy", changeFrequency: "yearly", priority: 0.4 },
  { path: "/cookie-policy", changeFrequency: "yearly", priority: 0.4 },
  { path: "/terms-and-conditions", changeFrequency: "yearly", priority: 0.4 },
  {
    path: "/broker-commission-policy",
    changeFrequency: "yearly",
    priority: 0.4,
  },
];

export default function sitemap() {
  return publicRoutes.map((route) => ({
    url: route.path ? `${SITE_URL}${route.path}` : SITE_URL,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
