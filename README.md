# apple-calendar-clone

一款仿 Apple「行事曆」介面的網頁日曆：日／週／月／年四種檢視，日期下方顯示農曆，
節氣與台灣節日以淺藍膠囊標籤標示，並整合待辦事項、倒數與提醒。
React + TypeScript，手機優先，深色模式跟隨系統。

> An Apple Calendar–style web calendar with lunar dates, solar terms,
> Taiwan holidays, to-dos, countdowns, and reminders. React + TypeScript,
> mobile-first, system light/dark mode.

![月檢視：農曆小字、冬月紅底線、大雪／冬至／行憲紀念日膠囊標籤、今天紅圈](docs/screenshot-month.png)

*截圖說明：2026 年 12 月月檢視。每個日期下方是農曆（廿一、初二…），農曆初一顯示
月名「冬月」並加紅底線；節氣（大雪、冬至）與節日（行憲紀念日、元旦）是淺藍膠囊
標籤，點按可跳到該日；今天以紅圈標示、圈內帶農曆；週末灰字、國定假日紅字。*

## 功能

- **行事曆**：日／週／月／年檢視切換，搜尋行程，新增／編輯／刪除行程，
  支援全天、指定時間與每日重複。
- **農曆**：內建 1900–2100 農曆表直接換算（不依賴裝置的 Intl 中文曆法，
  每台裝置結果一致）；初一顯示月名（正月…冬月、臘月，含閏月）加紅底線。
- **節氣與節日**：24 節氣以太陽黃經計算落點；台灣國定假日與傳統節日
  （春節、元宵、端午、中秋…）以膠囊標籤標示，假日日期紅字、週末灰字。
- **待辦事項**：可設到期日、勾選完成、編輯與刪除。
- **倒數**：目標日倒數（還有幾天／今天／已過幾天）。
- **提醒**：日期＋時間提醒，可勾選完成。
- **今天徽章**：底部左下角圓形徽章顯示「週二 29」，平日黑字、假日週末紅字；
  開著跨過午夜會自動換日，從背景切回也會校正。
- **主畫面小工具（Widget）**：小／中／大尺寸，顯示今天日期、農曆與接下來行程。
- **深色模式**：跟隨系統 `prefers-color-scheme`，使用 iOS 系統色票。

## 技術架構

| 部分 | 說明 |
| --- | --- |
| `client/src/App.tsx` | 主介面：四種檢視、搜尋、待辦／倒數／提醒、編輯表單 |
| `client/src/lunar.ts` | 農曆換算（1900–2100 內建表）、節氣、台灣節日與假日判定 |
| `client/src/Widget.tsx`、`client/src/widget-kit/` | 主畫面小工具 |
| `client/src/theme.css` | iOS 系統色票（淺色／深色）、Tailwind CSS v4 |
| `server/src/actions.ts` | 型別化 server actions（行程／待辦／倒數／提醒 CRUD） |
| `server/src/schema.ts`、`drizzle/` | Drizzle ORM schema 與 SQLite migrations |

前端透過型別化 RPC（`client/src/api.ts`）呼叫 server actions，資料存在
SQLite（`events`、`todos`、`countdowns`、`reminders` 四張表）。

## 安裝與執行

### 最簡單：用 Muse 一句話

有 [Muse](https://muse.ai) 的話，不用下載、不用編譯，
直接跟你的 Muse 說：

> 把 github.com/Hermeslien/apple-calendar-clone 匯入成 Space 執行

Muse 會自己下載、安裝並跑起來，資料庫與主畫面小工具都包含。
這是本專案原本的執行方式（Muse TypeScript Space）。

### 手動建置（給開發者）

需求：[Bun](https://bun.sh) 1.3 以上。

```bash
git clone https://github.com/Hermeslien/apple-calendar-clone.git
cd apple-calendar-clone
bun install
bun run typecheck   # 型別檢查（client + server）
bun run build       # 建置 server actions 與 client bundle
```

### 執行環境說明（重要）

這個專案原本是 [Muse](https://muse.ai) 的 TypeScript Space，
server actions、SQLite 資料庫與小工具由 Muse Space runtime
（`@hatch/space-sdk`）提供；該 SDK 目前不在公開 npm 上，`package.json`
裡的 `file:` 路徑指向本機 SDK。因此：

- **在 Muse 裡**：照上面一句話指令匯入即可直接執行（含資料庫與小工具），
  不需要自己 clone 或編譯。
- **獨立部署**：介面與農曆邏輯（`client/`、`lunar.ts`）可直接重用；
  資料層需把 `client/src/api.ts` 與 `server/src/actions.ts` 換成你自己的
  後端（例如任何提供相同 action 介面的 HTTP API + SQLite/Postgres）。
  Action 的 request/response 型別都寫在 `server/src/actions.ts`，照著實作即可。

起始行程預設為空；想預置行程，編輯 `server/src/actions.ts` 的
`SEED_EVENTS`（只會在全新日曆第一次開啟時放入一次）。

## 授權

[MIT](LICENSE) © 2026 Hermeslien

## 聲明

本專案是介面風格致敬的學習作品，與 Apple Inc. 無關，未使用 Apple 的
商標、圖示或程式碼。「Apple」與「行事曆」為 Apple Inc. 的商標。
