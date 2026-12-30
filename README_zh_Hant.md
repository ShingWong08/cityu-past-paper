# CityU Past Papers

用科目編號、科目名稱或 JUPAS 編號，查城大科目有哪些年份的歷屆試卷，並直接下載。這是一個網頁，Windows、macOS、Linux、Android 和 iOS 的瀏覽器都能用，不用安裝任何東西。任何人都可以搜尋；下載則需要一個轉送程式，可以用自己的，也可以用網站主人分享的。

在電腦上也可以[自己執行](#在自己的電腦執行)：直接用 CityU 帳戶登入，不用轉送程式，也不用 cookie。

[English](README.md) · **繁體中文**

## 使用

1. 輸入科目編號、科目名稱裏的字，或者 JUPAS 編號，例如 `MA1200`、`calculus` 或 `JS1204`。搜尋框下面會列出符合的科目，以及試卷的年份。現時課程沒有的科目只會顯示編號。
   - 按 Enter 或按一下其中一行，就會搜尋。`MA12` 會找出所有以 MA12 開頭的科目，`*` 代表所有科目。
   - 按 Tab 會補上灰色的編號，然後可以繼續輸入下一個。用方向鍵可以選另一行。
   - JUPAS 編號會列出該課程四年的所有科目，有試卷的排在前面。
2. 勾選想要的年份、整個科目，或者用最上面的方格全選。搜尋其他科目時，已勾選的會保留。
3. 按 **Download**。只有一份試卷時會存成 PDF，多份會存成 ZIP，每個科目一個資料夾，檔名像 `LW2903 2025-2026 Semester A Exam Question.pdf`。顯示 Saved 之前不要關閉頁面。未能下載的試卷會列出來。

每次最多下載 300 個年份。已儲存的年份會自動取消勾選，所以下載失敗或 cookie 中途過期時，再按一次 Download 就會下載餘下的。

下載過的年份會變成深藍色，這項記錄只存在你自己的瀏覽器。

搜尋結果可以加入書籤，也可以把網址傳給別人，網址結尾會像 `?courses=MA1200,CS2115`。

## 在自己的電腦執行

Windows、macOS 和 Linux 都可以用。需要 [Deno](https://deno.com) 2.5 或以上，或者 [Node.js](https://nodejs.org) 22 或以上；登入另需 Chrome 或 Edge（macOS 和 Linux 也可以用 Brave 或 Chromium）。

1. 安裝 Deno。

   Windows（PowerShell）：

   ```powershell
   irm https://deno.land/install.ps1 | iex
   ```

   macOS 和 Linux：

   ```sh
   curl -fsSL https://deno.land/install.sh | sh
   ```

2. 用 `git clone` 下載這個專案，或者在 GitHub 按 **Code** 再按 **Download ZIP**。
3. 在專案資料夾執行：

   ```sh
   deno task start
   ```

   用 Node.js 的話，改為執行 `node local.mjs`。

頁面會在 <http://localhost/>（port 80）打開。同一個區域網絡的其他裝置可以打開啟動時顯示的網址（例如 `http://10.0.0.100/`）。使用 port 80 可能需要允許 Windows 防火牆在私人網絡連線（macOS 和 Linux 可能需要用 `sudo`）。

在執行伺服器的電腦上按 **Sign in**，再按 **Sign in at CityU**，城大官方登入頁會在新視窗打開。登入後視窗會自動關閉。區域網絡的其他裝置可以直接搜尋，或貼上圖書館 cookie 下載。然後勾選想要的試卷，按 **Download**。

程式不會接觸你的密碼，只會取得圖書館的 cookie，並存在你的瀏覽器；登入視窗的資料用完就會刪除。只有區域網絡的裝置可以打開這個頁面。在終端機按 Ctrl+C 就會結束。

## 登入後下載

瀏覽器不准網頁讀取圖書館的試卷，也不准代它傳送 cookie，所以由 [Cloudflare Workers](https://workers.cloudflare.com) 上的一個小程式代勞，即轉送程式。頁面的 **Sign in** 有兩個選項：

- **Shared relay**：由網站主人提供，你只需向對方取得密碼。網站主人設定後才會出現。
- **My own relay**：在你自己的 Cloudflare 帳戶執行，免費。按 **Deploy to Cloudflare**，登入 Cloudflare 和 GitHub，在要求填寫 `RELAY_PASSWORD` 時，自訂一個 12 個字元或以上、由英文字母和數字組成的密碼。不要用你的 CityU 密碼。完成後把轉送程式的網址（`https://….workers.dev`）貼到頁面。沒有 GitHub 帳戶的話，可以自己建立一個 Worker，貼上 `relay/worker.js` 的內容，再在設定中新增名為 `RELAY_PASSWORD` 的 Secret。

兩者都需要你的 **library cookie**：按連結登入圖書館，在該頁按 F12，打開 **Application**（Firefox 和 Safari 是 **Storage**）裏的 **Cookies**，複製 `ezproxy` 的值。手機沒有 F12，要先在電腦複製，再私下傳給自己。

每部裝置只需填一次密碼。cookie 過期後，頁面只會要求新的 cookie。

這些資料會留在你的瀏覽器，按 **Sign out** 就會刪除。

> [!WARNING]
> 任何人拿到這個 cookie，都可以用你的身分使用圖書館，而它會經過執行轉送程式的 Cloudflare 帳戶。這個程式不會儲存或記錄任何東西，也只讀取試卷，但使用 Shared relay 時，你只能相信網站主人沒有改動它。不放心就用自己的。

## 設定

`page/settings.js` 是網站主人可以更改的設定：

| 設定          | 用途                                                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `sharedRelay` | 你分享的轉送程式網址。留空的話，頁面只提供「自己的轉送程式」。                                                         |
| `repository`  | **Deploy to Cloudflare** 從哪個 repository 複製轉送程式。留空的話，在 GitHub Pages 上會自動找到。repository 必須公開。 |

任何人都可以看到這個檔案，所以不要把密碼或 cookie 寫進去。密碼只給你認識的人，並告訴他們登入會經過你的帳戶。想停止分享，在 Cloudflare 更改 `RELAY_PASSWORD` 就可以。

## 發佈到 GitHub Pages

1. 把這個資料夾推送到 GitHub repository 的 `main` 分支。
2. 在 repository 打開 **Settings** 裏的 **Pages**，把 **Source** 設為 **GitHub Actions**。
3. 打開 **Actions**，選 **Publish**，按 **Run workflow**。完成後會顯示網址。

之後每次推送都會重新發佈。想在自己的電腦上看，直接打開 `page/index.html` 就可以。

## 更新資料

圖書館目錄不准其他網站的網頁讀取，所以網頁用的是一份副本，即 `page/catalogue.js`。頁面頂部會顯示副本的日期。

網頁發佈之後，GitHub 會在每月 1 日、11 日和 21 日檢查目錄。圖書館有新試卷時，頁面頂部會出現 **New papers**：按一下就會列出來並自動勾選，再按 Download 就可以下載。檢查只讀取公開目錄，不用登入，所以不能自動下載試卷。檢查失敗時，GitHub 會電郵通知你，頁面維持不變。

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
| `page/search.html`、`page/style.css`、`page/app.js` | 科目搜尋與下載頁。                                                                                                                                                                         |
| `page/library.js`                                   | 經轉送程式讀取清單和試卷。                                                                                                                                                                 |
| `page/zip.js`                                       | 打包 ZIP，沒有使用任何套件。                                                                                                                                                               |
| `local.mjs`、`deno.json`                            | 在自己電腦執行的版本，可以用 CityU 帳戶登入。                                                                                                                                              |
| `page/motion.js`                                    | `index.html` 與 `search.html` 共用的按鈕動畫與頁面過場。彈簧數值和構思來自 [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass)（MIT）。系統開啟「減少動態效果」時，動畫會停用。 |
| `page/settings.js`                                  | 網站主人可以更改的設定。                                                                                                                                                                   |
| `relay/`                                            | 在 Cloudflare Workers 執行的轉送程式，部署按鈕會複製這個資料夾。不會和網頁一起發佈。                                                                                                       |
| `page/catalogue.js`                                 | 每個科目有哪些年份的試卷，由 `update.mjs` 產生。                                                                                                                                           |
| `page/programmes.js`                                | JUPAS 課程和它們的科目。                                                                                                                                                                   |
| `update.mjs`                                        | 讀取圖書館的 Primo 目錄，並記下新增的試卷。                                                                                                                                                |
| `.github/workflows/pages.yml`                       | 發佈網頁，並且每 10 日檢查有沒有新試卷。                                                                                                                                                   |

## 注意

這不是城大的官方網站。試卷屬於香港城市大學，只存放在圖書館網站，供該校學生和教職員使用。請只用來溫習，不要上載到任何地方。圖書館電子資源的[使用條款](https://www.cityu.edu.hk/lib/eres/eres_use_restriction.htm)禁止有系統或過量下載，不論用人手還是程式，所以只下載你需要的試卷。

頁面的設計採用 [Hallmark](https://github.com/Nutlope/hallmark)（MIT 授權）的 Atelier 主題。字型全部來自 Google Fonts：標題用 Newsreader，內文用 Google Sans Flex，按鈕用 Poppins，搜尋框用 Hanken Grotesk，科目編號和學年用 Google Sans Code。

## 授權

[MIT](LICENSE)。授權只涵蓋這些程式碼，不包括試卷。第三方開源授權聲明（Liquid Glass UI、Hallmark 及 Google Fonts）見 [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)。
