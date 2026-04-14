# セキュリティ調査メモ / Security Review

Kizuna Quest 3D のセキュリティ設計と調査結果です。
脅威モデルは「静的ホスティングされた JavaScript ゲーム」を想定しています。

---

## 1. Threat Model (脅威モデル)

| 脅威 | リスク | 本プロジェクトでの対策 |
| --- | --- | --- |
| 外部 CDN の改ざん / サプライチェーン攻撃 | Three.js が改ざんされ任意コード実行 | Three.js を **ローカル vendor** (`vendor/three.min.js`) し、さらに `<script integrity>` で **SRI (sha384)** を付与 |
| 任意外部通信による情報漏えい | `fetch` 等で外部に送信 | CSP `connect-src 'none'`, `img-src 'self' data:`, `default-src 'none'` |
| XSS (反射/DOM ベース) | `innerHTML`/`document.write` 経由で JS 注入 | コード内で **`innerHTML` / `outerHTML` / `document.write` / `insertAdjacentHTML` を一切使用しない**。テキスト更新は `textContent` のみ |
| `eval` / `Function` 経由のコード実行 | 動的文字列実行 | 使用禁止 (grep で検証) |
| インラインスクリプトインジェクション | `<script>` や `onclick=` 経由 | CSP に `'unsafe-inline'` を含めず、インラインハンドラも 0 件。イベントは全て `addEventListener` |
| MIME sniffing | 誤った Content-Type で実行 | `X-Content-Type-Options: nosniff` (メタヘッダ) |
| Clickjacking | iframe に埋め込まれる | `frame-ancestors 'none'` |
| リファラ漏えい | 外部サイト遷移時にパス漏えい | `<meta name="referrer" content="no-referrer">` |
| センサー / デバイス乱用 | camera/mic/geolocation 等 | `Permissions-Policy` で全て `()` に無効化 |
| プロトタイプ汚染 | 外部 JSON マージなど | 外部入力なし。オプションも `Object.freeze` 済 |
| NaN/Infinity 悪用 | 計算汚染 → UI 破壊 | `clamp()` に `Number.isFinite` ガード |
| キー入力インジェクション | 想定外キーで状態破壊 | `KEY_CODES` **allow-list** のみ許可、`hasOwnProperty` で判定 |
| グローバル汚染 | 名前衝突・拡張 | コード全体を IIFE でラップ, `"use strict"` |

---

## 2. Content Security Policy

`index.html` で設定している CSP:

```text
default-src 'none';
script-src  'self';
style-src   'self';
img-src     'self' data:;
font-src    'self';
connect-src 'none';
object-src  'none';
base-uri    'none';
form-action 'none';
frame-ancestors 'none';
manifest-src 'self';
```

ポイント:

- **`default-src 'none'`** : 何も許可しないホワイトリスト方式ベース
- **`script-src 'self'`** : 同一オリジンのスクリプトのみ。`'unsafe-inline'` / `'unsafe-eval'` なし
- **`connect-src 'none'`** : XHR / fetch / WebSocket / EventSource / `sendBeacon` 全面禁止 → テレメトリ送出不可
- **`object-src 'none'`** : `<object>`/`<embed>`/Flash 遮断
- **`base-uri 'none'`** : `<base>` タグ書き換えによる相対パス乗っ取り防止
- **`frame-ancestors 'none'`** : クリックジャッキング防止

## 3. Subresource Integrity

```html
<script src="vendor/three.min.js"
        integrity="sha384-RRHfJ6w1mTlKUBMYT/hvnRiOzEB/vyRV3DrQOseb6oYfvaZSfdd0byS4bHps0k2R"></script>
```

- Three.js r149 (MIT) を固定バージョンで vendor 済み
- SRI ハッシュは `openssl dgst -sha384 -binary vendor/three.min.js | openssl base64 -A` で算出
- 万一ファイルが改ざんされるとブラウザが読み込みを拒否 → ゲームは動かないが **任意コード実行は防げる**

## 4. DOM 操作の安全性

ゲームスクリプト内で DOM に書き込んでいるのは以下の 4 箇所のみで、**全て `textContent`**:

| 場所 | 要素 | 書き込む値 |
| --- | --- | --- |
| `setBond()` | `#bond-value` | `Math.round(state.bond)` (数値) |
| `setScore()` | `#score` | `Math.floor(v)` (数値) |
| `setCollected()` | `#collected` | `Math.floor(v)` (数値) |
| `endGame()` | `#overlay-title` / `#overlay-message` / `#start-btn` | 固定文字列 + 数値 |

ユーザー入力を DOM に流し込む経路は存在しません。将来ユーザー名などを扱う場合も `textContent` 経由を徹底してください。

## 5. 入力サニタイズ (キーボード)

```js
const KEY_CODES = Object.freeze({
    KeyW: "forward", ArrowUp: "forward",
    KeyS: "back",    ArrowDown: "back",
    ...
});

function handleKey(e, down) {
    const action = Object.prototype.hasOwnProperty.call(KEY_CODES, e.code)
        ? KEY_CODES[e.code] : null;
    if (!action) return;
    ...
}
```

- `KeyboardEvent.code` の **allow-list** 判定
- プロトタイプ汚染対策として `Object.prototype.hasOwnProperty.call` を使用
- allow-list 外のキーは即 `return`

## 6. 依存関係

- Runtime: **Three.js r149** (MIT) — ローカルに vendor、SRI 済み
- ビルドツール: **なし** (素の HTML/CSS/JS)。サプライチェーンの表面積を最小化
- npm 依存: **0**

## 7. 検証手順

```bash
# インラインスクリプト / eval / innerHTML の不在チェック
grep -RIn "innerHTML\|outerHTML\|document\.write\|eval(\|new Function\|insertAdjacentHTML" . \
  --exclude-dir=.git --exclude-dir=vendor

# SRI ハッシュの再計算
openssl dgst -sha384 -binary vendor/three.min.js | openssl base64 -A

# ローカル配信テスト (Python 同梱サーバ)
python3 -m http.server 8080
# → http://localhost:8080 を開く
```

## 8. 残存リスクと想定外

- **WebGL ドライバ依存の脆弱性** : ブラウザ / GPU ドライバ側の問題。ユーザーの環境依存のためアプリ側では対処不能。
- **DoS (意図的な高負荷シェーダ等)** : 本アプリは固定シーンのため影響なし。ユーザー提供モデルの読み込みは未対応。
- **ローカルストレージ/Cookie** : 使用していない。追跡・PII の蓄積なし。
- **SRI は同一オリジン vendor にのみ付与** : 外部 CDN を使う際は CORS と `crossorigin` 属性が別途必要。

---

脆弱性を見つけた場合は issue で報告してください。
