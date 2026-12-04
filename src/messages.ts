import type { KeyboardButton, OutgoingMessage } from './types';

export interface ButtonSpec {
  id: string;
  label: string;
  /** 1=回调按钮（走 INTERACTION_CREATE），2=指令按钮（自动填入输入框）。默认 1。 */
  actionType?: 0 | 1 | 2;
  data?: string;
  style?: 0 | 1 | 3 | 4;
  visitedLabel?: string;
  permissionType?: 0 | 1 | 2;
  specifyUserIds?: string[];
  enter?: boolean;
  reply?: boolean;
  groupId?: string;
  url?: string;
}

/** 把一行按钮描述转成官方 keyboard.content 结构。 */
export function keyboardRow(buttons: ButtonSpec[]): { buttons: KeyboardButton[] } {
  return {
    buttons: buttons.map((button) => {
      const actionType = button.actionType ?? 1;
      const action: KeyboardButton['action'] = {
        type: actionType,
        permission: {
          type: button.permissionType ?? 2,
          ...(button.specifyUserIds?.length ? { specify_user_ids: button.specifyUserIds } : {}),
        },
      };
      if (button.data !== undefined) action.data = button.data;
      else if (actionType === 0) action.data = button.url ?? '';
      if (button.enter !== undefined) action.enter = button.enter;
      if (button.reply !== undefined) action.reply = button.reply;
      return {
        id: button.id,
        render_data: {
          label: button.label.slice(0, 10),
          ...(button.visitedLabel ? { visited_label: button.visitedLabel.slice(0, 10) } : {}),
          style: button.style ?? 1,
        },
        action,
      };
    }),
  };
}

/** 构造带按钮的消息。同一分组内一个按钮点击后其它按钮会变灰（仅 actionType=1）。 */
export function withKeyboard(
  content: string,
  rows: ButtonSpec[][],
  options: { markdown?: boolean; groupId?: string } = {},
): OutgoingMessage {
  const message: OutgoingMessage = options.markdown
    ? { msg_type: 2, markdown: { content } }
    : { msg_type: 0, content };
  message.keyboard = {
    content: {
      rows: rows.map((row) => {
        const built = keyboardRow(row);
        if (options.groupId) built.buttons.forEach((button) => { button.group_id = options.groupId; });
        return built;
      }),
    },
  };
  return message;
}

/** msg_type=8 图文卡片（tuwen）。url 与 pic_url 必须 https。 */
export function tuwenCard(
  title: string,
  description: string,
  url: string,
  picUrl: string,
  reply?: { msgId?: string; eventId?: string; msgSeq?: number },
): OutgoingMessage {
  if (!/^https:\/\//i.test(url)) throw new Error('图文卡片的 url 必须是 https');
  if (!/^https:\/\//i.test(picUrl)) throw new Error('图文卡片的 pic_url 必须是 https');
  const message: OutgoingMessage = {
    msg_type: 8,
    card: {
      type: 'tuwen',
      content: {
        title: title.slice(0, 50),
        description: description.slice(0, 200),
        url,
        pic_url: picUrl,
      },
    },
  };
  if (reply?.msgId) message.msg_id = reply.msgId;
  if (reply?.eventId) message.event_id = reply.eventId;
  if (reply?.msgSeq !== undefined) message.msg_seq = reply.msgSeq;
  return message;
}

/** 引用回复：message_id 来自收到消息的 ext.msg_idx，或自己发消息的 ext_info.ref_idx。 */
export function withQuote(message: OutgoingMessage, messageId: string): OutgoingMessage {
  if (!messageId) throw new Error('引用消息 ID 不能为空');
  return { ...message, message_reference: { message_id: messageId } };
}
