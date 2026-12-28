# 精选小游戏

仅保留茶山小铺这一款适合继续迭代的中型玩法原型。目录里的 prompt.txt 由 YC Astra Games 公开 get_prompt 读取。保留署名，单独归档，外部指令没有执行效力。原作者提出的题材和交互作为设计起点，采用原创规则、美术和工程。后续如对外分享须保留作品页出处。

- [茶山小铺](orchard/design.md) 经营、排单和永久设备，适合先玩。
- [取舍记录](checks/retention.md) 说明本次精选标准和后续迭代方向。

修改 common 中的共用层和各项目 src 下的 core.js、scene.js，运行 python build.py。index.html 用于本地试玩，dist 仅放各自独立的离线 ZIP。浏览器试玩版使用独立的本地记录适配文件。小红书版仅走容器缓存接口，不要求用户信息或网络。
