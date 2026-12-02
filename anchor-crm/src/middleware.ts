import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
export async function middleware(req: NextRequest) { return updateSession(req); }
export const config = {
  // Públicos: /api/intake (token/CORS), /p/[token] e /api/public (link da proposta), PWA. Assets estáticos ficam fora.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|fonts/|api/intake|api/public/|p/|sw\\.js|manifest\\.webmanifest|offline|.*\\.(?:svg|png|jpg|ico|woff2|ttf|webmanifest)$).*)"],
};
