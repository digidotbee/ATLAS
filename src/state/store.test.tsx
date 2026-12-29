import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { memo, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { createTrip } from '../domain/factory';
import { StoreProvider, useCloud, useStore, useStoreActions, useSync, useVentures } from './store';

const stores: ReturnType<typeof useStore>[] = [];
let consumerRenders = 0;

const StoreConsumer = memo(function StoreConsumer() {
  stores.push(useStore());
  consumerRenders += 1;
  return null;
});

function ProviderHarness() {
  const [count, setCount] = useState(0);
  return (
    <StoreProvider>
      <button onClick={() => setCount((value) => value + 1)}>{count}</button>
      <StoreConsumer />
    </StoreProvider>
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  stores.length = 0;
  consumerRenders = 0;
});

describe('store context', () => {
  it('keeps its value stable when the provider rerenders without store changes', () => {
    localStorage.clear();
    render(<ProviderHarness />);
    const initialStore = stores[0];

    fireEvent.click(screen.getByRole('button', { name: '0' }));

    expect(consumerRenders).toBe(1);
    expect(stores[0]).toBe(initialStore);
  });
});

describe('saving Ventures', () => {
  it('re-derives a per-person group total whenever a Venture is saved', () => {
    render(
      <StoreProvider>
        <StoreConsumer />
      </StoreProvider>,
    );
    const latest = () => stores[stores.length - 1];
    const trip = createTrip({
      name: 'Tapas night',
      destination: 'Arts District',
      region: '',
      currency: 'USD',
      budgetTotal: null,
      budgetBasis: 'perPerson',
      budgetPerPerson: 40,
      adults: 2,
      children: 0,
      flexibility: '',
      dateOptions: [],
    });

    act(() => latest().addTrip({ ...trip, budgetTotal: 1 }));
    expect(latest().data.trips[0].budgetTotal).toBe(80);

    act(() => latest().updateTrip(trip.id, (t) => ({ ...t, travelers: { ...t.travelers, adults: 5, children: 1 } })));
    expect(latest().data.trips[0]).toMatchObject({ budgetBasis: 'perPerson', budgetPerPerson: 40, budgetTotal: 240 });
  });
});

describe('split store contexts (refactor audit item 2)', () => {
  const renders = { ventures: 0, cloud: 0, sync: 0, actions: 0 };
  let actions: ReturnType<typeof useStoreActions>;
  let ventures: ReturnType<typeof useVentures>;
  const VenturesProbe = memo(function VenturesProbe() {
    ventures = useVentures();
    renders.ventures += 1;
    return null;
  });
  const CloudProbe = memo(function CloudProbe() {
    useCloud();
    renders.cloud += 1;
    return null;
  });
  const SyncProbe = memo(function SyncProbe() {
    useSync();
    renders.sync += 1;
    return null;
  });
  const ActionsProbe = memo(function ActionsProbe() {
    actions = useStoreActions();
    renders.actions += 1;
    return null;
  });

  it('editing a Venture re-renders only the screens that read Ventures', () => {
    Object.assign(renders, { ventures: 0, cloud: 0, sync: 0, actions: 0 });
    render(
      <StoreProvider repo={null}>
        <VenturesProbe />
        <CloudProbe />
        <SyncProbe />
        <ActionsProbe />
      </StoreProvider>,
    );
    const before = { ...renders };
    const firstActions = actions;
    const trip = createTrip({
      name: 'Tapas night',
      destination: 'Arts District',
      region: '',
      currency: 'USD',
      budgetTotal: null,
      adults: 2,
      children: 0,
      flexibility: '',
      dateOptions: [],
    });

    act(() => actions.addTrip(trip));
    act(() => actions.updateTrip(trip.id, (t) => ({ ...t, name: 'Tapas and flamenco' })));

    expect(ventures.data.trips[0].name).toBe('Tapas and flamenco');
    expect(renders.ventures).toBe(before.ventures + 2);
    expect(renders.cloud).toBe(before.cloud);
    expect(renders.sync).toBe(before.sync);
    expect(renders.actions).toBe(before.actions);
    expect(actions).toBe(firstActions);
  });

  it('useStore still returns every part of the store', () => {
    render(
      <StoreProvider repo={null}>
        <StoreConsumer />
      </StoreProvider>,
    );
    const store = stores[stores.length - 1];
    expect(Object.keys(store).sort()).toEqual(
      [
        'data', 'localData', 'importable',
        'cloud', 'crew', 'photos', 'importOfferDismissed',
        'loadError', 'saveError', 'sync', 'syncSettings', 'gistExportOnly',
        'importLocal', 'dismissImportOffer', 'addTrip', 'launchTrip', 'saveInvitation', 'savePending', 'saveChange', 'cancelVenture', 'savePhoto', 'sendCode', 'verifyCode', 'signInWithGoogle',
        'signOut', 'deletionSummary', 'sendDeletionCode', 'deleteAccount', 'dismissDeleted', 'saveAccountProfile', 'refreshCloud', 'reloadVentures', 'dismissReplaced', 'updateTrip', 'dispatchBoard', 'deleteTrip', 'updateProfile',
        'saveClimate', 'replaceAll', 'resetCorruptLocal', 'connectSync', 'disconnectSync', 'syncNow', 'resolveConflict',
      ].sort(),
    );
  });
});
