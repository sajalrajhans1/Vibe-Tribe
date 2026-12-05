import { NextResponse } from "next/server";

// Voting needs a member session; accounts land in the next build step.
export async function GET() {
  return NextResponse.json({ mine: 0 });
}
export async function POST() {
  return NextResponse.json({ error: "Join Vibe Tribe to vote" }, { status: 401 });
}
