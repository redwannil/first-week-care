# 用 HL7 Validator 重跑 TW Core 血壓範例

沿用同一組全合成 Observation，讓本機快篩與正式 Profile 規則能對照。不要拿正式病例試這份指令。

## 固定版本

- [HL7 FHIR Validator CLI 7.0.2](https://github.com/hapifhir/org.hl7.fhir.core/releases/tag/7.0.2)
- [衛福部 TW Core IG 1.0.0 package](https://twcore.mohw.gov.tw/ig/twcore/1.0.0/downloads.html)，FHIR R4 4.0.1
- 本次 Java 21.0.13.1，Linux amd64

把下載的 JAR 命名為 `validator_cli.jar`，衛福部套件命名為 `twcore-1.0.0.tgz`，放在不會提交到 Git 的目錄，以相應的實際檔案路徑替換下面的兩個參數。從 repo 根目錄執行：

```sh
java -jar /path/to/validator_cli.jar \
  dev/twcore-bp/complete.json dev/twcore-bp/missing-diastolic.json \
  -version 4.0.1 -ig /path/to/twcore-1.0.0.tgz \
  -profile https://twcore.mohw.gov.tw/ig/twcore/StructureDefinition/Observation-bloodPressure-twcore \
  -tx n/a -output bp-report.json
```

`-tx n/a` 關閉遠端術語伺服器，**不等於第一次執行完全離線**：Validator 仍可能下載核心規格、術語套件與其他相依套件。測試前請用合成資料，並透過可信的套件來源預先下載相依項。不要只看程序退出碼，請比對每筆報告的嚴重程度和內容。

### 本次套件與檔案核對

此環境的 Java 無法直接連部分套件來源，因此先由 [FHIR 套件登錄庫](https://packages.fhir.org/)下載並預先放入測試用的獨立快取，沒有修改全域套件環境。下表是此次 Validator 報告的載入清單，供比對版本；它不是安裝腳本，平常可由 Validator 管理相依項。

| 用途 | 套件與版本 |
| --- | --- |
| R4 | `hl7.fhir.r4.core#4.0.1`、`hl7.fhir.r4.examples#4.0.1`、`hl7.fhir.xver-extensions#0.1.0` |
| 術語及擴充 | `hl7.terminology.r4#6.2.0`、`hl7.terminology.r4#7.0.0`、`hl7.terminology.r4#5.0.0`、`hl7.terminology#7.5.0`、`hl7.terminology.r5#7.5.0`、`hl7.fhir.uv.extensions.r4#5.2.0`、`hl7.fhir.uv.extensions#5.4.1` |
| TW Core 相依與主套件 | `fhir.dicom#2022.4.20221006`、`hl7.fhir.uv.ips#1.1.0`、`hl7.fhir.uv.sdc#3.0.0`、`tw.gov.mohw.twcore#1.0.0` |

實測下載檔的 SHA-256：

- Validator JAR：`e3e50f06b806437821b7aef8189a1b790415cb96c5036e0812ed62981452b377`
- TW Core 套件：`a9ea37f16ea163b2c584ce7d423a5095587a1c027d0d4e4a5cdb0e7445e4932d`

## 此次結果

| 合成資料 | Error | Warning | 實測重點 |
| --- | ---: | ---: | --- |
| `complete.json` | 0 | 4 | 有兩個指定組件；警告為沒有遠端 UCUM 校驗，以及缺少敘述與執行者的最佳實務提示。 |
| `missing-diastolic.json` | 4 | 3 | TW Core 與基底 R4 血壓 Profile 都回報組件不足、找不到舒張壓切片。4 則錯誤不是 4 個不同缺陷。 |

**這次 Validator 程序回傳 0，報告卻有錯。** 兩筆輸出都在 `bp-report.json` 的 Bundle 中，依上述指令的輸入順序各是一個 OperationOutcome。用這份已實測的檢查程式確認「正例沒有 error／fatal，負例真的踩到 TW Core 舒張壓規則」，不要把任意錯誤當成預期失敗：

```sh
node dev/twcore-bp/check-validator-report.mjs bp-report.json
```

這個檢查刻意限定上述兩筆資料、順序與 Validator 輸出格式，不是通用報告解析器。

這份結果不代表跨院互通、設備量測正確、驗證所有術語，或正式系統合規。遇到缺值也不要自行填 0；其資料表示需依原始來源與所用 Profile 設計。

[Telemed.tw 實作說明](https://telemed.tw/dev/fhir-bp-smoke) · [公開回報](https://github.com/redwannil/first-week-care/issues)
