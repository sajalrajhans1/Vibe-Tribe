import Link from "next/link";

// v14: an old or mistyped share link lands here instead of a bare 404
export default function NotFound() {
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, background: "linear-gradient(180deg, #eef3ee, #dfe9df)" }}>
      <div style={{ maxWidth: 420, textAlign: "center", font: "400 16px/1.6 var(--font-sans)", color: "#2b3a42" }}>
        <p style={{ font: "650 12px/1 var(--font-sans)", letterSpacing: "0.14em", textTransform: "uppercase", color: "#5b7a6a" }}>Vibe Tribe</p>
        <h1 style={{ font: "800 30px/1.15 var(--font-sans)", color: "#13212a", margin: "12px 0" }}>This room isn’t in the city</h1>
        <p>The link may be old, or the room hasn’t been approved yet. Every approved room is on the map.</p>
        <Link href="/" style={{ display: "inline-block", marginTop: 18, padding: "12px 22px", borderRadius: 99, background: "#13212a", color: "#fff", font: "650 15px/1 var(--font-sans)", textDecoration: "none" }}>
          Explore the city
        </Link>
      </div>
    </main>
  );
}
