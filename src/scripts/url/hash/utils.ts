import type { HashId } from './types';

export function decodeHashId(id: string): string {
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

export function setHashTargetId(element: HTMLElement, id: HashId, hash: string): boolean {
  if (!id) {
    element.removeAttribute('id');
    return false;
  }

  element.id = id;
  const hashId = hash.slice(1);
  return hashId === id || decodeHashId(hashId) === id;
}
