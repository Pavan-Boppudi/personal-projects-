import Link from "next/link";

export default function NavLinks() {
  return (
    <nav className="nav">
      <Link href="/" className="nav-link">
        Overview
      </Link>
      <Link href="/bot-detection" className="nav-link">
        Bot Detection
      </Link>
      <Link href="/deep-ai" className="nav-link">
        Deep AI
      </Link>
      <Link href="/photo-forensics" className="nav-link">
        Photo Forensics
      </Link>
      <Link href="/voice-forensics" className="nav-link">
        Voice Forensics
      </Link>
      <Link href="/sdk-data" className="nav-link">
        SDK Data
      </Link>
    </nav>
  );
}

