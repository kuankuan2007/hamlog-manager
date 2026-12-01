import { useRouter, type Router } from 'vue-router';
import { createURLSync, type URLSync } from './sync';
import { createSearchView, createURLParts, type URLParts } from './views';
import type { SearchValues } from './search';

export interface URLService extends URLSync {
  parts: URLParts;
  searchValues: SearchValues;
}

const services = new WeakMap<Router, URLService>();

export function getURLService(router: Router): URLService {
  const existing = services.get(router);
  if (existing) return existing;
  const sync = createURLSync(router);
  const service: URLService = {
    ...sync,
    parts: createURLParts(sync.url),
    searchValues: createSearchView(sync.url),
    dispose() {
      sync.dispose();
      services.delete(router);
    },
  };
  services.set(router, service);
  return service;
}

export function useURLService(): URLService {
  return getURLService(useRouter());
}
