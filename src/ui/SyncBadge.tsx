import { useVentures, useCloud, useSync } from '../state/store';
import { href } from './router';

export function SyncBadge({ tripId }: { tripId: string }) {
  const { sync, saveError } = useSync();
  const { cloud } = useCloud();
  const { localData } = useVentures();
  if (cloud.mode === 'on' && cloud.user && !localData.trips.some(t => t.id === tripId)) {
    const status = cloud.error ? 'Check account sync' : cloud.saving ? 'Saving to your account…' : 'In your account';
    return <a className={'sync-badge ' + (cloud.error ? 'sync-err' : 'sync-ok')} href={href({ page: 'settings' })}><i /> {status}</a>;
  }
  if (saveError) return <span className="sync-badge sync-err"><i /> Couldn’t save in this browser</span>;
  const map = {
    off: { cls: 'off', text: 'Saved in this browser' },
    idle: { cls: 'ok', text: 'Synced' },
    working: { cls: 'busy', text: 'Syncing…' },
    error: { cls: 'err', text: 'Sync problem' },
    conflict: { cls: 'err', text: 'Needs your choice' },
  } as const;
  const m = map[sync.state];
  return (
    <a className={`sync-badge sync-${m.cls}`} href={href({ page: 'settings' })} title={sync.state === 'error' ? sync.message : m.text}>
      <i /> {m.text}
    </a>
  );
}
