# Circus Charlie — 紅白機《馬戲團》網頁重製版 (2-Stage HTML5 Remake)

[![Play on GitHub Pages](https://img.shields.io/badge/Play%20Online-GitHub%20Pages-brightgreen?style=for-the-badge)](https://DrChunChihChen.github.io/circus-charlie/)

使用 **Google Flow (Nano Banana 3)** 生成像素風美術、**Python (Pillow)** 自動去背與精靈圖集對齊、加上純原生 **HTML5 Canvas + Web Audio API 8-bit 音效合成器** 製作的經典《馬戲團》雙關卡網頁遊戲。

![Lion Running Animation](scripts/lion_run_preview.gif)
![Cheering Circus Audience](scripts/bg_crowd_preview.gif)

---

## 線上直接玩 / Play Online

開啟 GitHub Pages 後即可直接遊玩：
- 👉 **https://DrChunChihChen.github.io/circus-charlie/**

---

## 關卡特色

- **Stage 01 — 獅子跳火圈**：
  - 4 幀連續奔跑動作精靈圖（含落地揚塵粒子）
  - 分層繪製讓小丑與獅子真的「鑽過」火圈中心，收集金幣火圈 `+500`、跳過火盆 `+200`
  - 觀眾席與帳篷小象即時律動歡呼（得分時加速沸騰）
- **Stage 02 — 踩球跳躍**：
  - 彩球依滾動速度即時旋轉，跳躍接力換球 `+500`（連越兩球 `+1000`）
- **搞笑失敗演出**：
  - 撞到火圈、火盆或彩球相撞時，觸發四腳朝天 / 仰面飛帽摔倒圖、彈跳擠壓物理、頭頂旋轉金星與卡通滑音哨音效！

---

## 操作說明

| 按鍵 / 按鈕 | 功能 |
| --- | --- |
| `←` / `→` 或 `A` / `D` | 前進加速 / 微調後退 |
| `Space` / `↑` / `W` | 跳躍 |
| `P` | 暫停 / 繼續 |
| `R` | 重新開始目前關卡 |
| `M` | 開關 8-bit 背景音樂與音效 |
| 畫面下方虛擬按鈕 | 支援滑鼠點擊與手機觸控遊玩 |

---

## 技術架構與製作方式

- **AI 美術生成**：Google Flow (`Nano Banana 3`) 產生 16:9 背景、1:1 角色障礙物、2×2 奔跑幀圖與失敗翻車圖
- **圖片處理**：`Python 3 + Pillow`（`scripts/`）執行 `#00FF00` 綠幕去背、溢色抑制、腳底基準線對齊與動態背景對位
- **前端遊戲引擎**：純原生 `HTML5 Canvas` + `CSS` + `JavaScript`（無需任何前端框架或外部音效檔）
- **8-bit 音樂音效**：`Web Audio API` 方波 / 三角波即時合成

---

## 本機執行方式 / Run Locally

無需 `npm install`，任選一種方式啟動本地伺服器即可：

```bash
# 方式 1：使用內建 Node.js 伺服器
node server.js
# 瀏覽 http://127.0.0.1:8788

# 方式 2：使用 Python 內建伺服器
python -m http.server 8788
```
