import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CloudError, type CloudRepo, type CloudUser, type AccountProfile, type AccountProfileInput } from '../cloud/repo';
import { cloudConfig } from '../cloud/config';
import { errorText, useCloudVentures } from './useCloudVentures';
import type { CloudStatus } from './storeTypes';

export function useAccount(repo: CloudRepo | null, invalidConfig: string | null, googleProp?: boolean) {
  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [cloudChecking, setCloudChecking] = useState(repo !== null);
  const [account, setAccount] = useState<AccountProfile | null | undefined>(undefined);
  const [accountError, setAccountError] = useState<string | null>(null);
  const cloudUserRef = useRef(cloudUser);
  cloudUserRef.current = cloudUser;
  const {
    cloudTrips, cloudLoading, cloudSaving, cloudError, setCloudError,
    resetVentures, loadCloud, flushCloud, hasPendingWrites, prepareSignOut,
    launchCloud, updateCloud, deleteCloud, saveInvitation,
  } = useCloudVentures(repo, cloudUserRef);

  const loadAccount = useCallback(async () => {
    if (!repo || !cloudUserRef.current) return;
    const forUser = cloudUserRef.current.id;
    setAccount(undefined);
    setAccountError(null);
    try {
      const profile = await repo.getAccountProfile();
      if (cloudUserRef.current?.id === forUser) setAccount(profile);
    } catch (e) {
      if (cloudUserRef.current?.id === forUser) setAccountError(errorText(e));
    }
  }, [repo]);

  // Restore a saved sign-in, and follow sign-ins and sign-outs (other tabs included).
  useEffect(() => {
    if (!repo) return;
    let live = true;
    const apply = (user: CloudUser | null) => {
      if (!live) return;
      if (user?.id === cloudUserRef.current?.id) return;
      cloudUserRef.current = user;
      setCloudUser(user);
      resetVentures();
      setAccount(undefined);
      setAccountError(null);
      if (user) {
        void loadCloud();
        void loadAccount();
      }
    };
    repo
      .currentUser()
      .then(apply, (e) => live && setCloudError(errorText(e)))
      .finally(() => live && setCloudChecking(false));
    const unsubscribe = repo.onUserChange(apply);
    return () => {
      live = false;
      unsubscribe();
    };
  }, [repo, loadCloud, loadAccount, resetVentures, setCloudError]);

  const sendCode = useCallback(async (email: string) => {
    if (!repo) throw new CloudError('This version of ORIVOIR has no account sign-in.');
    await repo.sendCode(email);
  }, [repo]);

  const verifyCode = useCallback(async (email: string, code: string) => {
    if (!repo) throw new CloudError('This version of ORIVOIR has no account sign-in.');
    const user = await repo.verifyCode(email, code);
    if (user.id !== cloudUserRef.current?.id) {
      cloudUserRef.current = user;
      setCloudUser(user);
      resetVentures();
      await Promise.all([loadCloud(), loadAccount()]);
    }
  }, [repo, loadCloud, loadAccount, resetVentures]);

  const signInWithGoogle = useCallback(async (redirectTo: string) => {
    if (!repo) throw new CloudError('This version of ORIVOIR has no account sign-in.');
    await repo.signInWithGoogle(redirectTo);
  }, [repo]);

  const signOut = useCallback(async () => {
    if (!repo) return;
    if (!(await prepareSignOut())) return;
    await repo.signOut();
    resetVentures();
    cloudUserRef.current = null;
    setCloudUser(null);
    setAccount(undefined);
    setAccountError(null);
  }, [repo, prepareSignOut, resetVentures]);

  const saveAccountProfile = useCallback(async (input: AccountProfileInput) => {
    if (!repo || !cloudUserRef.current) throw new CloudError('Sign in to save your name and photo.');
    const owner = cloudUserRef.current;
    const saved = await repo.saveAccountProfile(input);
    if (owner !== cloudUserRef.current) return;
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
    return { mode: 'on', google: googleProp ?? (cloudConfig.state === 'on' && cloudConfig.google), checking: cloudChecking, user: cloudUser, account, accountError, loading: cloudLoading, saving: cloudSaving, error: cloudError };
  }, [invalidConfig, repo, googleProp, cloudChecking, cloudUser, account, accountError, cloudLoading, cloudSaving, cloudError]);

  return {
    cloud, cloudUser, cloudUserRef, cloudTrips, loadCloud, launchCloud, updateCloud, deleteCloud, saveInvitation,
    sendCode, verifyCode, signInWithGoogle, signOut, saveAccountProfile, refreshCloud,
  };
}
