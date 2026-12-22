/** How the window stands with the local server, which writes the files. */
export interface Link {
  /** Sends that failed in a row. */
  failures: number;
  /** Why the server could not write the file, in words for the screen. */
  saveError: string | null;
}

export const LINKED: Link = { failures: 0, saveError: null };

/** One lost send is nothing; this many in a row (every 2 s) means the server is gone. */
const LOST_AFTER = 3;

/** `answer` is the server's reply to a send, or null when the send failed. The last known saveError stays until a reply. */
export function nextLink(link: Link, answer: { saveError?: string | null } | null): Link {
  if (!answer) return { ...link, failures: link.failures + 1 };
  const saveError = answer.saveError ?? null;
  return link.failures === 0 && link.saveError === saveError ? link : { failures: 0, saveError };
}

/** The warning for the top of the screen, or null when all is well. */
export function linkWarning(link: Link): string | null {
  if (link.failures >= LOST_AFTER) return "保存先とつながっていません。家族は動き続けていて、このブラウザに控えています。PC のアプリが動いているか確かめてください。";
  if (link.saveError) return `ファイルに保存できていません（${link.saveError}）。「家族を書き出す」で控えを取ってください。`;
  return null;
}
