/// <reference types="vite/client" />

import { PostHogErrorBoundary, PostHogProvider } from '@posthog/react';
import {
  createRootRoute,
  HeadContent,
  Link,
  Outlet,
  ScriptOnce,
  Scripts,
} from '@tanstack/react-router';
import type { ReactNode } from 'react';
import appCss from '../app.css?url';
import { ThemeSwitch } from '../components/ThemeSwitch';
import { themeScript } from '../theme';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Atlas Chấn thương Runner' },
      {
        name: 'description',
        content: 'Từ điển tương tác về chấn thương chạy bộ, với mô phỏng 3D giải phẫu thật.',
      },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      // Browsers that read SVG take the second; the .ico is for the rest.
      { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      { rel: 'manifest', href: '/site.webmanifest' },
    ],
  }),
  shellComponent: RootDocument,
  component: () => <Outlet />,
  notFoundComponent: () => (
    <main className="wrap">
      <h1>Không tìm thấy trang</h1>
      <Link to="/">Về trang chủ</Link>
    </main>
  ),
});

const rawPosthogToken = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN;
const posthogToken =
  typeof rawPosthogToken === 'string' && rawPosthogToken.trim()
    ? rawPosthogToken.trim()
    : undefined;

// Only the browser raises this, and only in development; production stays a silent no-op.
if (typeof window !== 'undefined' && !posthogToken && import.meta.env.DEV) {
  console.error(
    'VITE_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once VITE_PUBLIC_POSTHOG_PROJECT_TOKEN is configured',
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  const app = (
    <>
      <header className="top">
        <div className="wrap">
          <Link to="/" className="brand">
            Atlas Chấn thương Runner
          </Link>
          <ThemeSwitch />
        </div>
      </header>
      {children}
      <footer className="wrap foot">
        Nội dung để tìm hiểu, không thay thế chẩn đoán hay điều trị. Mô hình 3D: BodyParts3D ©
        DBCLS, CC BY-SA 2.1 JP, đã chỉnh sửa.
      </footer>
    </>
  );
  return (
    // The inline script sets data-theme on <html> before React hydrates (#178).
    <html lang="vi" suppressHydrationWarning>
      <head>
        <ScriptOnce>{themeScript}</ScriptOnce>
        <HeadContent />
      </head>
      <body>
        {/* Skip PostHogProvider when the token is missing instead of passing an empty apiKey. */}
        {posthogToken ? (
          <PostHogProvider
            apiKey={posthogToken}
            options={{
              api_host: import.meta.env.VITE_PUBLIC_POSTHOG_HOST,
              defaults: '2026-01-30',
              capture_exceptions: true,
              logs: {
                serviceName: 'runner-injury-atlas-web',
                environment: import.meta.env.MODE,
              },
              debug: import.meta.env.DEV,
            }}
          >
            <PostHogErrorBoundary>{app}</PostHogErrorBoundary>
          </PostHogProvider>
        ) : (
          app
        )}
        <Scripts />
      </body>
    </html>
  );
}
