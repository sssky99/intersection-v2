export function isDateCandidate(self: unknown, other: unknown) {
  return (
    (self === "여성" && other === "남성") ||
    (self === "남성" && other === "여성")
  );
}
