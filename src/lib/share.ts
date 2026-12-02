import { toast } from 'sonner';
import { api } from './api';

export interface SharePayload {
  id: string;
  shareId: string;
  title: string;
  resultText?: string | null;
  /** when already known to be on, the extra request is skipped */
  isPublic?: boolean;
}

/** The public page of a match. It always uses the address this app is open on, and needs no sign in. */
export const resultLink = (shareId: string) => `${window.location.origin}/live/${shareId}`;

/** Share the result link: the phone's share sheet (WhatsApp, Messenger...), or copy when that is not available. */
export async function shareResult(p: SharePayload) {
  try {
    // sharing means people must be able to open it, so make sure the public link is on
    if (p.isPublic !== true) await api.updateMatch(p.id, { isPublic: true });
  } catch {
    toast.error('Could not turn on the share link. Check your connection and try again.');
    return;
  }
  const url = resultLink(p.shareId);
  const text = p.resultText ? `${p.title}: ${p.resultText}` : p.title;
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: p.title, text, url });
      return;
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return; // the scorer closed the share sheet
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    toast.success('Result link copied. Anyone can open it, no sign in needed.');
  } catch {
    toast.error(`Copy this link: ${url}`);
  }
}
