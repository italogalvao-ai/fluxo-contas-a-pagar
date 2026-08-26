import { getUser } from "@netlify/identity";
import type { Context } from "@netlify/functions";

export type AppUser = {
  id: string;
  email: string;
  name: string;
  roles: string[];
};

export async function requireUser(context: Context): Promise<AppUser | null> {
  if (context.deploy?.context === "dev") {
    return { id: "local-demo", email: "demo@fluxo.local", name: "Usuário local", roles: ["admin"] };
  }

  const user = await getUser();
  if (!user) return null;
  const raw = user as unknown as Record<string, any>;
  const appMetadata = raw.appMetadata || raw.app_metadata || {};
  const userMetadata = raw.userMetadata || raw.user_metadata || {};
  return {
    id: String(raw.id),
    email: String(raw.email || ""),
    name: String(raw.name || userMetadata.full_name || raw.email || "Usuário"),
    roles: Array.isArray(appMetadata.roles) ? appMetadata.roles.map(String) : [],
  };
}

export function unauthorized() {
  return Response.json({ error: "Autenticação necessária." }, { status: 401 });
}
