# Kizuna Quest 3D — 絆の光

> 30 分以内に Claude Code で「絆」をテーマにしたウェブを作成したもの

「あなた」と「パートナー」は一本の **絆の光** で結ばれています。
光の糸を切らさないように協力して、宇宙の浮島に散らばる **絆クリスタル** を集めましょう。

![theme: bond / kizuna / 3D browser game]()

## 遊び方

| 操作 | キー |
| --- | --- |
| 移動 | `W` `A` `S` `D` / `↑` `←` `↓` `→` |
| ジャンプ | `Space` |
| ダッシュ | `Shift` |
| スタート / リスタート | `Enter` またはボタン |

- パートナーから離れすぎると **絆ゲージ** が減少します
- ゲージが 0 になると絆が切れてゲームオーバー
- 二人そろってクリスタルに触れると **絆ボーナス (×2 + 絆回復)**
- 全 10 個のクリスタルを集めたらクリア

## 起動方法

ビルド不要、依存 0、インターネット通信 0 の静的 Web ページです。

```bash
# リポジトリ直下で
python3 -m http.server 8080
# ブラウザで http://localhost:8080 を開く
```

> `file://` でも動きますが、一部ブラウザの CSP/CORS 挙動の違いを避けるため HTTP サーバ経由を推奨します。

## 技術スタック

- **Three.js r149** (MIT) — `vendor/three.min.js` にローカルベンダリング + SRI
- **純粋な HTML / CSS / JavaScript** — ビルドツールや npm 依存ゼロ
- **WebGL** によるリアルタイム 3D レンダリング、動的ライト、パーティクル

## ファイル構成

```
.
├── index.html        # CSP / SRI / メタヘッダ込みのエントリポイント
├── styles.css        # HUD / オーバーレイのスタイル
├── game.js           # ゲームロジック (IIFE, "use strict")
├── vendor/
│   └── three.min.js  # Three.js r149 (MIT) — SRI: sha384-RRHf...
├── SECURITY.md       # セキュリティ調査・脅威モデル
└── README.md
```

## セキュリティ

本プロジェクトは **防御重視** で設計されています。詳細は [`SECURITY.md`](./SECURITY.md) を参照してください。

- Content-Security-Policy (`default-src 'none'` / `connect-src 'none'` 他)
- Three.js を vendor + SRI (sha384) で固定
- `innerHTML` / `eval` / `document.write` / インラインハンドラを **一切使用しない**
- キー入力は **allow-list** で厳格にサニタイズ
- 外部通信・Cookie・LocalStorage なし

```bash
# 危険な DOM API の不在を検証
grep -RIn "innerHTML\|eval(\|new Function\|document\.write" . \
  --exclude-dir=.git --exclude-dir=vendor

# SRI の再検証
openssl dgst -sha384 -binary vendor/three.min.js | openssl base64 -A
```

## ライセンス

- ゲームコード: MIT
- Three.js: MIT (c) Three.js Authors
