# 虛擬環境與 OnchainOS Skills 接入評估

## 一、本專案是否需要「虛擬環境」？

### 結論：**不需要**額外建 Python 式虛擬環境；Node 依賴已自然隔離。

| 項目 | 說明 |
|------|------|
| **技術棧** | 本專案為 **Node.js / TypeScript**（後端 Express、前端 Vite+React），**沒有 Python**。 |
| **依賴隔離** | 後端依賴在 `backend/node_modules/`、前端在 `frontend/node_modules/`，彼此獨立，已等同「每子專案一個環境」。 |
| **版本隔離** | 若需固定 Node 版本，可選用 **nvm** / **volta** / **fnm** 在專案目錄指定 `.nvmrc` 或 `package.json` 的 `engines`，無需 venv。 |
| **何時才要 venv** | 僅在專案內**新增 Python 腳本**（如爬蟲、離線分析）時，再考慮 `python -m venv .venv` 並把 `.venv` 加入 `.gitignore`。 |

**建議**：維持現狀即可，不必為當前 Node 專案建立虛擬環境。

---

## 二、OnchainOS Skills 是什麼？與本專案的關係

| 能力 | 本專案（網站後端） | OnchainOS Skills（Agent 用） |
|------|---------------------|------------------------------|
| **用途** | 用戶在**網頁**輸入地址 → 查餘額、總資產 USDT | **你**在 Cursor/OpenClaw 裡用**自然語言**叫 Agent 做事 |
| **典型場景** | 「打開網站，貼地址，看各鏈資產」 | 「幫我構建一筆 100 USDT → OKB，錢包 0xd8dA…」「查 X layer 24h 市值前 100 代幣」 |
| **數據來源** | 後端已接 **OKX Open API**（或 RPC），直接查餘額與報價 | Agent 透過 **Skills** 或 **MCP** 呼叫 OnchainOS，做交易、行情、錢包查詢等 |
| **是否需要 Skills** | **不需要**：網站不跑 Agent，不需安裝 Skills | **若要**在 Cursor/OpenClaw 裡用自然語言操作鏈上，才需要安裝 |

也就是說：**網站**和 **Agent Skills** 是兩條線——網站用 Open API 就夠了；Skills 是給「你對 AI 下指令」用的，按需接入。

---

## 三、是否需要接入 OnchainOS Skills？

### 建議：**依使用場景決定**

| 情境 | 建議 |
|------|------|
| **只做「鏈上資產總覽網站」** | 不接 Skills。後端已用 OKX Open API，無需再裝 Skills。 |
| **希望用 Cursor/OpenClaw 下自然語言指令**（例如：「幫我查這個地址」「構建一筆 swap」「查某鏈 24h 代幣排名」） | **接入 Skills（或 MCP）**，讓 Agent 能呼叫 OnchainOS。 |

接入方式二選一即可：

- **方式 A：Skills（推薦）**  
  `npx skills add okx/onchainos-skills`  
  會裝到 **專案內** `.cursor/skills/`（或加 `-g` 裝到 `~/.cursor/skills/`）。
- **方式 B：MCP Server**  
  在 Cursor/OpenClaw 裡新增 MCP，URL：`https://web3.okx.com/api/v1/onchainos-mcp`，Header：`OK-ACCESS-KEY: "你的 okx-api-key"`。

---

## 四、接入風險與環境獨立

### 1. 風險概覽

| 風險 | 說明 | 建議 |
|------|------|------|
| **API Key 外流** | Skills/MCP 需 OKX API Key；若寫進設定檔並提交到 Git，或截圖、貼到聊天，會外流。 | Key 只放在本機環境變數或 Cursor「僅本機」設定；**.env 已進 .gitignore**；絕不提交、不截圖、不貼到日誌/聊天。 |
| **誤操作鏈上** | Agent 可代為「構建/廣播交易」，若權限過大或指令不清，可能發錯交易。 | 在 OKX 後台限制 API 權限（僅查詢/僅部分鏈等）；下交易類指令前自己確認再執行。 |
| **依賴與版本** | `npx skills add` 會拉取 okx/onchainos-skills 的依賴，若裝在**專案內**，會多一層 Skill 相關檔案。 | 見下方「環境獨立」；可選 `-g` 裝到全域，與本專案 node_modules 完全分開。 |

### 2. 環境獨立

| 安裝方式 | 安裝位置 | 與本專案關係 |
|----------|----------|--------------|
| **專案內**（預設） | `HanGit_OnchainBalanceTrack/.cursor/skills/` | 僅 Cursor 讀取；**不影響** `backend/node_modules`、`frontend/node_modules`，也不影響網站執行。 |
| **全域**（`-g`） | `~/.cursor/skills/` | 與本專案目錄完全分離；所有 Cursor 專案共用該 Skill。 |

**建議**：

- 若只在本專案用 Cursor 玩 OnchainOS：可專案內安裝（預設），並把 **`.cursor/skills/`** 或 **`.cursor/`** 加入 `.gitignore`，避免把 Skill 設定或可能含路徑的檔案提交出去。
- 若希望「任何專案都能對 Agent 下 OnchainOS 指令」：用 `npx skills add okx/onchainos-skills -g`，環境與本專案完全獨立。

本專案**後端 / 前端的依賴與執行環境**與是否安裝 Skills **無關**，不會被 Skills 污染。

---

## 五、若決定接入：建議步驟（Skills 方式）

1. **確認 .env 安全**  
   已具備 `.env` 且已加入 `.gitignore`；OKX Key 只放在 `.env`，不寫進程式或 Skill 設定檔。

2. **安裝 OnchainOS Skills**（在專案根目錄執行）  
   - **互動安裝**（可勾選要裝的 Skills）：  
     ```bash
     npx skills add okx/onchainos-skills
     ```  
     出現「Select skills to install」時用 **空格** 勾選、**Enter** 確認。  
   - **不互動、一次全裝**：  
     ```bash
     npx skills add okx/onchainos-skills -y
     ```  
   - **裝到全域**（與本專案分離）：  
     ```bash
     npx skills add okx/onchainos-skills -y -g
     ```

3. **依安裝流程綁定 Key**  
   安裝過程中若要求填 OKX API Key，請用 **環境變數**（例如從 `.env` 讀）或 Cursor 的「僅本機」設定，**不要**在對話或設定檔裡貼明碼。

4. **重啟 Cursor（或 OpenClaw）**  
   安裝完成後依提示重啟客戶端，Skills 才會生效。

5. **（已做）忽略 Cursor 本機設定**  
   專案 `.gitignore` 已包含 `.cursor/`，Skills 設定不會被提交。

---

## 六、簡表總結

| 項目 | 結論 |
|------|------|
| **虛擬環境** | Node 專案不需額外虛擬環境；依賴已由 backend/frontend 的 node_modules 隔離。 |
| **是否需要 Skills** | 僅做網站：不需要。要在 Cursor/OpenClaw 用自然語言操作鏈上：需要。 |
| **接入風險** | 主要為 API Key 外流與誤操作；Key 僅環境變數/本機設定、不提交、不截圖。 |
| **環境獨立** | Skills 裝在 `.cursor/skills/` 或 `~/.cursor/skills/`，與本專案 node_modules 及網站執行環境分離。 |

若你願意，我可以再幫你：把 `.cursor/` 加入專案 `.gitignore`，並在專案根目錄執行 `npx skills add okx/onchainos-skills` 完成安裝（不含在對話中填寫任何 Key）。
