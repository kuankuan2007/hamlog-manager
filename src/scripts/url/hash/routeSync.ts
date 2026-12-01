import type { Router } from 'vue-router';
import { watch, type Ref } from 'vue';
import { syncHashId } from './registry';

export function installHashRouteSync(
  router: Router,
  confirmedURL?: Readonly<Ref<string>>
): () => void {
  if (confirmedURL) {
    return watch(
      () => new URL(confirmedURL.value).hash,
      (hash, previous) => {
        syncHashId(previous.slice(1), hash);
        syncHashId(hash.slice(1), hash);
      },
      { flush: 'sync' }
    );
  }
  return router.afterEach((to, from, failure) => {
    if (failure || to.hash === from.hash) return;
    syncHashId(from.hash.slice(1), to.hash);
    syncHashId(to.hash.slice(1), to.hash);
  });
}
