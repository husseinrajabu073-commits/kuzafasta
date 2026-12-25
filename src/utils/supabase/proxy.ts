import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE_NAME, verifyAdminToken } from "@/lib/admin-token";

const USER_PROTECTED = ["/dashboard"];
const AUTH_PAGES = ["/login", "/register"];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const path = request.nextUrl.pathname;

  const rawRef = request.nextUrl.searchParams.get("ref") ?? "";
  const cleanRef = rawRef
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 32);

  const attachRefCookie = (res: NextResponse) => {
    if (cleanRef.length >= 2) {
      res.cookies.set("kuzafasta_ref", cleanRef, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  };

  const redirectTo = (to: string) => {
    const target = request.nextUrl.clone();
    target.pathname = to;
    target.search = "";
    const res = NextResponse.redirect(target);
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return attachRefCookie(res);
  };

  // Ulinzi wa Admin Panel (kupitia signed HttpOnly passcode cookie pekee)
  if (path.startsWith("/admin")) {
    const adminOk = verifyAdminToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value);
    if (path === "/admin/login") {
      return adminOk ? redirectTo("/admin") : response;
    }
    if (!adminOk) {
      return redirectTo("/admin/login");
    }
    return response;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || key.startsWith("weka_")) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Refreshes the auth session if expired.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && USER_PROTECTED.some((p) => path.startsWith(p))) {
    return redirectTo("/login");
  }
  if (user && AUTH_PAGES.some((p) => path.startsWith(p))) {
    return redirectTo("/dashboard");
  }

  return attachRefCookie(response);
}
