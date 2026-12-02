import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

type CookieToSet = { name: string; value: string; options?: Record<string, unknown> };

/** Renova a sessão e protege todas as rotas privadas. */
export async function updateSession(request: NextRequest) {
  const url0 = process.env.NEXT_PUBLIC_SUPABASE_URL, key0 = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url0 || !key0) {
    const missing = [!url0 && "NEXT_PUBLIC_SUPABASE_URL", !key0 && "NEXT_PUBLIC_SUPABASE_ANON_KEY"].filter(Boolean).join(", ");
    return new NextResponse(`Anchor CRM: variáveis de ambiente ausentes (${missing}). Cadastre-as na Vercel (Settings → Environment Variables) e faça um novo deploy.`, { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list: CookieToSet[]) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  let user = null;
  try { user = (await supabase.auth.getUser()).data.user; } catch { user = null; }
  const isLogin = request.nextUrl.pathname.startsWith("/login");
  if (!user && !isLogin) {
    if (request.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "não autenticado" }, { status: 401 });
    const url = request.nextUrl.clone(); url.pathname = "/login"; url.search = "";
    return NextResponse.redirect(url);
  }
  if (user && isLogin) {
    const url = request.nextUrl.clone(); url.pathname = "/"; url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}
