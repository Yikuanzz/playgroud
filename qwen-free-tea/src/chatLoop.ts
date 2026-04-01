import { chatCompletion, queryProduct } from './common';
import type { Message, Sync } from './type';

export const chatLoop = async (sync: Sync & { forceUpdate: () => void }) => {
  let count = 1;

  while (count < 20) {
    count++;

    await chatCompletion(sync);

    const last = sync.history.at(-1);

    if (last?.finish_reason === 'stop') {
      // 对话结束等待下一轮对话
      sync.waiting = false;
      sync.forceUpdate?.();
      return;
    }

    if (last?.finish_reason === 'tool_calls') {
      // 暂停对话执行工具调用
      for await (const tool of last.tool_calls || []) {
        const toolName = tool.function?.name || '';
        const tool_call_id = tool.id || '';
        switch (toolName) {
          case 'get_time': {
            const toolResult: Message = {
              id: `${sync.history.length}`,
              role: 'tool',
              tool_call_id,
              content: `现在北京时间是：${new Date().toLocaleString()}`,
            };
            sync.history.push(toolResult);
            break;
          }
          case 'buy_product': {
            // 模拟向量数据库已经召回了最优的数据
            const args = JSON.parse(tool.function?.arguments || '{}');
            const product = await queryProduct(args);

            const card: Message = {
              id: `${sync.history.length}`,
              // 扩展新的 role，用商品卡片来渲染
              role: 'card',
              tool_call_id,
              content: '找到了下面👇的商品～喵～',
              card: { product, tool_call_id },
            };
            sync.history.push(card);
            // 退出 while 弹出卡片 UI 回传结果
            return;
          }
          default:
            break;
        }
      }
    }
  }
};
