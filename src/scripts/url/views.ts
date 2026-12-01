import { computed, markRaw, reactive, type Ref } from 'vue';
import { parseSearch, updateSearchKey, type SearchValues } from './search';

const mutatingMethods = new Set([
  'copyWithin',
  'fill',
  'pop',
  'push',
  'reverse',
  'shift',
  'sort',
  'splice',
  'unshift',
]);

export function createArrayView<T>(
  read: () => T[],
  write: (value: T[]) => void,
  isReadonly = false
): T[] {
  const target = markRaw([] as T[]);
  let view: T[];
  view = new Proxy(target, {
    get(_target, key) {
      if (key === '__v_skip') return true;
      if (typeof key === 'string' && mutatingMethods.has(key)) {
        return (...args: unknown[]) => {
          if (isReadonly) throw new TypeError('Cannot modify a readonly URL field');
          const next = [...read()];
          const method = Reflect.get(Array.prototype, key) as (...values: unknown[]) => unknown;
          const result = method.apply(next, args);
          write(next);
          return result === next ? view : result;
        };
      }
      return Reflect.get(read(), key, view);
    },
    set(_target, key, value) {
      if (isReadonly) throw new TypeError('Cannot modify a readonly URL field');
      const next = [...read()];
      Reflect.set(next, key, value);
      write(next);
      return true;
    },
    deleteProperty(_target, key) {
      if (isReadonly) throw new TypeError('Cannot modify a readonly URL field');
      const next = [...read()];
      Reflect.deleteProperty(next, key);
      write(next);
      return true;
    },
    has(_target, key) {
      return key in read();
    },
    ownKeys() {
      return Reflect.ownKeys(read());
    },
    getOwnPropertyDescriptor(_target, key) {
      return Reflect.getOwnPropertyDescriptor(read(), key);
    },
  });
  return view;
}

export interface URLParts {
  protocol: string | undefined;
  host: string | undefined;
  hostname: string | undefined;
  port: string | undefined;
  pathname: string | undefined;
  search: string | undefined;
  hash: string | undefined;
}

export function createURLParts(url: Ref<string>): URLParts {
  const keys = ['protocol', 'host', 'hostname', 'port', 'pathname', 'search', 'hash'] as const;
  return reactive(
    Object.fromEntries(
      keys.map((key) => [
        key,
        computed({
          get: () => new URL(url.value)[key] || undefined,
          set: (value: string | undefined) => {
            const next = new URL(url.value);
            if (key === 'port' && value && (!/^\d+$/.test(value) || Number(value) > 65535)) {
              throw new TypeError('Invalid URL port');
            }
            next[key] = value ?? '';
            if (
              (key === 'protocol' || key === 'host' || key === 'hostname' || key === 'pathname') &&
              !value
            ) {
              throw new TypeError(`${key} cannot be empty`);
            }
            url.value = next.href;
          },
        }),
      ])
    )
  ) as unknown as URLParts;
}

export function createSearchView(url: Ref<string>): SearchValues {
  const arrays = new Map<string, string[]>();
  const target = reactive(Object.create(null) as SearchValues);
  const values = computed(() => parseSearch(new URL(url.value).search));
  const read = () => values.value;
  const write = (key: string, value: string[] | undefined) => {
    const next = new URL(url.value);
    updateSearchKey(next, key, value);
    url.value = next.href;
  };
  return new Proxy(target, {
    get(_target, key) {
      if (key === '__v_isReactive' || key === '__v_isReadonly' || key === '__v_raw') {
        return Reflect.get(target, key);
      }
      if (typeof key !== 'string') return undefined;
      if (!(key in read())) return undefined;
      if (!arrays.has(key))
        arrays.set(
          key,
          createArrayView(
            () => read()[key] ?? [],
            (value) => write(key, value)
          )
        );
      return arrays.get(key);
    },
    set(_target, key, value) {
      if (typeof key !== 'string' || !Array.isArray(value))
        throw new TypeError('Query values must be arrays');
      write(key, value);
      return true;
    },
    deleteProperty(_target, key) {
      if (typeof key === 'string') write(key, undefined);
      return true;
    },
    ownKeys: () => Reflect.ownKeys(read()),
    has: (_target, key) => key in read(),
    getOwnPropertyDescriptor(_target, key) {
      return key in read()
        ? { configurable: true, enumerable: true, writable: true, value: undefined }
        : undefined;
    },
  });
}
