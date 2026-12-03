'use client';

import type { HealthResponse } from '@template/types';
import { HealthCard } from '@template/ui';
import { useEffect, useState } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

type Result = { health: HealthResponse } | { error: string };

/** Calls GET /health from the browser and shows the result. */
export function HealthPanel() {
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
    <HealthCard
      loading={!result}
      health={result && 'health' in result ? result.health : undefined}
      error={result && 'error' in result ? result.error : undefined}
    />
  );
}
