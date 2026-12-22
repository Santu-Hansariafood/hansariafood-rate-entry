import dynamic from "next/dynamic";
import Loading from "@/components/common/Loading/Loading";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Account Sign In",
  description:
    "Sign in to your Hansaria Food account to access commodity rates, Sauda entries and trade management tools.",
  path: "/login",
  indexable: false,
});

const Login = dynamic(() => import("@/components/ui/Login/Login"), {
  loading: () => <Loading />,
});

export default function LoginPage() {
  return (
    <section role="region" aria-label="Login Section">
      <Login />
    </section>
  );
}
