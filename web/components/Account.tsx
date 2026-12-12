import { getCurrentUser } from "@/lib/auth";
import { AccountLink } from "./AccountLink";

/**
 * The sign-in link for whoever is asking. Put it in a <Suspense>. On a board,
 * pass its `threadKey`: that also keeps the ticks in step with their account.
 */
export async function Account({ threadKey }: { threadKey?: string }) {
  const user = await getCurrentUser();
  return <AccountLink user={user && { id: user.id, name: user.name }} threadKey={threadKey} />;
}
