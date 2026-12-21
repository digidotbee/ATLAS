import { act, renderHook } from '@testing-library/react';
import { fakeRepo } from '../cloud/fakeRepo';
import { createTrip } from '../domain/factory';
import { StoreProvider, useStore } from './store';

export function venture(name: string) {
  return createTrip({
    name, destination: name, region: '', timeZone: 'UTC', currency: 'USD',
    budgetTotal: 300, adults: 2, children: 0, flexibility: '', dateOptions: [],
  });
}

/** A signed-in planner and one saved Venture, ready for a controlled race. */
export async function mountCloud() {
  const repo = fakeRepo({ id: 'u1', email: 'test@example.test' });
  const { result } = renderHook(useStore, {
    wrapper: ({ children }) => <StoreProvider repo={repo}>{children}</StoreProvider>,
  });
  await act(async () => {});
  const trip = venture('Original');
  await act(() => result.current.launchTrip(trip));
  return { repo, result, trip };
}
