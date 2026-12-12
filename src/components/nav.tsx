import Link from "next/link";
import { DEVELOPER_URL, IOS_DEVELOPER_URL } from "@/data/apps";
import "./nav.css";

interface NavProps {
  appsHref?: string;
}

export function Nav({ appsHref = "/#shelf" }: NavProps) {
  return (
    <header className="nv">
      <nav aria-label="Main navigation" className="nv-bar">
        <Link href="/" aria-label="iStack home" className="nv-logo">
          iStack
          <svg viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true">
            <path d="M2 11 C60 3 120 2 198 6 C140 5 70 7 6 13 Z" fill="currentColor" />
          </svg>
        </Link>
        <div className="nv-links">
          <Link href={appsHref} className="nv-pill nv-pill--light">
            All apps
          </Link>
          <Link href="/#jobs" className="nv-pill nv-pill--ghost nv-hide-sm">
            Categories
          </Link>
          <a href={DEVELOPER_URL} target="_blank" rel="noopener noreferrer" className="nv-pill nv-pill--ink">
            Google Play
          </a>
          <a href={IOS_DEVELOPER_URL} target="_blank" rel="noopener noreferrer" className="nv-pill nv-pill--ink nv-hide-sm">
            App Store
          </a>
        </div>
      </nav>
    </header>
  );
}
