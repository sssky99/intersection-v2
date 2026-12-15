// Old clients must not create invitations or send SMS after retirement.
function retiredInvitation() {
  return Response.json(
    { error: "친구 초대가 종료됐어요. 신청 탭에서 날짜를 선택해 주세요." },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  );
}

export const GET = retiredInvitation;
export const POST = retiredInvitation;
