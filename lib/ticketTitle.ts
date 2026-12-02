export function meetingInvitationDisplayTitle(value: string) {
  const title = value.replace(/\s+/g, " ").trim();
  if (title === "디너 & 교집합 시크릿 아지트") {
    return "디너 &\n교집합 시크릿 아지트";
  }
  return title.replace(/\s+&\s+/g, "\n& ");
}
