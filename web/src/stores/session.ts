/**
 * 会话级全局状态：Token / 主题 / 顶部提示条 / 统一对话框（confirm / prompt）/ 登录遮罩。
 * 替代旧 shared.ts 里的 window 全局挂载，全部改为响应式单例。
 */
import { reactive } from 'vue';

const TOKEN_KEY = 'qqbot-http-token';
const THEME_KEY = 'qqbot-theme';

// 支持 ?token=xxx 深链保存（与旧版一致）
const urlToken = new URLSearchParams(location.search).get('token');
if (urlToken) localStorage.setItem(TOKEN_KEY, urlToken);

export interface AlertDialog {
  message: string;
  kind: 'ok' | 'err';
  show: boolean;
}

export interface UiDialogState {
  visible: boolean;
  title: string;
  message: string;
  input: boolean;
  value: string;
  okText: string;
  noCancel: boolean;
}

export const session = reactive({
  token: localStorage.getItem(TOKEN_KEY) || '',
  theme: localStorage.getItem(THEME_KEY) || 'dark',
  alert: { message: '', kind: 'ok', show: false } as AlertDialog,
  loginVisible: false,
  dialog: {
    visible: false, title: '请确认', message: '',
    input: false, value: '', okText: '确定', noCancel: false,
  } as UiDialogState,
});

// ---- 顶部提示条 ----
let alertTimer: ReturnType<typeof setTimeout> | undefined;
export function showAlert(message: string, kind: 'ok' | 'err' = 'ok'): void {
  session.alert.message = message;
  session.alert.kind = kind;
  session.alert.show = true;
  if (alertTimer) clearTimeout(alertTimer);
  alertTimer = setTimeout(() => { session.alert.show = false; }, 4000);
}

// ---- 统一对话框（替代浏览器原生 confirm / prompt）：返回 Promise ----
export type UiDialogOptions = {
  title?: string;
  message?: string;
  input?: boolean;
  value?: string | number;
  okText?: string;
  noCancel?: boolean;
};

let dialogResolve: ((value: string | null) => void) | null = null;

export function uiOpenDialog(options: UiDialogOptions): Promise<string | null> {
  if (dialogResolve) closeDialog(null);
  return new Promise((resolve) => {
    dialogResolve = resolve;
    session.dialog.visible = true;
    session.dialog.title = options.title || '请确认';
    session.dialog.message = options.message || '';
    session.dialog.input = !!options.input;
    session.dialog.value = options.value == null ? '' : String(options.value);
    session.dialog.okText = options.okText || '确定';
    session.dialog.noCancel = options.noCancel === true;
  });
}

export function closeDialog(value: string | null): void {
  session.dialog.visible = false;
  const done = dialogResolve;
  dialogResolve = null;
  if (done) done(value);
}

export function uiConfirm(message: string): Promise<boolean> {
  return uiOpenDialog({ title: '确认操作', message }).then((value) => value === 'ok');
}

export function uiPrompt(message: string, defaultValue?: string | number): Promise<string | null> {
  return uiOpenDialog({ title: '请输入', message, input: true, value: defaultValue });
}

// ---- 主题 ----
export function applyTheme(theme: string): void {
  session.theme = theme;
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* ignore */ }
}

export function hideLogin(): void {
  session.loginVisible = false;
}

export function toggleTheme(): void {
  applyTheme(session.theme === 'dark' ? 'light' : 'dark');
}

// ---- Token ----
export function setToken(value: string): void {
  session.token = value.trim();
  if (session.token) localStorage.setItem(TOKEN_KEY, session.token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function clearToken(): void {
  setToken('');
}

// 启动时立即应用主题，避免闪白
applyTheme(session.theme);
