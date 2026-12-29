import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CloudError, type CloudRepo, type CloudUser, type AccountProfile, type AccountProfileInput } from '../cloud/repo';
import { cloudConfig } from '../cloud/config';
import { errorText, useCloudVentures } from './useCloudVentures';
import { useDeletion } from './useDeletion';
import type { CloudStatus } from './storeTypes';

export function useAccount(repo: CloudRepo | null, invalidConfig: string | null, googleProp?: boolean) {
  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [cloudChecking, setCloudChecking] = useState(repo !== null);
  const [account, setAccount] = useState<AccountProfile | null | undefined>(undefined);
  const [accountError, setAccountError] = useState<string | null>(null);
  const cloudUserRef = useRef(cloudUser);
  const sessionVersion = useRef(0);
  const profileRead = useRef(0);
  const {
    cloudTrips, cloudLoading, cloudSaving, cloudError, setCloudError, replaced, dismissReplaced,
    resetVentures, loadCloud, flushCloud, hasPendingWrites, prepareSignOut,
    launchCloud, updateCloud, deleteCloud, saveInvitation, saveCloudChange, cancelVenture, savePhoto,
  } = useCloudVentures(repo, cloudUserRef);

  const loadAccount = useCallback(async () => {
    if (!repo || !cloudUserRef.current) return;
    const request = ++profileRead.current;
    setAccount(undefined);
    setAccountError(null);
    try {
      const profile = await repo.getAccountProfile();
      if (request === profileRead.current) setAccount(profile);
    } catch (e) {
      if (request === profileRead.current) setAccountError(errorText(e));
    }
  }, [repo]);

  // A restored session, auth event or code verification uses the same reset boundary.
  const enterSession = useCallback(async (user: CloudUser | null) => {
    sessionVersion.current++;
    if (user?.id === cloudUserRef.current?.id) return;
    cloudUserRef.current = user;
    setCloudUser(user);
    resetVentures();
    profileRead.current++;
    setAccount(undefined);
    setAccountError(null);
    if (user) await Promise.all([loadCloud(), loadAccount()]);
  }, [loadCloud, loadAccount, resetVentures]);

  useEffect(() => {
    if (!repo) return;
    let live = true;
    const version = sessionVersion.current;
    const restoring = () => live && version === sessionVersion.current;
    repo.currentUser().then(
      user => { if (restoring()) void enterSession(user); },
      e => { if (restoring()) setCloudError(errorText(e)); },
    ).finally(() => { if (live) setCloudChecking(false); });
    const unsubscribe = repo.onUserChange(user => {
      if (live) void enterSession(user);
    });
    return () => {
      live = false;
      unsubscribe();
    };
  }, [repo, enterSession, setCloudError]);

  const sendCode = useCallback(async (email: string) => {
    if (!repo) throw new CloudError('This version of ifcancan has no account sign-in.');
    await repo.sendCode(email);
  }, [repo]);

  const verifyCode = useCallback(async (email: string, code: string) => {
    if (!repo) throw new CloudError('This version of ifcancan has no account sign-in.');
    await enterSession(await repo.verifyCode(email, code));
  }, [repo, enterSession]);

  const signInWithGoogle = useCallback(async (redirectTo: string) => {
    if (!repo) throw new CloudError('This version of ifcancan has no account sign-in.');
    await repo.signInWithGoogle(redirectTo);
  }, [repo]);

  const signOut = useCallback(async () => {
    if (!repo) return;
    if (!(await prepareSignOut())) return;
    const owner = cloudUserRef.current;
    await repo.signOut();
    if (owner === cloudUserRef.current) await enterSession(null);
  }, [repo, prepareSignOut, enterSession]);

  // The account is refused everywhere by now, so nothing waits to save.
  const leaveDeleted = useCallback(async () => {
    await repo?.signOut().catch(() => undefined);
    await enterSession(null);
  }, [repo, enterSession]);
  const { deleted, ...deletion } = useDeletion(repo, cloudUserRef, leaveDeleted);

  const saveAccountProfile = useCallback(async (input: AccountProfileInput) => {
    if (!repo || !cloudUserRef.current) throw new CloudError('Sign in to save your name and photo.');
    const owner = cloudUserRef.current;
    const saved = await repo.saveAccountProfile(input);
    if (owner !== cloudUserRef.current) return;
    profileRead.current++; // An earlier profile read may still be pending.
    setAccount(saved);
    setAccountError(null);
  }, [repo]);

  const refreshCloud = useCallback(async () => {
    await flushCloud();
    if (!hasPendingWrites()) await Promise.all([loadCloud(), loadAccount()]);
  }, [flushCloud, loadCloud, loadAccount, hasPendingWrites]);

  const cloud = useMemo<CloudStatus>(() => {
    if (invalidConfig) return { mode: 'invalid', message: invalidConfig };
    if (!repo) return { mode: 'off' };
    return { mode: 'on', google: googleProp ?? (cloudConfig.state === 'on' && cloudConfig.google), checking: cloudChecking, user: cloudUser, account, accountError, loading: cloudLoading, saving: cloudSaving, error: cloudError, replaced, deleted };
  }, [invalidConfig, repo, googleProp, cloudChecking, cloudUser, account, accountError, cloudLoading, cloudSaving, cloudError, replaced, deleted]);

  return {
    cloud, cloudUser, cloudUserRef, cloudTrips, loadCloud, launchCloud, updateCloud, deleteCloud, saveInvitation, saveCloudChange, cancelVenture, savePhoto, flushCloud,
    sendCode, verifyCode, signInWithGoogle, signOut, ...deletion, saveAccountProfile, refreshCloud, dismissReplaced,
  };
}
