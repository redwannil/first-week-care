# TW Core 1.0.0 血壓 Observation 結構快篩

這是設備接入前可用的最小範例，沒有讀取任何設備或病人資料。兩筆 JSON 都是合成的，一筆含兩個組件，另一筆只刻意刪掉舒張壓組件。用 Node.js 執行，不需安裝套件；本次用 v24.22.3。

```sh
node dev/twcore-bp/check.mjs
```

本次實際輸出：

```text
PASS complete.json
EXPECTED REJECTION missing-diastolic.json: expected exactly one LOINC 8462-4, found 0
```

第二行是預期結果，表示快篩有抓到缺漏；若結果不符，程式會以非零狀態結束。

如要對照上游，可自行從[衛福部版本固定的血壓 Profile](https://twcore.mohw.gov.tw/ig/twcore/1.0.0/StructureDefinition-Observation-bloodPressure-twcore.json)下載 JSON，再跑 `node dev/twcore-bp/check.mjs profile.json`。本次也跑過這一步，額外得到 `PASS selected constraints match TW Core 1.0.0`。上游檔案沒有複製到此 repo。

這段測試只比對選定的組件與代碼，快篩本身不執行完整 FHIR Validator，也不解析參照、術語或缺值表示法，不驗證設備或判讀血壓。不應上傳實際個資。原創程式採根目錄的 MIT 授權，說明及原創合成資料採 CC BY 4.0。

另見 [HL7 Validator 重跑與實測指引](validator.md)，以及 [報告檢查程式](check-validator-report.mjs)。

再看[舒張壓沒值的四案例對照](absence.md)，可重現只留代碼為什麼觸發 `vs-3`。

[Telemed.tw 實作說明](https://telemed.tw/dev/fhir-bp-smoke) · [公開回報](https://github.com/redwannil/first-week-care/issues)
