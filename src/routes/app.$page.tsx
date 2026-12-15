import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { Workspace } from "@/workspace/Workspace";
import { validPage } from "@/workspace/model";
import { session } from "@/lib/session";

export const Route = createFileRoute("/app/$page")({
  validateSearch: (input: Record<string, unknown>): { asset?: string } => {
    const asset = String(input.asset ?? "");
    return /^[A-Z0-9_]{1,16}$/.test(asset) ? { asset } : {};
  },
  beforeLoad: async ({ params }) => {
    if (!validPage(params.page)) throw notFound();
    const user = await session().catch(() => null);
    if (!user) throw redirect({ to: "/portal", replace: true });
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
  return validPage(page) ? (
    <Workspace key={user.id} user={user} page={page} />
  ) : null;
}
