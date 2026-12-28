# 野帳 — Fieldnotes（切り絵版）作業メモ

## TOPの切り抜きに出す「ひとこと」
- 地点や景色を登録するときに、持ち主が「ひとことは、〇〇」と日本語で言ったら、それを**短くておしゃれな英語**に訳す。
- 訳した文は、`pinned-data.js` の該当する記録（`records`）または景色（`scenery`）に `cutText` として書く。
  - 例: `"cutText": "A little piece of heaven"`
- TOPで写真を囲って切り抜くと、その写真の枠のそばに `cutText` が白い文字で出る（`kirie.js` の `labelShape`）。
  - `cutText` がないときは、地点は名前、景色は説明か座標が出る。
- 地図ページから書き出しても `cutText` は消えない（`map.html` が引き継ぐ）。

## 同じ旅・同じくくりの丸（地図ページ）
- `pinned-data.js` の `groups` に、くくりごとに `{ id, name, color, members:[記録や景色の id] }` を書く。
- 地図ページで、members の地点・景色のどれかを選んだ（カードを開いた）ときだけ、そのくくり全員に同じ色のうすい和紙の丸（塗りだけ）が出る（`map.html` の `updateGroupRings`・`showGroupOf`）。
- 色は、うすい和紙のような淡い色にする。くくりごとに別の色。
