import { onActivated, onDeactivated, type ComponentInternalInstance, type Directive } from 'vue';
import { claimHashId, releaseHashId, type HashOwner } from './registry';
import type { HashBehavior, HashId } from './types';

interface DirectiveInstance {
  update(id: HashId): void;
  suspend(): void;
  resume(): void;
  destroy(): void;
}

const componentInstances = new WeakMap<ComponentInternalInstance, Set<DirectiveInstance>>();

function registerLifecycle(
  component: ComponentInternalInstance,
  instance: DirectiveInstance
): () => void {
  let instances = componentInstances.get(component);
  if (!instances) {
    instances = new Set();
    componentInstances.set(component, instances);
    const group = instances;
    onDeactivated(() => group.forEach((item) => item.suspend()), component);
    onActivated(() => group.forEach((item) => item.resume()), component);
  }
  instances.add(instance);
  return () => instances.delete(instance);
}

export function createHashDirective(
  createBehavior: (element: HTMLElement) => HashBehavior
): Directive<HTMLElement, HashId> {
  const instances = new WeakMap<HTMLElement, DirectiveInstance>();

  return {
    mounted(element, binding) {
      const behavior = createBehavior(element);
      let id: HashId;
      let owned = false;
      let alive = true;
      let suspended = false;
      let unregisterLifecycle = () => {};
      const owner: HashOwner = {
        element,
        sync(hash) {
          if (alive && owned && id) behavior.sync(id, hash);
        },
        revoke() {
          if (!alive || !owned || !id) return;
          owned = false;
          behavior.revoke(id);
        },
      };

      const instance: DirectiveInstance = {
        update(nextId: HashId) {
          if (!alive) return;
          if (owned && id) releaseHashId(id, owner);
          owned = false;
          id = nextId;
          if (suspended) return;
          if (id) {
            owned = claimHashId(id, owner);
            if (!owned) {
              behavior.revoke(id);
              return;
            }
          }
          behavior.sync(id, window.location.hash);
        },
        suspend() {
          if (!alive || suspended) return;
          suspended = true;
          if (owned && id) {
            releaseHashId(id, owner);
            behavior.revoke(id);
          }
          owned = false;
        },
        resume() {
          if (!alive || !suspended) return;
          suspended = false;
          instance.update(id);
        },
        destroy() {
          if (!alive) return;
          alive = false;
          if (owned && id) releaseHashId(id, owner);
          owned = false;
          unregisterLifecycle();
          behavior.destroy();
        },
      };
      if (binding.instance?.$)
        unregisterLifecycle = registerLifecycle(binding.instance.$, instance);
      instances.set(element, instance);
      instance.update(binding.value);
    },
    updated(element, binding) {
      if (binding.value !== binding.oldValue) instances.get(element)?.update(binding.value);
    },
    beforeUnmount(element) {
      instances.get(element)?.destroy();
      instances.delete(element);
    },
  };
}
