import { NextResponse } from "next/server";
export const noStore = { "Cache-Control": "no-store" };
export const bad = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: noStore });
export const ok = (data: unknown) => NextResponse.json(data, { headers: noStore });
