# 舒張壓沒值，不等於可以省略組件

這裡沿用 TW Core IG 1.0.0／FHIR R4 4.0.1 血壓 Observation 的合成資料。舒張壓組件本身是 **1..1**，數值是 **0..1**；規則 `vs-3` 要求組件裡有數值或缺值原因。此例用 `dataAbsentReason = unknown` 代表「原本預期有結果，但不知道結果」，不要把它當成所有缺值的預設代碼，也不要用 0 代替。

依據：[衛福部 TW Core 1.0.0 血壓 Profile 定義](https://twcore.mohw.gov.tw/ig/twcore/1.0.0/StructureDefinition-Observation-bloodPressure-twcore-definitions.html)及 [HL7 Data Absent Reason](https://hl7.org/fhir/R4/codesystem-data-absent-reason.html)。

## 實測對照

| 合成檔 | 原結構快篩 | HL7 Validator 錯誤／警告 |
| --- | --- | --- |
| `complete.json`：兩個組件、有值 | 無問題 | 0／4 |
| `missing-diastolic.json`：整個省略舒張壓組件 | 攔下 | 4／3，缺組件 |
| `diastolic-absent-no-reason.json`：保留組件，只剩代碼 | 無問題 | 1／3，`Observation.component[1]` 違反 `vs-3` |
| `diastolic-absent-explained.json`：保留組件與缺值原因 | 無問題 | 0／3 |

測試使用 HL7 Validator 7.0.2，遠端術語校驗關閉。本次兩個新增檔只改合成識別碼和舒張壓的數值／原因；未測任何設備或真實資料。快篩只看選定的結構，通過不代表資料符合完整 Profile。

## 重跑

使用[原驗證器筆記](validator.md)中的固定版本與套件設定，從 repo 根目錄照這個順序執行：

```sh
java -jar /path/to/validator_cli.jar \
  dev/twcore-bp/complete.json dev/twcore-bp/missing-diastolic.json \
  dev/twcore-bp/diastolic-absent-no-reason.json dev/twcore-bp/diastolic-absent-explained.json \
  -version 4.0.1 -ig /path/to/twcore-1.0.0.tgz \
  -profile https://twcore.mohw.gov.tw/ig/twcore/StructureDefinition/Observation-bloodPressure-twcore \
  -tx n/a -output absence-report.json
node dev/twcore-bp/check-absence-report.mjs absence-report.json
```

本次 CLI 仍返回 0，請看報告內的每筆 OperationOutcome。新的腳本針對這四筆資料，比對組件確實省略或原因真的缺漏，不替換原本兩筆用的檢查程式。原創程式採 MIT，文字與合成資料採 CC BY 4.0。
