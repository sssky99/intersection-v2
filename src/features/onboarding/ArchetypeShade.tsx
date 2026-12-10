export function ArchetypeShade({ dark }: { dark: boolean }) {
  return (
    <>
      <div className="absolute inset-0 bg-black/25" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/10 to-black/80" />

      <div aria-hidden="true" style={{ opacity: dark ? 1 : 0 }} className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-black/70 to-black/80 transition-opacity duration-700 motion-reduce:transition-none" />
    </>
  );
}
