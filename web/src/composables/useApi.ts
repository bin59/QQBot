import { ref, type Ref } from 'vue';
import { api } from '@/api/client';

/** 标准 Vue 组合式函数：统一后台 API 调用的 loading / error / 取消保护。 */
export function useApi<T = any>() {
  const data: Ref<T | null> = ref(null);
  const loading = ref(false);
  const error = ref('');
  let seq = 0;

  async function run(urlPath: string, options: { method?: string; body?: unknown } = {}): Promise<T | null> {
    const my = ++seq;
    loading.value = true;
    error.value = '';
    try {
      const result = await api(urlPath, options) as T;
      if (my === seq) data.value = result;
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (my === seq) error.value = message;
      return null;
    } finally {
      if (my === seq) loading.value = false;
    }
  }

  return { data, loading, error, run };
}
