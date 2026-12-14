import { usePostHog } from '@posthog/react';

const token = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN;
const enabled = typeof token === 'string' && token.trim().length > 0;

/**
 * Returns a capture function for event handlers. A no-op when no PostHog token is configured
 * (the provider is absent then), so the app never breaks without PostHog.
 */
export function useCapture() {
  const posthog = usePostHog();
  return (event: string, properties?: Record<string, unknown>) => {
    if (!enabled) return;
    try {
      posthog?.capture(event, properties);
    } catch {
      // Analytics must never break the app.
    }
  };
}

/**
 * Returns a structured-log function that sends a record to PostHog Logs through posthog.logger.
 * Only the lines written with this hook are exported; the app's console output is not forwarded.
 * A no-op when no PostHog token is configured. Never pass user-entered text or other user data.
 */
export function useLog() {
  const posthog = usePostHog();
  return (
    level: 'info' | 'warn' | 'error',
    message: string,
    attributes?: Record<string, string | number | boolean>,
  ) => {
    if (!enabled) return;
    try {
      posthog?.logger?.[level](message, attributes);
    } catch {
      // Logging must never break the app.
    }
  };
}
