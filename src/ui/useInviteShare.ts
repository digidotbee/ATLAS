import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** A phone shares through its own menu; a computer gets ifcancan's (LAUNCH-06). */
export function sharesNatively(): boolean {
  return typeof navigator.share === 'function' && (window.matchMedia?.('(pointer: coarse)').matches ?? false);
}

interface ShareOptions {
  title: string;
  url: string;
  /** Words sent with the link; empty sends the link alone (PRD v0.54). */
  text: string;
  /** The email's body above the link: mail shows no card, so it keeps the details. */
  mailText: string;
  /** Saves what the share depends on; a rejection's message is shown and nothing is shared. */
  save: () => Promise<void>;
  /** Called once the link has gone somewhere: the share sheet finished, it was copied or emailed. */
  onShared?: () => void;
  /** A new value (the Venture's ID) forgets any share in progress. */
  resetKey: string;
}

/**
 * **Share** for **Invite your Crew** and **Let your Crew know** (LAUNCH-06, D7): save first, then
 * the phone's share sheet, or on a computer (or when the phone refuses) ifcancan's own menu with
 * **Copy invite**, **More apps** and **Email**. Closing the share sheet isn't an error and
 * counts as not shared.
 */
export function useInviteShare({ title, url, text, mailText, save, onShared, resetKey }: ShareOptions) {
  const [saving, setSaving] = useState(false);
  const attempt = useRef(0);
  useEffect(() => () => { attempt.current++; }, [resetKey]);
  const [menu, setMenu] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [manual, setManual] = useState<string | null>(null);
  const manualRef = useRef<HTMLTextAreaElement>(null);
  const message = text ? `${text}\n${url}` : url;
  const shareData: ShareData = text ? { title, text, url } : { title, url };

  // Before paint, so the text is already selected when the box appears.
  useLayoutEffect(() => {
    if (manual) manualRef.current?.select();
  }, [manual]);

  function clear() {
    attempt.current++;
    setSaving(false);
    setMenu(false);
    setManual(null);
    setStatus(null);
  }

  async function share() {
    if (saving) return;
    clear();
    const id = attempt.current;
    setSaving(true);
    try {
      await save();
    } catch (e) {
      if (id === attempt.current) setStatus((e as Error).message);
      return;
    } finally {
      if (id === attempt.current) setSaving(false);
    }
    if (id !== attempt.current) return;
    // Slow saves may consume the browser's transient activation. More apps provides a fresh tap.
    if (sharesNatively()) {
      try {
        await navigator.share(shareData);
        onShared?.();
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        // The phone refused the share: offer ifcancan's own menu instead.
      }
    }
    if (id === attempt.current) setMenu(true);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setManual(null);
      setStatus(`${text ? 'Message' : 'Invite'} copied. Paste it into your group chat.`);
      onShared?.();
    } catch {
      setStatus(null);
      setManual(message);
    }
  }
  async function moreApps() {
    try {
      await navigator.share(shareData);
      onShared?.();
    } catch {
      // Closing the computer's share menu changes nothing.
    }
  }
  const mail = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${mailText}\n\n${url}`)}`;
  /** Opening an email with the link counts as sharing it. */
  const mailed = () => onShared?.();
  return { saving, menu, status, manual, manualRef, clear, share, copy, moreApps, mail, mailed };
}
