# 几号纸条

面试练习用的网页：听到英文题目，告诉你该用自己的几号纸条。

- 打开：https://dr-16.github.io/note-coach/
- 听写和选号默认都在浏览器里完成，录音和纸条不上传。纸条存在当前浏览器里，这个仓库里没有任何纸条内容。
- 可选：在“纸条”页填自己的 Claude API key，改用 Claude 选号，更准，按次付费。填了以后，题目和纸条会从浏览器直接发给 Anthropic；录音仍然不上传。key 只存在当前浏览器里。
- 第一次打开要下载模型：打字用约 110 MB；用麦克风时再下听写模型，电脑版 Chrome 约 565 MB，Safari 和手机约 60 MB。
- 练习用，正式面试时请关掉。

用到的模型：Whisper large-v3-turbo、Moonshine base、bge-base-en-v1.5，用 Transformers.js 运行。`claude.js` 里打包了 Anthropic 官方 TypeScript SDK，许可见 `claude.LICENSE.txt`。
