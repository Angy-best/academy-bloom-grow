import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { AcademyHeader, AcademyUserContext } from '@/components/academy/header';

import logo from '@/assets/signal-logo.png.asset.json';
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Signal Connect Africa Academy" },
      { name: "description", content: "Professional learning and certifications for Africa’s next generation of leaders." },
      { name: "author", content: "Signal Connect Africa Academy" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "icon", type: "image/x-icon", href: "/favicon.ico", sizes: "48x48" },
      { rel: "apple-touch-icon", type: "image/png", href: "/apple-touch-icon.png" },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Serif+Display:ital@0;1&display=swap' },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({data}) => {
      setUser(data.session?.user ?? null);
      if (data.session) supabase.auth.getUser().then(({data:userData}) => setUser(userData.user));
    });
    const {data:{subscription}} = supabase.auth.onAuthStateChange((event,session) => {
      if(event === 'INITIAL_SESSION') { setUser(session?.user ?? null); return; }
      if(event !== 'SIGNED_IN' && event !== 'SIGNED_OUT' && event !== 'USER_UPDATED') return;
      setUser(session?.user ?? null);
      router.invalidate();
      if(event !== 'SIGNED_OUT') queryClient.invalidateQueries();
    });
    return () => subscription.unsubscribe();
  },[router,queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <AcademyUserContext.Provider value={user}>
      <AcademyHeader />
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <footer className="academy-footer"><div className="site-width flex flex-wrap items-center justify-between gap-4"><span className="flex items-center gap-3"><img src={logo.url} alt="Signal Connect Africa logo" className="size-12 object-contain"/>© {new Date().getFullYear()} Signal Connect Africa Academy</span><Link to="/admin" className="footer-quiet">Learning. Opportunity. Impact.</Link></div><div className="site-width mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-border/40 pt-4 text-xs"><a href="https://www.signalconnectafrica.website/" target="_blank" rel="noopener noreferrer" className="font-semibold tracking-wide underline-offset-4 hover:underline">OFFICIAL WEBSITE</a><span>If you have any question or encounter any issue, please contact: <a href="mailto:signalconnectafricaofficial@gmail.com" className="underline-offset-4 hover:underline">signalconnectafricaofficial@gmail.com</a> · <a href="mailto:hello@signalconnectafrica.website" className="underline-offset-4 hover:underline">hello@signalconnectafrica.website</a> · <a href="mailto:support@signalconnectafrica.website" className="underline-offset-4 hover:underline">support@signalconnectafrica.website</a></span></div></footer>
      </AcademyUserContext.Provider>
    </QueryClientProvider>
  );
}
