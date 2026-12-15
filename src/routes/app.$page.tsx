import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { Workspace } from "@/workspace/Workspace";
import { validPage } from "@/workspace/model";
import { useLanguage } from "@/lib/content";
import { session } from "@/lib/session";

export const Route = createFileRoute("/app/$page")({
  validateSearch: (
    input: Record<string, unknown>,
  ): { asset?: string; repeat?: string } => {
    if (
      typeof input.repeat === "string" &&
      /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(input.repeat)
    )
      return { repeat: input.repeat };
    const asset = String(input.asset ?? "");
    return /^[A-Z0-9_]{1,16}$/.test(asset) ? { asset } : {};
  },
  beforeLoad: async ({ params }) => {
    if (!validPage(params.page)) throw notFound();
    const user = await session().catch(() => undefined);
    if (user === null) throw redirect({ to: "/portal", replace: true });
    return { user };
  },
  headers: () => ({
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex",
  }),
  component: Page,
});
function Page() {
  const { page } = Route.useParams();
  const { user } = Route.useRouteContext();
  const { t } = useLanguage();
  if (!user)
    return (
      <main className="wd-empty">
        <p role="alert">{t("authError")}</p>
        <button className="wd-primary" onClick={() => location.reload()}>
          {t("refresh")}
        </button>
      </main>
    );
  return validPage(page) ? (
    <Workspace key={user.id} user={user} page={page} />
  ) : null;
}
