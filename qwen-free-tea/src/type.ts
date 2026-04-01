import type OpenAI from 'openai';

/* 定义历史消息 */
export interface Message {
  id: string;
  role: 'system' | 'user' | 'assistant' | 'tool' | 'developer' | 'card';
  content: string;
  // 停止原因
  finish_reason?: OpenAI.ChatCompletionChunk.Choice['finish_reason'];
  // 待执行的工具列表
  tool_calls?: {
    id?: string;
    type?: 'function';
    function?: {
      name?: string;
      arguments?: string;
    };
  }[];
  // 已经完成执行的工具 id，执行结果放在 content 字段里
  tool_call_id?: string;
  // 后端数据库进行向量检索召回的商品、甜度、温度的实体 ID
  card?: {
    tool_call_id: string;
    product: {
      name?: string;
      desc?: string;
      quantity?: number;
      /** 当前激活的选项 id */
      sweetnessId?: number;
      /** UI 页面上的选项 */
      sweetness?: { value: number; label: string }[];
      /** 当前激活的选项 id */
      temperatureId?: number;
      /** UI 页面上的选项 */
      temperature?: { value: number; label: string }[];
    };
    disabled?: boolean;
  };
}

/* 定义 UI 层数据 */
export interface Sync {
  history: Message[];
  waiting: boolean;
}
