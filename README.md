# AI FAMILY

AI の家族が勝手に暮らす様子を、ただ見守るだけの箱庭アプリです。

![佐藤家46年目の見取り図。寝室で母と娘が眠り、キッチンに父と娘と猫がいる。右に母の詳細（親・配偶者・子と欲求の値）とできごとの一覧](docs/images/house-overview.png)

## 主な機能
- 家族をランダムに生成（両親、祖父母、子ども、ロボット、ペット）
- 世代交代: 1日＝1季節、4日＝1年。歳を取り、結婚し、子が生まれ、やがて亡くなってご先祖さまになる
- キャラクターは人ごとに組み立てるちびキャラ。肌と髪の色は親から受け継ぐ
- 留守のあいだも時間は進み、次に開いたときにダイジェストで見せる
- 同じ Wi-Fi のスマホから見守れる（見るだけ）
- 欲求（満腹・体力・楽しさ・人恋しさ）と性格で、各自が行動を決める
- 会話のセリフと毎晩の日記を、手元の Qwen3 が日本語で書く（未接続でも定型文で動き続ける）
- 速度切り替え、一時停止、家族の書き出し（JSON）、ひとつ前の家族に戻す
- すべて手元の PC で完結。外部サービスに送る処理はありません

## 仕組み

```mermaid
flowchart LR
  W[ウィンドウ PySide6] --> P[画面 React]
  P -->|1秒ごとに1分| S[世界のルール src/sim]
  S -->|年明け| G[加齢・結婚・誕生・死]
  P -->|セリフ・日記| L[ローカルサーバー 127.0.0.1]
  L --> Q[Qwen3-0.6B transformers]
  S -.Qwen 未接続.-> T[定型文]
  P -->|最新の状態| L
  L -->|ボタンで開く・見るだけ| M[スマホ 同じ Wi-Fi]
```

![留守のあいだに45年が過ぎたことを知らせる画面。年ごとに結婚、誕生、独立、死別、ペットの代替わりが並ぶ](docs/images/away-digest.png)

## スマホで見る

1. 窓の右下の「📱 スマホで見る」を押します。
2. 表示された番地（`http://192.168.…:8770/?k=…`）を、同じ Wi-Fi のスマホのブラウザで開きます。
3. 止めるときは「スマホへの公開を止める」を押します。次に開くと番地の鍵が変わり、前の番地は使えなくなります。

スマホからは見るだけで、操作や Qwen には届きません。Windows のファイアウォールが許可を求めたら「プライベート ネットワーク」だけを許可してください。

![スマホの見守り画面。部屋ごとに家族が並び、操作ボタンは無い](docs/images/phone-watch.png)

## 動作環境
- Windows（起動用 cmd）。Python 3.12、Node.js 22 以上
- メモリ 4 GB 以上の空き（Qwen3-0.6B を CPU で動かすため）
- 初回のみインターネット接続（パッケージと約 1.2 GB のモデル取得）

## セットアップと起動
1. このリポジトリを取得します。
2. `Start-Family.cmd` をダブルクリックします。初回は準備に時間がかかります。
3. ウィンドウが開き、家族が暮らし始めます。右上が「言葉: Qwen/Qwen3-0.6B」になれば Qwen が喋っています。

手動で起動する場合:

```bash
python -m venv .venv && .venv/Scripts/python -m pip install -r requirements.txt
npm install && npm run build
.venv/Scripts/python -m family.app          # ウィンドウ + Qwen
.venv/Scripts/python -m family.app --echo   # モデルを読まずに試す
```

## 設定

| 環境変数 | 用途 | 必須 |
|---|---|---|
| `FAMILY_MODEL` | 使う Qwen3 互換モデル（Hugging Face 名か手元のフォルダー）。既定は `Qwen/Qwen3-0.6B` | 任意 |

## ディレクトリ構成

| 場所 | 役割 |
|---|---|
| `src/sim/` | 家族の生成、行動のルール、世代交代（lifecycle.ts）、セリフと日記の組み立て |
| `src/ui/` | 画面、キャラクター（Avatar.tsx）、保存 |
| `family/` | ウィンドウ、ローカルサーバー、スマホ向けの見る口、Qwen の読み込み |
| `tests/` | Python 側の試験 |
| `docs/decisions.md` | 決定とその理由 |

## 開発者向け

```bash
npm run dev                                  # 画面の開発サーバー
python -m family.app --serve --port 8765     # 別端末で。/llm を提供
npm run typecheck && npm test && npm run test:py && npm run build
```

## ライセンス
未定です。Qwen3 の利用条件は [Qwen/Qwen3-0.6B](https://huggingface.co/Qwen/Qwen3-0.6B) を確認してください。
