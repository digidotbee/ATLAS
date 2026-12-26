import { useCloud } from '../state/store';

/** The signed-in Planner's own name, for the cards they send. Empty until they have one. */
export function usePlannerName(): string {
  const { cloud } = useCloud();
  return cloud.mode === 'on' ? cloud.account?.displayName ?? '' : '';
}
