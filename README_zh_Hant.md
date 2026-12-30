# CityU Past Papers

用科目編號、科目名稱或 JUPAS 編號，查城大科目有哪些年份的歷屆試卷。這是一個網頁，Windows、macOS、Linux、Android 和 iOS 的瀏覽器都能用，不用安裝任何東西。

網上的版本只供搜尋。[在自己的電腦執行](#在自己的電腦執行)時，按一個年份會在你的瀏覽器打開圖書館的清單，由你自己登入和儲存試卷，儲存後的檔案會自動改成完整的名稱。

[English](README.md) · **繁體中文**

## 使用

1. 輸入科目編號、科目名稱裏的字，或者 JUPAS 編號，例如 `MA1200`、`calculus` 或 `JS1204`。搜尋框下面會列出符合的科目，以及試卷的年份。現時課程沒有的科目只會顯示編號。
   - 按 Enter 或按一下其中一行，就會搜尋。`MA12` 會找出所有以 MA12 開頭的科目，`*` 代表所有科目。
   - 按 Tab 會補上灰色的編號，然後可以繼續輸入下一個。用方向鍵可以選另一行。
   - JUPAS 編號會列出該課程四年的所有科目，有試卷的排在前面。
2. 頁面會顯示哪些年份有試卷。在闊螢幕上，多個科目會合成一張表，把指標移到記號上就會顯示年份。

搜尋結果可以加入書籤，也可以把網址傳給別人，網址結尾會像 `?courses=MA1200,CS2115`。

## 在自己的電腦執行

> [!WARNING]
> 圖書館的[使用條款](https://www.cityu.edu.hk/lib/eres/eres_use_restriction.htm)禁止有系統或過量下載，不論用人手還是程式，圖書館也可以暫停你的遠端存取。這裏沒有任何延遲或設定可以令大量下載變成允許。只下載你需要的試卷，不肯定就先問圖書館。

Windows、macOS 和 Linux 都可以用。需要 [Deno](https://deno.com) 2.5 或以上，或者 [Node.js](https://nodejs.org) 22 或以上，瀏覽器不限。

1. 安裝 Deno。

   Windows（PowerShell）：

   ```powershell
   irm https://deno.land/install.ps1 | iex
   ```

   macOS 和 Linux：

   ```sh
   curl -fsSL https://deno.land/install.sh | sh
   ```

2. 用 [Git](https://git-scm.com) 下載這個專案，或者在 GitHub 按 **Code** 再按 **Download ZIP**：

   ```sh
   git clone https://github.com/ShingWong08/cityu-past-paper.git
   ```

3. 在專案資料夾執行：

   ```sh
   deno task start
   ```

   用 Node.js 的話，改為執行 `node local.mjs`。

頁面會在 <http://localhost/>（port 80）打開。同一個區域網絡的其他裝置可以打開啟動時顯示的網址（例如 `http://10.0.0.100/`）。使用 port 80 可能需要允許 Windows 防火牆在私人網絡連線（macOS 和 Linux 可能需要用 `sudo`）。

下載試卷的方法：

1. 按一個年份，圖書館的清單會在新分頁打開；瀏覽器支援的話，會直接去到該科目。需要登入時，城大會要求你登入。
2. 打開試卷，像平時一樣儲存到下載資料夾。
3. 程式會在一秒左右把它改名，例如 `LW2903-2526A.pdf` 改成 `LW2903 2025-2026 Semester A Exam Question.pdf`。回到頁面時，該年份會變成深藍色，這項記錄只存在你自己的瀏覽器。

登入和下載都由你自己的瀏覽器進行。程式不會連接圖書館，也不會接觸密碼或 cookie。用 Deno 執行時，它也不獲准這樣做：`deno task start` 只給它 port 80，沒有其他網絡權限。

程式只會改名稱格式和圖書館試卷相同、而且科目在目錄內的 PDF，包括啟動之前已經在資料夾內的。它不會覆蓋任何檔案，重複下載的那一份會保留原名。同一學期有兩份試卷，或者不知道學期時，圖書館原本的名稱會留在最後的括號內。

如果瀏覽器不是儲存到個人資料夾內的 `Downloads`，啟動前要先設定 `DOWNLOADS`。PowerShell：

```powershell
$env:DOWNLOADS = "D:\Papers"; deno task start
```

macOS 和 Linux：

```sh
DOWNLOADS=~/Papers deno task start
```

只有區域網絡的裝置可以打開這個頁面。連結在這些裝置上也可以用，但只有執行程式的電腦會改檔名。在終端機按 Ctrl+C 就會結束。

## 發佈到 GitHub Pages

1. 把這個資料夾推送到 GitHub repository 的 `main` 分支。
2. 在 repository 打開 **Settings** 裏的 **Pages**，把 **Source** 設為 **GitHub Actions**。
3. 打開 **Actions**，選 **Publish**，按 **Run workflow**。完成後會顯示網址。

只會發佈 `page` 資料夾。之後每次推送都會重新發佈。想在自己的電腦上看，直接打開 `page/index.html` 就可以。

## 更新資料

圖書館目錄不准其他網站的網頁讀取，所以網頁用的是一份副本，即 `page/catalogue.js`。頁面頂部會顯示副本的日期。

網頁發佈之後，GitHub 會在每月 1 日、11 日和 21 日檢查目錄。圖書館有新試卷時，頁面頂部會出現 **New papers**，按一下就會列出來。在自己的電腦執行時，要先 `git pull`。檢查只讀取公開目錄，不用登入。檢查失敗時，GitHub 會電郵通知你，頁面維持不變。

每次檢查都會在 repository 留下一個 commit，所以推送自己的改動之前，要先執行 `git pull`。

想自己更新，可以用 [Node.js](https://nodejs.org) 20 或以上執行：

```sh
node update.mjs
```

## JUPAS 編號

`page/programmes.js` 有城大全部 60 個 JUPAS 課程的科目。資料來自 2026/27 年度的 Undergraduate Catalogue，而 JS1204、JS1205 和 JS1218 則來自學系自己的網頁。每個課程的來源網址都列在 `sources`。這個檔案不會自動更新。

- 入學後才選主修的課程，例如 JS1070 和 JS1217，會列出所有可選主修的科目。
- JS1063 是新課程，目錄還未收錄，所以只有課程單張提到的核心科目。單張只有科目名稱，沒有編號，編號是按相同名稱從 JS1061 和 JS1204 找出來的。
- 不包括 Gateway Education 選修科，因為學生可以在全校的科目中選擇。
- 較早入學的學生，課程可能不同。

## 檔案

| 檔案                                                | 用途                                                                                                                                                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `page/index.html`、`page/home.css`、`page/home.js`  | 首頁，內建 Liquid Glass 搜尋框，輸入或選擇後會跳轉到 `search.html`。                                                                                                                       |
| `page/glass.js`                                     | 首頁的 WebGL2 Liquid Glass 引擎，取自 [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass)（MIT）；不支援 WebGL2 時會自動改用毛玻璃 CSS。                                        |
| `page/theme.js`                                     | 切換及保存兩個頁面的淺色／深色主題。                                                                                                                                                       |
| `page/search.html`、`page/style.css`、`page/app.js` | 科目搜尋頁。 |
| `local.mjs`、`deno.json` | 在自己電腦執行的版本：提供 `page` 的網頁，加上 `local` 的部分，並為你儲存的試卷改名。 |
| `local/` | 只在自己電腦上加入的部分：`papers.js` 把年份變成連結，`panel.html` 說明下載方法。不會發佈到網上。 |
| `page/motion.js`                                    | `index.html` 與 `search.html` 共用的按鈕動畫與頁面過場。彈簧數值和構思來自 [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass)（MIT）。系統開啟「減少動態效果」時，動畫會停用。 |
| `page/catalogue.js`                                 | 每個科目有哪些年份的試卷，由 `update.mjs` 產生。                                                                                                                                           |
| `page/programmes.js`                                | JUPAS 課程和它們的科目。                                                                                                                                                                   |
| `update.mjs`                                        | 讀取圖書館的 Primo 目錄，並記下新增的試卷。                                                                                                                                                |
| `.github/workflows/pages.yml`                       | 發佈網頁，並且每 10 日檢查有沒有新試卷。                                                                                                                                                   |

## 注意

這不是城大的官方網站。試卷屬於香港城市大學，只存放在圖書館網站，供該校學生和教職員使用。請只用來溫習，不要上載到任何地方。圖書館電子資源的[使用條款](https://www.cityu.edu.hk/lib/eres/eres_use_restriction.htm)禁止有系統或過量下載，不論用人手還是程式，所以只下載你需要的試卷。

頁面的設計採用 [Hallmark](https://github.com/Nutlope/hallmark)（MIT 授權）的 Atelier 主題。字型全部來自 Google Fonts：標題用 Newsreader，內文用 Google Sans Flex，按鈕用 Poppins，搜尋框用 Hanken Grotesk，科目編號和學年用 Google Sans Code。

## 授權

[MIT](LICENSE)。授權只涵蓋這些程式碼，不包括試卷。第三方開源授權聲明（Liquid Glass UI、Hallmark 及 Google Fonts）見 [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)。
