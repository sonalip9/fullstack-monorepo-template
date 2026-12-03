import { cleanup, render, screen } from '@testing-library/react';
import type { HealthResponse } from '@template/types';
import { afterEach, describe, expect, it } from 'vitest';
import { UIProvider } from '../adapter';
import { HealthCard, type HealthCardProps } from './HealthCard';

function renderCard(props: HealthCardProps) {
  return render(
    <UIProvider>
      <HealthCard {...props} />
    </UIProvider>,
  );
}

describe('HealthCard', () => {
  afterEach(cleanup);

  it('shows a loading state', () => {
    renderCard({ loading: true });

    expect(screen.getByText('Checking the API…')).toBeTruthy();
  });

  it('shows the error message', () => {
    renderCard({ error: 'Failed to fetch' });

    expect(screen.getByRole('alert').textContent).toBe('Error: Failed to fetch');
  });

  it('shows the status and the ISO timestamp', () => {
    const health: HealthResponse = { status: 'ok', timestamp: '2026-12-03T10:00:00.000Z' };
    renderCard({ health });

    expect(screen.getByText('Status: ok')).toBeTruthy();
    expect(screen.getByText('Checked at 2026-12-03T10:00:00.000Z')).toBeTruthy();
  });
});
