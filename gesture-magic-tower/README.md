# 手勢魔塔

[在 GitHub Pages 遊玩](https://ymguan3-boop.github.io/original-games/gesture-magic-tower/)

手勢施法與結界防守的瀏覽器遊戲，共六個關卡。攝影機模式需要 HTTPS 及相機權限，畫面由瀏覽器本機處理；也可使用鍵盤滑鼠或觸控。進度、裝備與金錢存在目前瀏覽器，與原 ChatGPT Sites 版分開。

本目錄是可直接部署的網頁版，HTML、CSS、JavaScript 與遊戲素材均位於此處。不依賴建置工具或金鑰。GitHub Pages 不提供這個遊戲的排行榜後端，因此此版本沒有線上排行榜。

開場動畫可跳過或重播。第六關勝利時會播放結局，再顯示破關結算；前五關的選項不變。

本機開發時可在本目錄執行 `python -m http.server 8000` 再開啟 `http://localhost:8000/`。
