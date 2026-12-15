import {
  createRootRoute,
  HeadContent,
  Link,
  Scripts,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { SiteShell } from "@/components/Shell";
import { brand } from "@/lib/site";
import styles from "../styles.css?url";

const boot =
  "try{if(localStorage.getItem('arven.mode')==='dark')document.documentElement.classList.add('dark')}catch{}";
export const Route = createRootRoute({
  component: SiteShell,
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      { title: brand + " — Digital Intelligence & Security" },
      {
        name: "description",
        content:
          "Digital intelligence, investigation and security assessment. An interactive portfolio project.",
      },
      { name: "referrer", content: "strict-origin-when-cross-origin" },
    ],
    links: [
      { rel: "icon", href: "/mark.svg", type: "image/svg+xml" },
      { rel: "stylesheet", href: styles },
    ],
  }),
  shellComponent: Document,
  notFoundComponent: () => (
    <div className="frame page-title">
      <h1>404</h1>
      <Link to="/">Arven Ridge Digital →</Link>
    </div>
  ),
});

function Document({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
