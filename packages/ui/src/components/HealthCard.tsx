import type { HealthResponse } from '@template/types';
import { Box, createStyled, Text } from '../adapter';

export interface HealthCardProps {
  health?: HealthResponse;
  loading?: boolean;
  error?: string;
}

const Card = createStyled(Box, {
  backgroundColor: '$surface',
  borderColor: '$border',
  borderWidth: 1,
  borderRadius: '$3',
  padding: '$5',
  gap: '$2',
  minWidth: 280,
});

const Title = createStyled(Text, {
  color: '$color',
  fontSize: 20,
  fontWeight: '700',
});

const Line = createStyled(Text, {
  color: '$muted',
  fontSize: 15,
});

const Status = createStyled(Text, {
  fontSize: 15,
  fontWeight: '600',
  variants: {
    tone: {
      ok: { color: '$success' },
      error: { color: '$danger' },
      pending: { color: '$muted' },
    },
  } as const,
});

/** Shows the result of `GET /health`. Presentational: the app does the fetching. */
export function HealthCard({ health, loading = false, error }: HealthCardProps) {
  let body;
  if (loading) {
    body = <Status tone="pending">Checking the API…</Status>;
  } else if (error) {
    body = (
      <Status tone="error" role="alert">
        Error: {error}
      </Status>
    );
  } else if (health) {
    body = (
      <>
        <Status tone="ok">Status: {health.status}</Status>
        <Line>Checked at {health.timestamp}</Line>
      </>
    );
  } else {
    body = <Status tone="pending">No response yet</Status>;
  }

  return (
    <Card>
      <Title>API health</Title>
      {body}
    </Card>
  );
}
