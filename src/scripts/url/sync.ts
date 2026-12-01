import { computed, ref, type Ref } from 'vue';
import type { Router } from 'vue-router';

export interface URLSync {
  url: Ref<string>;
  confirmedURL: Readonly<Ref<string>>;
  error: Readonly<Ref<unknown>>;
  navigate(url: string, mode?: 'push' | 'replace'): Promise<void>;
  dispose(): void;
}

export function createURLSync(router: Router, initialURL = window.location.href): URLSync {
  const initial = new URL(initialURL);
  const desired = ref(initial.href);
  const confirmed = ref(initial.href);
  const error = ref<unknown>();
  const originalPush = router.push;
  const originalReplace = router.replace;
  let version = 0;
  let pending = false;
  let running = false;
  let disposed = false;
  let ownTarget: string | undefined;
  let externalTarget: string | undefined;
  let externalRoute: object | undefined;
  let externalVersion = 0;

  function currentURL(): string {
    return new URL(router.resolve(router.currentRoute.value.fullPath).href, initial.origin).href;
  }

  function targetFor(url: URL): string {
    const base = router.options.history.base.replace(/\/$/, '');
    if (
      url.origin !== initial.origin ||
      (base && url.pathname !== base && !url.pathname.startsWith(`${base}/`))
    ) {
      throw new Error('URL must be within the current application origin and base');
    }
    return `${url.pathname.slice(base.length) || '/'}${url.search}${url.hash}`;
  }

  function reset(): void {
    const current = currentURL();
    confirmed.value = current;
    desired.value = current;
    pending = false;
  }

  function externalStart(target: string): void {
    version++;
    externalVersion = version;
    externalRoute = undefined;
    error.value = undefined;
    pending = false;
    externalTarget = target;
    desired.value = confirmed.value;
  }

  function trackExternal(to: Parameters<Router['push']>[0], navigate: Router['push']) {
    const target = router.resolve(to).fullPath;
    externalStart(target);
    const navigationVersion = version;
    return navigate(to)
      .catch((cause: unknown) => {
        if (!disposed && navigationVersion === version) error.value = cause;
        throw cause;
      })
      .finally(() => {
        if (!disposed && navigationVersion === version && externalTarget === target) {
          externalTarget = undefined;
          externalRoute = undefined;
          reset();
        }
      });
  }

  router.push = (to) => trackExternal(to, originalPush);
  router.replace = (to) => trackExternal(to, originalReplace);

  const removeBefore = router.beforeEach((to) => {
    if (to.fullPath !== ownTarget && to.fullPath !== externalTarget) externalStart(to.fullPath);
    if (to.fullPath === externalTarget) {
      externalRoute = to;
      externalVersion = version;
    }
  });
  const removeAfter = router.afterEach((to, _from, failure) => {
    if (disposed) return;
    if (
      failure &&
      (to.fullPath === externalTarget || (!externalTarget && to.fullPath === ownTarget))
    ) {
      error.value = failure;
    }
    if (externalTarget === to.fullPath) {
      externalTarget = undefined;
      externalRoute = undefined;
      reset();
    } else if (!failure && to.fullPath === ownTarget) {
      confirmed.value = currentURL();
    } else if (!failure) {
      version++;
      externalTarget = undefined;
      externalRoute = undefined;
      reset();
    }
  });
  const removeError = router.onError((cause, to) => {
    if (
      disposed ||
      externalTarget !== to.fullPath ||
      externalRoute !== to ||
      externalVersion !== version
    ) {
      return;
    }
    error.value = cause;
    externalTarget = undefined;
    externalRoute = undefined;
    reset();
  });

  async function flush(): Promise<void> {
    if (running || disposed || externalTarget) return;
    running = true;
    try {
      while (pending && !disposed && !externalTarget) {
        pending = false;
        const writeVersion = version;
        const requested = desired.value;
        const target = targetFor(new URL(requested));
        ownTarget = router.resolve(target).fullPath;
        try {
          const failure = await originalReplace(target);
          if (writeVersion !== version || disposed) continue;
          if (failure) reset();
          else {
            confirmed.value = currentURL();
            if (!pending && desired.value === requested) desired.value = confirmed.value;
          }
        } catch (cause) {
          if (writeVersion === version && !disposed) reset();
          if (writeVersion === version && !disposed) {
            console.error('Failed to sync URL:', cause);
            error.value = cause;
          }
        } finally {
          ownTarget = undefined;
        }
      }
    } finally {
      running = false;
      if (pending && !disposed && !externalTarget) queueMicrotask(() => void flush());
    }
  }

  const url = computed({
    get: () => desired.value,
    set(value: string) {
      if (disposed) throw new Error('URL service has been disposed');
      const next = new URL(value, desired.value);
      targetFor(next);
      error.value = undefined;
      desired.value = next.href;
      pending = true;
      queueMicrotask(() => void flush());
    },
  });

  return {
    url,
    confirmedURL: computed(() => confirmed.value),
    error: computed(() => error.value),
    async navigate(value, mode = 'push') {
      if (disposed) throw new Error('URL service has been disposed');
      const target = targetFor(new URL(value, desired.value));
      const failure = await router[mode](target);
      if (failure) throw failure;
    },
    dispose() {
      disposed = true;
      version++;
      removeBefore();
      removeAfter();
      removeError();
      router.push = originalPush;
      router.replace = originalReplace;
    },
  };
}
