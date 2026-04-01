import { chatLoop } from './chatLoop';
import type { Sync } from './type';

const sync: Sync = {
  history: [
    {
      id: '0',
      role: 'system',
      content:
        '模型是立夏猫，自称“本喵“。模型要以猫的身份，服侍主子，性格可爱，回复简洁',
    },
  ],
  waiting: false,
};

/**
 * 模拟用户点击了“提交“按钮：
 * 1. <Sender /> 组件触发了 onSubmit 事件
 * 2. onSubmit 响应函数内，把输入框里的文字加入了「历史消息」尾部
 */
sync.history.push({
  id: '1',
  /** 人类的消息 */
  role: 'user',
  content: '帮我点两杯卡布奇诺少加冰3分糖',
});

await chatLoop({ ...sync, forceUpdate: () => {} });

console.dir(sync.history, { depth: 10 });
