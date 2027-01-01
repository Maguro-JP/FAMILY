import { Component, useEffect, useState, type ReactNode } from "react";
import { backupLabel, listBackups, restoreBackup, startOver } from "./storage";

const BACKUPS_SHOWN = 5;

/** Without this, one part that fails to draw leaves the whole window blank. */
export class RescueBoundary extends Component<{ children: ReactNode }, { reason: string | null }> {
  state = { reason: null };

  static getDerivedStateFromError(error: unknown) {
    return { reason: String(error) };
  }

  render() {
    return this.state.reason === null ? this.props.children : <Rescue reason={this.state.reason} />;
  }
}

/** Ways back from a family that cannot be drawn. Nothing is changed until a button is pressed, and no file is lost by any of them. */
function Rescue({ reason }: { reason: string }) {
  const watching = new URLSearchParams(location.search).has("k"); // phones only look
  const [backups, setBackups] = useState<string[]>([]);
  const [failure, setFailure] = useState("");
  useEffect(() => {
    if (!watching) listBackups().then(setBackups);
  }, [watching]);

  const reopen = () => location.reload();
  const goBackTo = async (name: string) =>
    (await restoreBackup(name)) ? reopen() : setFailure("前の記録に戻せませんでした。ほかの記録か、新しい家族を選んでください。");
  const beginAgain = async () =>
    (await startOver()) ? reopen() : setFailure("いまの家族を残せなかったので、新しい家族は始めていません。もう一度押してください。");

  return (
    <main className="rescue">
      <h1>画面を表示できませんでした</h1>
      <p>家族の記録は残っています。まず「もう一度開く」を押してください。</p>
      <div className="rescue-ways">
        <button className="primary again" autoFocus onClick={reopen}>もう一度開く</button>
      </div>
      {!watching && (
        <>
          <h2>それでも開かないとき</h2>
          {backups.length > 0 && (
            <>
              <p>前の記録に戻せます。いまの記録も、別のファイルに残ります。</p>
              <div className="rescue-ways">
                {backups.slice(0, BACKUPS_SHOWN).map((name) => (
                  <button key={name} onClick={() => goBackTo(name)}>{backupLabel(name)}</button>
                ))}
              </div>
            </>
          )}
          <p>新しい家族でも始められます。いまの家族は「ひとつ前の家族」として残ります。</p>
          <div className="rescue-ways">
            <button onClick={beginAgain}>新しい家族で始める</button>
          </div>
          {failure && <p role="alert">{failure}</p>}
        </>
      )}
      <details>
        <summary>くわしい理由</summary>
        <code>{reason}</code>
      </details>
    </main>
  );
}
