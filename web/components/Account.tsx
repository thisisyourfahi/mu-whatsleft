import { getCurrentUser } from "@/lib/auth";
import { AccountLink } from "./AccountLink";

/** The sign-in link for whoever is asking. Put it in a <Suspense>. */
export async function Account() {
  const user = await getCurrentUser();
  return <AccountLink name={user?.name ?? null} />;
}
