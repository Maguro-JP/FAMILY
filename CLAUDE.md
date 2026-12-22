# AI FAMILY 作業ルール

## 最初に読む
- docs/decisions.md（決定と理由）
- .worklog/ の最新分（手元のみ、git 管理外）

## 応答と文書
- 日本語、です・ます調。英語の出だし（Now, Let me など）を使わない。
- アスタリスク2つの強調を使わない。
- 長音は付ける側にそろえる（サーバー、ユーザー）。

## 構成
- src/sim/: 世界のルール（純粋な TypeScript。画面に依存させない。将来サーバーへ移すため）
- src/ui/: React の画面
- family/: Python。ウィンドウ（PySide6）、ローカルサーバー、Qwen の読み込み
- 1秒＝1分、1日＝1季節、4日＝1年。
- スマホ向けの口（LanWatch）は読み取りだけ。書き込みや /llm を足さない。
- 行動はルールで決め、Qwen は言葉（セリフ・日記）だけを書く。Qwen が無くても世界は止めない。

## 用語
- 家族、メンバー、できごと（ログ）、日記、種（シード）

## 完了前に通すもの
- npm run typecheck / npm test / npm run test:py / npm run build
- 画面を変えたら docs/images/ の house-overview.png、away-digest.png、phone-watch.png を撮り直す。

## 注意
- 特定の既存ゲームの名前・キャラクター・絵・設定を再現しない。参考にするのはジャンルと仕組みまで。
