import Link from "next/link";

export default function NavLinks() {
  return (
    <nav className="nav">
      <Link href="/" className="nav-link">
        K-Bio
      </Link>
      <Link href="/photo-forensics" className="nav-link">
        Photo Forensics
      </Link>
      <Link href="/voice-forensics" className="nav-link">
        Voice Forensics
      </Link>
    </nav>
  );
}
