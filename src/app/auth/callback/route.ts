import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/";
  const authError = url.searchParams.get("error_code") ?? url.searchParams.get("error");
  const supabase = await createSupabaseServerClient();

  if (authError) {
    return NextResponse.redirect(new URL("/login?error=callback", url.origin));
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(safeNext(next), url.origin));
    }
  }

  return NextResponse.redirect(new URL("/login?error=callback", url.origin));
}

function safeNext(value: string) {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/";
}
