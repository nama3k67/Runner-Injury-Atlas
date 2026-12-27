/// <reference types="vite/client" />

import { PostHogErrorBoundary, PostHogProvider } from '@posthog/react';
import {
  createRootRoute,
  HeadContent,
  Link,
  Outlet,
  ScriptOnce,
  Scripts,
  useMatch,
} from '@tanstack/react-router';
import type { ReactNode } from 'react';
import appCss from '../app.css?url';
import { ThemeSwitch } from '../components/ThemeSwitch';
import { SITE_NAME } from '../site';
import { themeScript } from '../theme';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: `${SITE_NAME} – Chấn thương chạy bộ, giải thích dễ hiểu` },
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
  const home = useMatch({ from: '/', shouldThrow: false });
  const app = (
    <>
      {/* No menu until there is a game to put in it (docs/product.md, HOME-6). */}
      <header className="wrap relative z-1">
        <div className="flex items-center justify-between gap-3 pt-3">
          <Link
            to="/"
            className="text-[22px] leading-[44px] font-bold whitespace-nowrap text-text no-underline max-phone:text-[18px]"
          >
            {SITE_NAME}
          </Link>
          {/* Moved out by the empty space around the icon, so the icon ends where the page does. */}
          <div className="-mr-[11px]">
            <ThemeSwitch />
          </div>
        </div>
      </header>
      {children}
      {home ? (
        // The ground of the landscape above it, down to the bottom of the window.
        <footer className="bg-scene-ground text-stage-text max-phone:mt-6 phone:min-h-[max(68px,calc(100svh-792px))]">
          <p className="wrap py-6 text-[14px] leading-[1.5]">
            Thông tin được tổng hợp từ các nghiên cứu, mang tính chất tham khảo.
          </p>
        </footer>
      ) : (
        <footer className="wrap foot">
          Nội dung để tìm hiểu, không thay thế chẩn đoán hay điều trị. Mô hình 3D: BodyParts3D ©
          DBCLS, CC BY-SA 2.1 JP, đã chỉnh sửa.
        </footer>
      )}
    </>
  );
  return (
    // Light unless the inline script finds a stored night look, before React hydrates (HOME-4).
    <html lang="vi" data-theme="light" suppressHydrationWarning>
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
