import Link from 'next/link';

const legalLinks = [
  { href: '/impressum', label: 'Impressum' },
  { href: '/datenschutz', label: 'Datenschutzerklärung' },
  { href: '/nutzungshinweise', label: 'Nutzungshinweise' },
];

const COMMIT_URL = 'https://github.com/DHBWLoerrach/campus-rallye-admin/commit';

function AppVersion() {
  // Inlined at build time, see Dockerfile
  const commitSha = process.env.NEXT_PUBLIC_COMMIT_SHA;
  const buildDate = process.env.NEXT_PUBLIC_BUILD_DATE;

  if (!commitSha) return <span>Version dev</span>;

  return (
    <span>
      <a
        href={`${COMMIT_URL}/${commitSha}`}
        target="_blank"
        rel="noopener noreferrer"
        className="transition-colors underline-offset-4 hover:text-foreground hover:underline"
      >
        Version {commitSha.slice(0, 7)}
      </a>
      {/* YYYY-MM-DD -> DD.MM.YYYY */}
      {buildDate && ` · ${buildDate.split('-').reverse().join('.')}`}
    </span>
  );
}

export default function Footer() {
  return (
    <footer className="border-t border-border/60 bg-background/95">
      <div className="mx-auto flex w-full max-w-350 flex-col gap-3 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link
            href="/"
            className="transition-colors hover:text-foreground hover:no-underline"
          >
            Campus Rallye Admin
          </Link>
          <AppVersion />
        </div>
        <nav aria-label="Rechtliches">
          <ul className="flex flex-wrap items-center gap-y-2 divide-x divide-border/60">
            {legalLinks.map((link) => (
              <li key={link.href} className="px-4 first:pl-0 last:pr-0">
                <Link
                  href={link.href}
                  className="transition-colors underline-offset-4 hover:text-foreground hover:underline"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
