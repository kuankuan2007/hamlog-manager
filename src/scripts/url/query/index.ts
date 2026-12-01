import { computed, getCurrentInstance, getCurrentScope, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { getURLService } from '../service';
import { createArrayView } from '../views';
import { createField } from './parse';
import type { URLArgs, URLArgsConfig } from './type';

export * from './fields';
export * from './type';

export function getURLArgs<const T extends URLArgsConfig>(config: T): URLArgs<T> {
  if (!getCurrentScope() || !getCurrentInstance()) {
    throw new Error('getURLArgs must be called within a component setup scope');
  }
  const search = getURLService(useRouter()).searchValues;
  const result: Record<string, unknown> = {};
  for (const [key, fieldConfig] of Object.entries(config)) {
    const field = createField(fieldConfig);
    const read = () => {
      const values = search[key];
      field.reset(values !== undefined);
      if (values) for (const value of values) field.parse(value);
      return field.value;
    };
    const write = (value: unknown) => {
      if (field.isReadonly) throw new TypeError(`URL field ${key} is readonly`);
      field.value = value;
      const serialized = field.toURL();
      if (serialized || Array.isArray(value)) search[key] = [serialized];
      else delete search[key];
    };
    const initial = read();
    const array = Array.isArray(initial)
      ? createArrayView(() => read() as unknown[], write, field.isReadonly)
      : undefined;
    result[key] = computed({
      get: () => {
        const value = read();
        return array ?? value;
      },
      set: write,
    });
  }
  return reactive(result) as URLArgs<T>;
}
