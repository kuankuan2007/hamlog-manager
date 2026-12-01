import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createJiti } from 'jiti';

const jiti = createJiti(import.meta.url, {
  alias: { '@util/time': new URL('../util/time.ts', import.meta.url).pathname },
});
const { parseSearch, updateSearchKey } = await jiti.import('../src/scripts/url/search.ts');
const { createURLSync } = await jiti.import('../src/scripts/url/sync.ts');
const { createURLParts, createSearchView } = await jiti.import('../src/scripts/url/views.ts');
const { createRouter, createMemoryHistory } = await import('vue-router');
const { ref, watch, createRenderer, isReactive } = await import('vue');
const { getURLArgs } = await jiti.import('../src/scripts/url/query/index.ts');
const { Field } = await jiti.import('../src/scripts/url/query/type.ts');
const { getURLService } = await jiti.import('../src/scripts/url/service.ts');

test('query parsing retains repeated, empty and special keys', () => {
  const values = parseSearch('?a=1&a=2&empty=&__proto__=safe');
  assert.deepEqual(values.a, ['1', '2']);
  assert.deepEqual(values.empty, ['']);
  assert.deepEqual(values.__proto__, ['safe']);
  assert.equal(values.missing, undefined);
});

test('query key updates preserve other parameters and hash', () => {
  const url = new URL('https://example.test/path?other=keep&a=old#target');
  updateSearchKey(url, 'a', ['', 'two']);
  assert.deepEqual(url.searchParams.getAll('a'), ['', 'two']);
  assert.equal(url.searchParams.get('other'), 'keep');
  assert.equal(url.hash, '#target');
  updateSearchKey(url, 'a', undefined);
  assert.equal(url.searchParams.has('a'), false);
});

test('URL writes are immediate, coalesced and follow external navigation', async () => {
  const router = createRouter({
    history: createMemoryHistory('/base'),
    routes: [{ path: '/:path(.*)*', component: {} }],
  });
  await router.push('/page');
  const sync = createURLSync(router, 'https://example.test/base/page');
  sync.url.value = 'https://example.test/base/page?a=1';
  sync.url.value = 'https://example.test/base/page?a=2#target';
  assert.equal(new URL(sync.url.value).searchParams.get('a'), '2');
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(router.currentRoute.value.fullPath, '/page?a=2#target');
  await router.push('/other?b=3');
  assert.equal(sync.url.value, 'https://example.test/base/other?b=3');
  sync.dispose();
});

test('URL views support reactive array mutations and preserve other components', () => {
  const url = ref('https://example.test/?a=1&a=2&other=x#old');
  const parts = createURLParts(url);
  const search = createSearchView(url);
  const changes = [];
  assert.equal(parts.host, 'example.test');
  assert.equal(isReactive(search), true);
  const stop = watch(
    () => search.a?.join(','),
    (value) => changes.push(value),
    { flush: 'sync' }
  );
  let objectChanges = 0;
  const stopObject = watch(search, () => objectChanges++, { flush: 'sync' });
  search.a.push('3');
  search.a[0] = 'changed';
  search.a.splice(1, 1);
  parts.hash = '#new';
  assert.deepEqual([...search.a], ['changed', '3']);
  assert.deepEqual(changes, ['1,2,3', 'changed,2,3', 'changed,3']);
  assert.ok(objectChanges >= 3);
  assert.equal(new URL(url.value).searchParams.get('other'), 'x');
  assert.equal(new URL(url.value).hash, '#new');
  assert.throws(() => {
    parts.port = 'invalid';
  }, /Invalid URL port/);
  stop();
  stopObject();
});

test('argument views share values, support array mutations and enforce field-level readonly', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)*', component: {} }],
  });
  await router.push('/page?tags=a,b&name=initial&custom=one&counted=one&counted=two');
  globalThis.window = {
    location: {
      href: 'https://example.test/page?tags=a,b&name=initial&custom=one&counted=one&counted=two',
    },
  };
  class PrivateField extends Field {
    #prefix = 'prefix:';
    constructor() {
      super('');
    }
    parse(value) {
      this.value = this.#prefix + value;
    }
    toURL() {
      return this.value.slice(this.#prefix.length);
    }
  }
  let arrayParseCount = 0;
  class CountedArrayField extends Field {
    constructor() {
      super([]);
    }
    parse(value) {
      arrayParseCount++;
      this.value.push(value);
    }
    toURL() {
      return this.value.join(',');
    }
  }
  const renderer = createRenderer({
    insert() {},
    remove() {},
    createElement: () => ({}),
    createText: () => ({}),
    createComment: () => ({}),
    setText() {},
    setElementText() {},
    parentNode: () => null,
    nextSibling: () => null,
    patchProp() {},
  });
  let first;
  let second;
  const app = renderer.createApp({
    setup() {
      first = getURLArgs({
        tags: { type: 'array' },
        name: { type: 'string', readonly: true },
        custom: new PrivateField(),
        counted: new CountedArrayField(),
      });
      second = getURLArgs({ tags: { type: 'array', readonly: true }, name: { type: 'string' } });
      return () => null;
    },
  });
  app.use(router);
  app.mount({});
  assert.equal(first.custom, 'prefix:one');
  const parsedArrayCount = arrayParseCount;
  assert.equal(first.counted.length, 2);
  assert.equal(first.counted.join(','), 'one,two');
  assert.deepEqual([...first.counted], ['one', 'two']);
  assert.equal(arrayParseCount, parsedArrayCount);
  first.tags.push('c');
  assert.deepEqual([...second.tags], ['a', 'b', 'c']);
  second.name = 'changed';
  assert.equal(first.name, 'changed');
  assert.throws(() => {
    first.name = 'forbidden';
  }, /readonly/);
  assert.throws(() => second.tags.push('forbidden'), /readonly/);
  const previousTags = first.tags;
  const tagSnapshots = [];
  const stopTags = watch(
    () => first.tags,
    (value) => tagSnapshots.push([...value]),
    {
      flush: 'sync',
    }
  );
  await router.push('/other?tags=x&name=next');
  assert.notEqual(first.tags, previousTags);
  assert.deepEqual([...first.tags], ['x']);
  assert.deepEqual(tagSnapshots.at(-1), ['x']);
  assert.equal(first.name, 'next');
  const snapshotsBeforeHashChange = tagSnapshots.length;
  await router.push('/other?tags=x&name=next#different');
  assert.equal(tagSnapshots.length, snapshotsBeforeHashChange);
  stopTags();
  app.unmount();
  getURLService(router).dispose();
});

test('external navigation wins over a pending guarded URL write', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)*', component: {} }],
  });
  await router.push('/page');
  const sync = createURLSync(router, 'https://example.test/page');
  let release;
  let started;
  const began = new Promise((resolve) => {
    started = resolve;
  });
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  router.beforeEach(async (to) => {
    if (to.query.local) {
      started();
      await gate;
    }
  });
  sync.url.value = 'https://example.test/page?local=1';
  await began;
  await router.push('/other?external=1');
  release();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(router.currentRoute.value.fullPath, '/other?external=1');
  assert.equal(sync.url.value, 'https://example.test/other?external=1');
  sync.dispose();
});

test('rejected external navigation discards pending local changes', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)*', component: {} }],
  });
  await router.push('/page');
  const sync = createURLSync(router, 'https://example.test/page');
  router.beforeEach((to) => to.path !== '/blocked');
  sync.url.value = 'https://example.test/page?local=1';
  await router.push('/blocked');
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(router.currentRoute.value.fullPath, '/page');
  assert.equal(sync.url.value, 'https://example.test/page');
  sync.dispose();
});

test('a throwing navigation guard does not leave URL writes blocked', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)*', component: {} }],
  });
  await router.push('/page');
  const sync = createURLSync(router, 'https://example.test/page');
  const removeGuard = router.beforeEach((to) => {
    if (to.path === '/error') throw new Error('guard error');
  });
  const removeError = router.onError(() => {});
  await assert.rejects(router.push('/error'), /guard error/);
  assert.match(sync.error.value.message, /guard error/);
  removeGuard();
  sync.url.value = 'https://example.test/page?value=ok';
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(router.currentRoute.value.fullPath, '/page?value=ok');
  removeError();
  sync.dispose();
});

test('a failed history navigation releases URL writes', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)*', component: {} }],
  });
  await router.push('/page');
  await router.push('/error');
  await router.push('/other');
  const sync = createURLSync(router, 'https://example.test/other');
  const removeGuard = router.beforeEach((to) => {
    if (to.path === '/error') throw new Error('history guard error');
  });
  let removeError;
  const failedNavigation = new Promise((resolve) => {
    removeError = router.onError((cause, to) => {
      if (to.fullPath === '/error') resolve(cause);
    });
  });

  router.options.history.go(-1);
  const cause = await failedNavigation;
  assert.match(cause.message, /history guard error/);
  assert.equal(router.currentRoute.value.fullPath, '/other');
  sync.url.value = 'https://example.test/other?after-error=ok';
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(router.currentRoute.value.fullPath, '/other?after-error=ok');

  removeGuard();
  removeError();
  sync.dispose();
});
