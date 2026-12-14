import { ErrorComponent, type ErrorComponentProps } from '@tanstack/react-router';
import { usePostHog } from '@posthog/react';
import { useEffect } from 'react';

// Router default error component: TanStack Router catches route render/loader errors itself,
// so they never reach window.onerror or an outer error boundary. Report them to PostHog here.
export function RouteError(props: ErrorComponentProps) {
  const posthog = usePostHog();
  const { error } = props;

  useEffect(() => {
    posthog?.captureException?.(error);
  }, [posthog, error]);

  return <ErrorComponent {...props} />;
}
