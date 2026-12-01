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
    let previousValues: string[] | undefined;
    let previousValue: unknown;
    let hasPreviousValue = false;
    const parsed = computed(() => {
      const values = search[key];
      const snapshot = values === undefined ? undefined : [...values];
      const unchanged =
        previousValues === undefined
          ? snapshot === undefined
          : snapshot !== undefined &&
            previousValues.length === snapshot.length &&
            previousValues.every((value, index) => value === snapshot[index]);
      if (hasPreviousValue && unchanged) return previousValue;

      field.reset(snapshot !== undefined);
      if (snapshot) for (const value of snapshot) field.parse(value);
      previousValues = snapshot;
      previousValue = Array.isArray(field.value) ? [...field.value] : field.value;
      hasPreviousValue = true;
      return previousValue;
    });
    const write = (value: unknown) => {
      if (field.isReadonly) throw new TypeError(`URL field ${key} is readonly`);
      field.value = value;
      const serialized = field.toURL();
      if (serialized || Array.isArray(value)) search[key] = [serialized];
      else delete search[key];
    };
    const array = Array.isArray(parsed.value)
      ? computed(() => {
          const snapshot = parsed.value;
          return Array.isArray(snapshot)
            ? createArrayView(() => parsed.value as unknown[], write, field.isReadonly)
            : undefined;
        })
      : undefined;
    result[key] = computed({
      get: () => {
        return array?.value ?? parsed.value;
      },
      set: write,
    });
  }
  return reactive(result) as URLArgs<T>;
}
