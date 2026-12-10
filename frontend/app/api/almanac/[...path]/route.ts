import type { NextRequest } from "next/server";
import { corsHeaders, handleAlmanac } from "@/lib/almanacApi";

/** 内置万年历 Web API，见 lib/almanacApi.ts */
export async function GET(request: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const res = await handleAlmanac(path, request.nextUrl.searchParams);
  for (const [k, v] of Object.entries(corsHeaders(request.headers.get("origin")))) res.headers.set(k, v);
  return res;
}

export function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: corsHeaders(request.headers.get("origin")) });
}
