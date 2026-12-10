# Circus Charlie — 紅白機《馬戲團》網頁重製版 (2-Stage HTML5 Remake)

[![Play on GitHub Pages](https://img.shields.io/badge/Play%20Online-GitHub%20Pages-brightgreen?style=for-the-badge)](https://nutcelvischen-jpg.github.io/circus-charlie/)

使用 **Google Flow (Nano Banana 3)** 生成像素風美術、**Python (Pillow)** 自動去背與精靈圖集對齊、加上純原生 **HTML5 Canvas + Web Audio API 8-bit 音效合成器** 製作的經典《馬戲團》雙關卡網頁遊戲（支援電腦鍵盤與手機橫向全螢幕掌機模式）。

![Lion Running Animation](scripts/lion_run_preview.gif)
![Cheering Circus Audience](scripts/bg_crowd_preview.gif)

---

## 線上直接玩 / Play Online

電腦或手機瀏覽器點擊以下網址即可直接遊玩：
- 👉 **https://nutcelvischen-jpg.github.io/circus-charlie/**

---

## 橫向全螢幕掌機模式 & 手機觸控

- **滿版橫向掌機體驗**：手機轉橫時自動撐滿全螢幕，上方標題與文字說明全部收起，僅在右上角保留極簡半透明切換鈕，左下角為 `◀ 後退` / `▶ 前進`、右下角為紅色 `▲ 跳躍`。
- **一鍵「⛶ 橫向全螢幕」**：Android Chrome 會自動進入全螢幕並鎖定橫向；iPhone Safari 或系統鎖定直向的手機點擊後會自動 90° 旋轉滿版呈現，橫握即可暢玩。
- **多點觸控與 PWA**：支援雙指同時按住前進 + 跳躍，並可透過手機瀏覽器「加入主畫面」安裝遊玩（內附 `manifest.json`）。

---

## 關卡特色

- **Stage 01 — 獅子跳火圈**：4 幀連續奔跑精靈圖（含落地揚塵）、分層穿過火圈中心、金幣火圈（+500）、火盆（+200）、動態歡呼觀眾席與門口小象。
- **Stage 02 — 踩球跳躍**：彩球隨滾動速度旋轉、跳躍接力換球（+500 / 連越兩球 +1000）。
- **搞笑失敗演出**：撞到火圈、火盆或彩球相撞時觸發四腳朝天 / 仰面飛帽摔倒圖、彈跳擠壓物理、頭頂旋轉金星與卡通滑音哨音效。

---

## 本機執行方式 / Run Locally

```bash
node server.js
# 瀏覽 http://127.0.0.1:8788
```
