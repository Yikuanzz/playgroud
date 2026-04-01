import OpenAI from 'openai';

import type { Message, Sync } from './type';
import * as React from 'react';
import z from 'zod';

const apiKey = 'sk-xxxxxx';

export const client = new OpenAI({
  apiKey,
  baseURL: 'http://xxxxxx/v1',
  dangerouslyAllowBrowser: true,
});

const tools: OpenAI.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'get_time',
      description: '获取北京时间',
      /** 无参数 */
      parameters: z.object().optional().toJSONSchema(),
      strict: true,
    },
  },
  {
    type: 'function',
    function: {
      name: 'buy_product',
      description: '购买奶茶、饮品等商品',
      parameters: z
        .object({
          name: z.string().describe('商品名称'),
          quantity: z.number().default(1).describe('数量'),
          temperature: z.string().optional().describe('温度'),
          sweetness: z.string().optional().describe('甜度'),
        })
        .toJSONSchema(),
      strict: true,
    },
  },
];

const getMessages = (history: Message[]) => {
  // 对话信息
  const messages: OpenAI.ChatCompletionMessageParam[] = [];

  /**
   * 1. 把「历史消息」转为「对话消息」，传给模型，让模型补全对话。
   * 2. 模型输出的文字，存入「历史消息」尾部。
   * 3. 下一个新的提交触发，「历史消息」转为「对话消息」，供下一次补全使用，循环往复。
   */

  history.forEach(msg => {
    switch (msg.role) {
      case 'system':
      case 'user': {
        const message: OpenAI.ChatCompletionMessageParam = {
          role: msg.role,
          content: msg.content,
        };
        messages.push(message);
        break;
      }
      case 'assistant': {
        const message: OpenAI.ChatCompletionMessageParam = {
          role: msg.role,
          content: msg.content,
          tool_calls: msg.tool_calls as OpenAI.ChatCompletionMessageToolCall[],
        };
        messages.push(message);
        break;
      }
      case 'tool': {
        const message: OpenAI.ChatCompletionMessageParam = {
          role: msg.role,
          content: msg.content,
          tool_call_id: msg.tool_call_id!,
        };
        messages.push(message);
        break;
      }
    }
  });

  return messages;
};

/**
 * args为 {"name": "卡布奇诺", "quantity": 2, "sweetness": "3分糖", "temperature": "少加冰"}
 * 模拟使用 args，在后端数据库里进行向量检索：
 *
 * 1. 召回最相关的产品
 *    - 卡布奇诺 -> skuId 347
 *
 * 2. 匹配最相关的甜度、温度
 *    - 3分糖 -> 三分糖(id=25)
 *    - 少加冰 -> 少冰(id=98)
 */

export const queryProduct = async (args: {
  name: string;
  quantity: number;
  sweetness: string;
  temperature: string;
}) => {
  console.log(args);
  return {
    skuId: 347,
    name: '卡布奇诺',
    desc: '意式经典｜口感细腻，醇香饱满',
    quantity: 2,
    /** 当前激活的选项 id */
    sweetnessId: 25,
    /** UI 页面上的选项 */
    sweetness: [
      { value: 24, label: '无糖' },
      { value: 25, label: '三分糖' },
      { value: 26, label: '七分糖' },
      { value: 27, label: '全糖' },
    ],
    /** 当前激活的选项 id */
    temperatureId: 98,
    /** UI 页面上的选项 */
    temperature: [
      { value: 97, label: '去冰' },
      { value: 98, label: '少冰' },
      { value: 99, label: '常温' },
      { value: 100, label: '热' },
    ],
  };
};

export const chatCompletion = async (
  sync: Sync & { forceUpdate: () => void }
) => {
  sync.waiting = true;
  sync.forceUpdate?.();

  const messages = getMessages(sync.history);

  const stream = await client.chat.completions.create({
    model: 'qwen-plus',
    messages,
    tools,
    stream: true,
  });

  for await (const event of stream) {
    const choice = event.choices[0];
    const role = choice?.delta.role;
    const delta_content = choice?.delta?.content || '';

    const initMessage: Message = {
      id: event.id,
      role: role || 'assistant',
      content: '',
    };

    // 历史消息查找是否有当前回复，根据 id
    const lastMessage = sync.history.find(t => t.id === event.id);
    const message = lastMessage || initMessage;

    // 如果是初次没有消息，则新建 1 条
    if (!lastMessage) {
      sync.history.push(message);
    }

    // 更新消息内容
    const nextContent = message.content + delta_content;
    if (nextContent !== message.content) {
      message.content = nextContent;
      sync.waiting = false;
      sync.forceUpdate?.();
    }

    // 只有当 finish_reason 出现时，才标记为完成
    if (choice?.finish_reason) {
      message.finish_reason = choice?.finish_reason;
      sync.waiting = false;
      sync.forceUpdate?.();
    }

    // 处理 tool 工具调用
    choice?.delta?.tool_calls?.forEach(delta_tool => {
      sync.waiting = true;
      const tool_calls = (message.tool_calls = message.tool_calls || []);
      const tool = tool_calls[delta_tool.index];

      if (!tool) {
        tool_calls[delta_tool.index] = delta_tool;
        return;
      }

      tool.id = tool.id || delta_tool.id;
      tool.function = tool.function || delta_tool.function;

      const args =
        (tool.function?.arguments || '') +
        (delta_tool.function?.arguments || '');

      if (args !== tool.function?.arguments) {
        tool.function!.arguments = args;
      }
    });
  }
};

export function useSyncState<T extends object>(initialValue: T) {
  const [, tick] = React.useState(0);
  const forceUpdate = React.useCallback(() => tick(v => v + 1), []);
  // 空依赖：只建一次可变容器；勿加入 initialValue，否则每帧重建会清空已 push 的 history
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 故意仅挂载时用 initialValue
  return React.useMemo(() => ({ ...initialValue, forceUpdate }), []);
}
