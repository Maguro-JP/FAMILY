# AI FAMILY

AI の家族が勝手に暮らす様子を、ただ見守るだけの箱庭アプリです。

![対応 OS: Windows](https://img.shields.io/badge/OS-Windows-informational)
![Python 3.12](https://img.shields.io/badge/Python-3.12-blue)
![Node.js 22 以上](https://img.shields.io/badge/Node.js-22%2B-green)

![下町の二世帯住宅で暮らす 7 人の家族。上に商店街や友だちの家のある町、下に切り開いた 2 階建ての家と庭、右に家族の一覧とできごとが並ぶ](docs/images/house-overview.png)

## 特長

- 見ているだけで進みます。家族は自分で起きて、働き、学校や買い物に出かけ、帰ってきます。
- 1 日で 1 つの季節、4 日で 1 年が過ぎます。歳を取り、結婚し、子どもが生まれ、やがてご先祖さまになります。
- 家も変わります。転職や引っ越しは本人の人柄で決まり、間取りも町並みも収入も変わります。
- 閉じているあいだも時間は進みます。次に開くと、留守のあいだのできごとをまとめて教えます。
- 神さまに言葉でお願いできます。「明日、宝くじを当ててあげて」のように書くと、そのとおりに起きます。
- すべて手元の PC で動きます。会話と日記は Qwen3 が日本語で書き、家族の記録を外へ送る処理はありません。

## クイックスタート

Windows の PC に、Python 3.12 と Node.js 22 以上を入れてから始めます。

1. リポジトリを取得します。

   ```bash
   git clone https://github.com/Maguro-JP/FAMILY.git
   ```

2. `FAMILY` フォルダーの `Start-Family.cmd` をダブルクリックします。初回は準備に時間がかかります。
3. ウィンドウが開き、家族が暮らし始めます。

## インストール

必要な物は次のとおりです。

- Windows、Python 3.12、Node.js 22 以上
- メモリ 4 GB 以上の空き（Qwen3-0.6B を CPU で動かすため）
- 初回だけインターネット接続（部品と、約 1.2 GB のモデルを取得するため）

`Start-Family.cmd` を使わずに用意するときは、次の順に実行します。

```bash
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt
npm install
npm run build
.venv/Scripts/python -m family.app
```

更新するときは、`git pull` のあとに `Start-Family.cmd` を開きます。変わった部品だけを用意し直します。

## 使い方

| したいこと | 操作 |
|---|---|
| 1 人を詳しく見る | 絵の中の人か、「家族」の一覧の人を押します。気持ち、考えていること、続柄が出ます |
| 速さを変える | 右上の「止める」「ふつう」「10倍」を押します。「ふつう」は 1 秒で 1 分進みます |
| お金の動きを見る | 「家計」を開きます |
| できごとを起こす | 「神さま」を開き、言葉で頼むか、すぐに起こすできごとを選びます |
| 保存する | 何もしなくても 60 秒ごとと終了時に保存します。「保存」でいつでも残せます |
| 別の家族にする | 「メニュー」から始めます。ひとつ前の家族には戻れます |

モデルを読まずに試すときは、次のコマンドで始めます。会話と日記は、用意してある文になります。

```bash
.venv/Scripts/python -m family.app --echo
```

![留守のあいだに3年と3季節が過ぎたことを知らせる画面。家族の顔の下に、起きたことが年ごとに並ぶ](docs/images/away-digest.png)

### スマホで見る

1. 「メニュー」の「スマホで見る」を押します。
2. 出てきた番地を、同じ Wi-Fi のスマホのブラウザで開きます。
3. 止めるときは「スマホへの公開を止める」を押します。次に開くと鍵が変わり、前の番地は使えなくなります。

スマホからは見るだけで、操作はできません。Windows のファイアウォールが許可を求めたら、「プライベート ネットワーク」だけを許可してください。

![スマホの見守り画面。町と家の絵の下に、いまの家、日記、ニュース、家族の一覧が並ぶ](docs/images/phone-watch.png)

## 設定

どれも決めなくても動きます。

| 環境変数 | 用途 | 既定 |
|---|---|---|
| `FAMILY_MODEL` | 使う Qwen3 互換のモデル（Hugging Face の名前か、手元のフォルダー） | `Qwen/Qwen3-0.6B` |
| `FAMILY_HOME` | 保存先のフォルダー | Windows は `%LOCALAPPDATA%\AIFamily`、ほかは `~/.local/share/ai-family` |
| `FAMILY_NEWS_RSS` | 晩のニュースに使う見出しの RSS の番地。`off` で実際のニュースを使いません | NHK の主なニュース |

## 困ったとき

- 会話がいつも似た文になる: モデルの準備が終わっていないか、読み込めていません。そのあいだは用意してある文で動き続けます。
- 家族を表示できない: 戻る道の画面が出ます。1 時間ごとに 24 個まで残すバックアップから、戻す時点を選べます。
- スマホでつながらない: PC とスマホが同じ Wi-Fi にあるか、アプリが開いたままかを確かめます。

直らないときは [Issue](https://github.com/Maguro-JP/FAMILY/issues) に書いてください。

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

- 行動は `src/sim/` のルールで決まり、Qwen は言葉だけを書きます。Qwen が無くても世界は止まりません。
- 人、家具、建物は、画像生成で描いた絵です。人の髪と服の色、家具の色は、その家族に合わせて塗り替えます。光、天気、季節の移り変わりは PixiJS が描きます。

| 場所 | 役割 |
|---|---|
| `src/sim/` | 家族の生成、行動のルール、世代交代、セリフと日記の組み立て |
| `src/ui/` | 画面の部品、保存、位置の計算 |
| `src/ui/pixel/` | 町と家の絵（`cast/` は人、`set/` は家具と建物の画像） |
| `family/` | ウィンドウ、ローカルサーバー、スマホ向けの見る口、Qwen の読み込み |
| `tools/` | 画像から背景を抜いて `cast/` と `set/` を作る道具 |
| `tests/` | Python 側の試験 |
| `docs/decisions.md` | 決めたことと、その理由 |

## 開発

```bash
npm run dev
python -m family.app --serve --port 8765
```

`npm run dev` は画面の開発サーバーです。2 行目は別のターミナルで動かし、保存と言葉の口を用意します。
変えたあとは、次の 4 つを通します。

```bash
npm run typecheck
npm test
npm run test:py
npm run build
```

## 開発に使っている物

- 画面: TypeScript、React、Vite、PixiJS、lucide-react（線の絵のアイコン）
- アプリ: Python、PySide6、PyTorch、transformers
- 言葉: Qwen3-0.6B
- 絵の元: Figma の画像生成
- 試験: Vitest、unittest、GitHub Actions
- 開発の AI: Claude Code と、`.claude/skills/` のスキル

## ライセンス

まだ決めていません。Qwen3 の利用条件は [Qwen/Qwen3-0.6B](https://huggingface.co/Qwen/Qwen3-0.6B) で確かめてください。
