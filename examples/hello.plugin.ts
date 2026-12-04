/**
 * 插件示例。编译到 dist 后在 .env 里配置：
 * QQBOT_PLUGINS=./dist/hello.plugin.js
 */
export default {
  name: 'hello',
  version: '1.0.0',
  setup(bot: any) {
    bot.router.register({
      name: 'hi',
      description: '打招呼',
      handler: ({ ctx }: any) => `你好，${ctx.authorName}`,
    });
  },
};
