import { NextRequest, NextResponse } from "next/server";

// Let recipients of old links browse independently, without carrying an invitation through login.
export function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/meetings?tab=recommend", request.url));
  response.headers.set("Cache-Control", "no-store");
  response.cookies.delete("inter_pending_friend_invitation");
  return response;
}
