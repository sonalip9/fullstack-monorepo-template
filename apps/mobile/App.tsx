import type { HealthResponse } from '@template/types';
import { HealthCard, Screen, UIProvider } from '@template/ui';
import { useEffect, useState } from 'react';

// localhost works for the iOS simulator and the web target. See the README for
// a phone (your computer's LAN IP) and the Android emulator (10.0.2.2).
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

type Result = { health: HealthResponse } | { error: string };

export default function App() {
  const [result, setResult] = useState<Result>();

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_URL}/health`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<HealthResponse>;
      })
      .then((health) => setResult({ health }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setResult({ error: error instanceof Error ? error.message : String(error) });
      });
    return () => controller.abort();
  }, []);

  return (
    <UIProvider>
      <Screen>
        <HealthCard
          loading={!result}
          health={result && 'health' in result ? result.health : undefined}
          error={result && 'error' in result ? result.error : undefined}
        />
      </Screen>
    </UIProvider>
  );
}
