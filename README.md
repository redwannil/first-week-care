# 照顧第一週｜台灣出院照顧工具
給第一次接手照顧的家屬。從「離院前、回家第一晚、回診前、回診後」選現在用得到的工具。

專案目錄：`cards/` 是工具頁與可編輯文字，`print/` 是 A4 紙本與產生程式，`assets/` 是插畫，`tests/` 是檢查程式，`dev/` 是開發者材料。

**[照顧第一週：四階段工具入口](https://telemed.tw/tools/first-week-care)** · [入口頁原始檔](cards/first-week-care.html)

- [照顧第一週 A4 工具入口卡](print/first-week-guide.pdf)・[可編輯產生程式](print/build-first-week-guide.py)，紙本可掃碼開啟工具。
- [出院前 60 秒](https://telemed.tw/tools/discharge-60)・[不在院內，先對齊提問](https://telemed.tw/tools/discharge-60#remote-questions)・[代問回覆空白範本](https://telemed.tw/tools/discharge-60#remote-reply)
- [出院接送分工卡](https://telemed.tw/tools/discharge-ride)・[可編輯原始檔](cards/discharge-ride.html)
- [回家第一晚 A4 交接單](print/first-night-handoff.pdf)・[可編輯文字](cards/first-night.md)・[下載純文字空白版](https://telemed.tw/tools/first-night-handoff.txt)（[原檔](cards/first-night-handoff.txt)）・[手機可複製模板](https://telemed.tw/tools/handoff-example#copy-handoff)
- [第一次回診準備卡](https://telemed.tw/tools/first-follow-up)・[在家觀察三行範本](https://telemed.tw/tools/first-follow-up#home-note)・[回診後可複製的交接模板](https://telemed.tw/tools/first-follow-up#after-visit)
- [從出院到回診後的照顧交接示範](https://telemed.tw/tools/handoff-example)・[可編輯原始檔](cards/handoff-example.html)
- [照顧後援卡：請親友接一件事](https://telemed.tw/tools/caregiver-backup)・[可編輯原始檔](cards/caregiver-backup.html)・[還沒人接手時，直接開分工邀請](https://telemed.tw/tools/caregiver-backup#help-relay)・[休息交班邀請](https://telemed.tw/tools/caregiver-backup#rest-shift)：確認一段時間、能接的事與交回時間。・[本週後援安排表 A4](https://telemed.tw/tools/caregiver-week-plan.pdf)（[PDF 原檔](print/caregiver-week-plan.pdf)／[產生程式](print/build-caregiver-week-plan.py)）：七個分工空格，未答應先記待確認。 [兩列虛構填寫示範](https://telemed.tw/tools/caregiver-backup#week-plan-example)區分已確認、未回覆與改時間。

**[出院前 60 秒｜大字逐題看](https://telemed.tw/tools/discharge-60#ask-1)**：在病房想把問題拿給醫護看，可以從第一題開始，或在[五題總覽](https://telemed.tw/tools/discharge-60)點任一題的「放大」。例如只想問假日要找誰，直接開[第 4 題](https://telemed.tw/tools/discharge-60#ask-4)。用「上一題」「下一題」切換，「看全部」回到原卡。複製與列印仍包含全部五題和 119 提醒。

**[出院五問｜離線大字卡](https://telemed.tw/tools/discharge-cards.pdf)**（[PDF 原檔](print/discharge-cards.pdf)／[產生程式](print/build-discharge-cards.py)）：先把 PDF 存到手機，病房裡沒有網路也能翻閱。每頁一題，點上方「離院前、第一晚、用藥、聯絡、支援」可跳題；若閱讀器不支援頁內連結，直接翻頁即可。每頁都保留 119 提醒。需要一張 A4 寫筆記時，請列印[原提問頁](https://telemed.tw/tools/discharge-60)，不是這份五頁 PDF。

內容沿用原卡的問題和[消防署 119](https://www.nfa.gov.tw/cht/?code=list&ids=66)提醒，用藥背景參考[臺大醫院出院處方用藥紀錄單說明](https://epaper.ntuh.gov.tw/health/202011/health_4.html)。不提供個別醫療判斷。執行 `python print/build-discharge-cards.py` 重建（Python 3.10+、fontTools、ReportLab 4，`--fonts` 指向 Noto Sans CJK 的 Regular 與 Bold TTC 目錄）。PDF 內嵌 Noto Sans CJK TC 的字形子集（© 2014–2021 Adobe，[SIL OFL 1.1](https://openfontlicense.org/open-font-license-official-text/)）。執行 `python tests/check-discharge-cards.py`（pypdf）核對五題、書籤、內部連結與緊急提醒。修改網頁題目時，請一併調整斷行、重建 PDF 並檢查每一頁。

若複製按鈕沒出現或貼上後是空白，點「看全部」回到[五題總覽](https://telemed.tw/tools/discharge-60#all-questions)，展開「手動複製全部五題」，在文字框全選並複製。即使原本只開了第 4 題，文字框仍有完整五題和 119 提醒。

大字版與原卡共用一份問題，不記錄答案，不需 JavaScript 即可切換。舊瀏覽器若不支援 CSS `:has()`，其他題仍會留在畫面上。執行 `node tests/check-journey.mjs` 檢查五題連結和紙本欄位，`node tests/check-card-controls.mjs` 模擬完整複製與列印按鈕；不代表已在實體手機或印表機測過。

**[假日聯絡小抄](https://telemed.tw/tools/handoff-example#holiday-contact)**：分開記院方交代的假日聯絡方式與一般門診時段。可照著問窗口、未接通時的備案、掛號截止時間與報到地點。只提供空白文字，不代查或保證開診；測試：`node tests/check-holiday-contact.mjs`。

查核來源（2027-01-01）：[健保署院所查詢](https://www.nhi.gov.tw/ch/np-2926-1.html)、[新竹縣衛生局查詢提醒](https://www.hcshb.gov.tw/News_Content.aspx?n=78&s=89505)、[消防署 119](https://www.nfa.gov.tw/cht/?code=list&ids=66)。衛生局提醒先致電確認；查詢系統若維護，仍可用小抄電洽。各院聯絡方式以自己的出院說明為準。

**[出院後的假日聯絡卡｜一張 A4 剪成兩份](https://telemed.tw/tools/holiday-contact.pdf)**（[空白 PDF](print/holiday-contact.pdf)／[可編輯原稿](print/build-holiday-contact.py)）：一份家中留存、一份交給接手人。兩張都記最後確認時間、院方窗口、接聽時段與沒人接時的做法。未確認的電話留白，另記誰再問、何時問。每次變更請更新兩份；只公開分享空白卡。兩個 QR Code 都只含公開小抄網址。這是獨立單張，不改動三頁紙本包。參考：[臺大醫院出院準備服務](https://www.ntuh.gov.tw/nurse/Fpage.action?fid=5480)、[消防署 119](https://www.nfa.gov.tw/cht/?code=list&ids=66)。

重建：`python print/build-holiday-contact.py`（Python 3.9+、PyMuPDF、fontTools、ReportLab、Noto Sans CJK TC，字型路徑可用 `--font` 指定）。檢查：`python tests/check-holiday-print.py`（另需 Pillow、libzbar）。分別檢查兩半的文字、手寫空間、連結及 QR 灰階與縮印黑白辨識；不代表實體列印或手機實測。

[假日代問練習](https://telemed.tw/tools/try-first-week#holiday-trial)：門診時段確認了，出院後假日找誰還沒問到。試著在第一晚交接保留問題、誰再問和時間，別把門診填進聯絡欄。

**[收到邀請怎麼回？](https://telemed.tw/tools/caregiver-backup#handoff-reply)** 可選確認接手、另約時間或婉拒。只回「收到」不代表答應；時間變更要雙方確認。執行 `node tests/check-caregiver-backup.mjs` 可檢查四則邀請與三則回覆的複製、手動選取和頁內跳轉。

**[一則備忘錄，從出院用到回診](https://telemed.tw/tools/first-week-care#week-note)**：一次複製離院代問、第一晚交接、回診前觀察、回診後交接四段空白文字，貼到自己的私人備忘錄接著記；也可[下載 TXT](https://telemed.tw/tools/first-week-note.txt)（[可編輯原稿](cards/first-week-note.txt)）。本站不保存筆記，這不是隨身夾的備份檔。請勿公開填好的內容。

**原型｜[照顧隨身夾](cards/care-log.html)**：把出院到第一次回診的提問和紀錄合成一頁，內容存在使用者自己的瀏覽器。[試用網址](https://redwannil.github.io/first-week-care/cards/care-log.html)。用 `node tests/check-care-log.mjs` 檢查。另可執行 `node tests/check-care-log-restore.mjs`，用虛構資料模擬跨瀏覽器儲存區的 JSON 匯出、還原、重新載入，以及無法讀檔、無法儲存或取消覆蓋。這不是實體手機或 Google Drive 測試。 另有 `node tests/check-care-log-drive.mjs` 使用虛構 Drive 回應，區分本機寫入被拒絕和 JSON 成功但閱讀文件失敗；確認保留還原資料連結。不是實際 Drive 帳號測試。 [搬移前的備份檢查](https://telemed.tw/tools/try-first-week#backup-trial)：舊紀錄保留；[原本在 LINE 裡填過？](https://telemed.tw/tools/try-first-week#line-backup)先在原頁確認備份，再外開。兩個空白瀏覽器設定檔用虛構資料測試，不上傳備份；Telemed.tw 新版尚未上線。可選擇連結使用者自己的 Google Drive：在檔案裡填入 `GOOGLE_CLIENT_ID` 才會出現，並在 Google Cloud 把頁面的完整網址登記為「已授權的重新導向 URI」。

**還原練習資料：** [虛構測試 JSON](tests/fixtures/care-log-fictional.json) ／ [下載與預期結果](https://telemed.tw/tools/try-first-week#backup-sample)。只在全新、空白的瀏覽器設定檔使用；不需 Google Drive，不要覆蓋任何既有紀錄。原始測試檔為虛構文字，CC BY 4.0。 [手機志工五分鐘測試](https://telemed.tw/tools/try-first-week#line-transfer-trial) 分別回報 LINE 匯出、外部瀏覽器匯入與重載；公開練習檔只是匯入控制組，不能當作 LINE 匯出通過。

**備份檔格式有誤？** [處理方式](https://telemed.tw/tools/try-first-week#backup-invalid)：保留原檔；已知欄位、觀察、草稿格式損壞時整份拒絕，不會靜默遺漏資料。還原無法讀取的舊紀錄也需明確確認。虛構資料模擬測試已涵蓋；不代表實體手機選檔通過。

**[可複製公開介紹與連結](https://telemed.tw/tools/first-week-care#share-intro)**：手機可用 LINE 選擇分享對象，或複製固定公開文字。依 [LINE 官方 URL scheme 說明](https://developers.line.biz/en/docs/line-login/using-line-url-scheme/#sending-text-messages)，僅傳公開介紹；不使用使用者紀錄或網址參數。實體手機 LINE 尚未驗證。 電腦可展開同區 QR，固定指向分享區；重製或驗證內嵌 QR：`python assets/build-share-qr.py --check cards/first-week-care.html`（需 ReportLab）。

**[找回同一則筆記](https://telemed.tw/tools/try-first-week#note-trial)**：開一則新的私人備忘錄，只貼一次空白範本。第 01 段留虛構記號，離開後再從備忘錄找回，續填第 04 段，確認第 02 段的同名欄位沒被改到。只回報第一個卡點，不附筆記、截圖或檔案。執行 `node tests/check-note-trial.mjs` 可檢查指引與欄位是否相符，並用虛構文字區分填對、誤填與漏記；不代表已在手機實測。

**想幫忙試用？** [三分鐘找出交接模板的第一個卡點，也可從出院試到回診後交接](https://telemed.tw/tools/try-first-week)・[試用清單原始檔](cards/try-first-week.html)。也可以[用手機從 LINE 選一張交接模板，試跳轉和複製](https://telemed.tw/tools/try-first-week#line-check)，或[直接試接送改時間的訊息](https://telemed.tw/tools/try-first-week#line-pickup)、[試代問接到第一晚](https://telemed.tw/tools/try-first-week#remote-trial)，只用空白範本和虛構練習。

歡迎在 Issues 告訴我們哪個字不好懂、哪格用不上、哪個連結失效；也可提交 Pull Request。
請使用虛構例子。不要附姓名、手術日期、病歷、住院資訊或任何可識別的照片。
工具只幫忙整理問題與記錄，不是醫囑，不代替醫護團隊的說明。

新增的用藥提問及緊急求助提醒參考：[臺大醫院出院用藥紀錄說明](https://epaper.ntuh.gov.tw/health/202011/health_4.html)、[內政部消防署 119](https://www.nfa.gov.tw/cht/?code=list&ids=66)。

**開發者實作**：[TW Core 血壓 Observation 結構快篩](https://telemed.tw/dev/fhir-bp-smoke)・[本機跑測試](dev/twcore-bp/)。開發者材料另放在 dev，不混在照顧卡中。

## 改了頁面？先重跑公開連結檢查

使用有內建 fetch 的 Node.js（建議 Node.js 22 以上），從 repo 根目錄執行：

```sh
node tests/check-journey.mjs
```

程式只用 GET 讀 Telemed.tw 已公開的照顧頁面，確認交接入口及段落、PDF、插畫與分享預覽圖都可開啟。不需要帳號或額外套件，也不讀取病人資料；不檢查實體列印、手機 LINE 或剪貼簿互動。改的是閱讀或複製體驗，請另外走一次上方試用清單。

四段空白筆記：修改單張範本時，同步更新 `cards/first-week-note.txt` 及入口頁的唯讀文字。執行 `node tests/check-hub-share.mjs` 核對四段與單張一致，並模擬複製成功、被拒及無剪貼簿時展開手動選取。正式站連結檢查也會核對下載檔及各段文字。

第一晚交接可用 `node tests/check-first-night-copy.mjs` 檢查自動複製與手動選取，並比對九行模板。

回診後交接另有本機測試：`node tests/check-follow-up-copy.mjs`。模擬自動複製成功、被拒絕、未提供剪貼簿與主動選取，並確認四行文字不變；不等於手機 LINE 實測。

## 一次列印三張紙本

[三張 A4 紙本包](https://telemed.tw/tools/first-week-print-pack.pdf)（[原檔](print/first-week-print-pack.pdf)）包含入口卡、第一晚交接單、本週後援安排表；各頁仍保留原版空白內容及原有連結。可按需要選頁列印。用 `python print/build-first-week-print-pack.py` 重製，`python print/build-first-week-print-pack.py --check` 檢查頁面順序、尺寸、文字、渲染與連結（需 PyMuPDF）。

家中沒有印表機時，可參考[超商列印方式](https://telemed.tw/tools/first-week-care#store-print)，只上傳公開空白 PDF；如僅需一張，直接下載單張原檔。本站不代為上傳或產生代碼。

可用 `python tests/check-print-qr.py`（PyMuPDF、Pillow、系統 libzbar；Debian／Ubuntu 套件 libzbar0）驗證入口卡及紙本包第一頁在 150、300 dpi 灰階及 90% 縮小黑白點陣模擬下仍解碼為正確入口。這不是實際印表機或手機測試；實體測試請用[一張黑白紙試 QR](https://telemed.tw/tools/try-first-week#print-trial)。

## 重做 A4 工具入口卡

安裝 PyMuPDF、fontTools 與 ReportLab，以 Noto Sans CJK TC 字型執行：

```sh
python print/build-first-week-guide.py --font /path/to/NotoSansCJK-Regular.ttc
```

輸出 `print/first-week-guide.pdf`。卡片只列工具入口，不要求填寫姓名或照護資料。

回家第一晚 A4 交接單用 `print/build-first-night-handoff.py` 重做，參數相同，輸出 `print/first-night-handoff.pdf`。本週後援安排表用 `python print/build-caregiver-week-plan.py --font /path/to/NotoSansCJK-Regular.ttc` 重做。 用 `python tests/check-caregiver-week-plan.py` 驗證單頁 A4、七格與頁底可點擊的休息交班網址；不等於實體手機或列印測試。

## 插畫
[藍色資料夾三格插畫](assets/first-week-handoff-v1.webp)是 AI 輔助生成的虛構情境，未使用實際病人資料；可讀文字和步驟保留在 HTML。就本專案持有的權利，插畫依下方的 CC BY 4.0 條件提供。

[照顧第一週分享預覽圖](assets/first-week-share-v1.jpg)為 AI 輔助生成，延續藍色資料夾的交接意象；圖中人物不是實際使用者。預覽圖以外的工具名稱、步驟和可列印表單仍可正常閱讀，不必載入圖片。

## 想轉發或改成自己的版本？

[轉發、列印及署名範例](https://telemed.tw/tools/first-week-care#reuse) 有可直接分享的 A4 入口卡，以及改編時怎麼標示來源。公開分享請只放空白版。 [回報工具取用或改編](https://github.com/redwannil/first-week-care/issues/new?template=tool-reuse.md)時，只需說哪份工具、做到哪一步；請勿上傳填過的表單。 若是受邀試用，也可以私訊邀請人回報「工具｜做到哪一步｜第一個卡點（沒有就寫無）」，不用公開。

## 授權
網頁原始碼（HTML、CSS、JavaScript）採 [MIT](LICENSE)；原創文字、可編輯表單和空白 PDF 採 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.zh-hant)，請署名「Telemed.tw／redwannil」。外部引用與連結不在此授權範圍內。
