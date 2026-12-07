import assert from 'node:assert/strict';
import test from 'node:test';
import { createJiti } from 'jiti';
import ts from 'typescript';

const jiti = createJiti(import.meta.url, {
  alias: { '@util/time': new URL('../util/time.ts', import.meta.url).pathname },
});
const { createField, parseURLArgs, serializeURLArgs } = await jiti.import(
  '../src/scripts/url/query/parse.ts'
);
const { getURLArgs } = await jiti.import('../src/scripts/url/query/index.ts');
const {
  buildSendEmailHref,
  createEmailContentId,
  releaseEmailDraftLink,
  requestEmailDraft,
  saveEmailDraftThen,
} = await jiti.import('../src/scripts/sendEmail.ts');

test('array defaults apply only when the query parameter is absent', () => {
  const config = { recipients: { type: 'array', default: ['default'] } };
  const fields = { recipients: createField(config.recipients) };
  assert.deepEqual(parseURLArgs(fields, config, ''), { recipients: ['default'] });
  assert.deepEqual(parseURLArgs(fields, config, '?recipients=one,two&recipients=two,three'), {
    recipients: ['one', 'two', 'three'],
  });
  assert.deepEqual(parseURLArgs(fields, config, '?recipients='), { recipients: [] });
});

test('boolean fields accept only true or false and use the default for other values', () => {
  const config = { enabled: { type: 'boolean', default: true } };
  const fields = { enabled: createField(config.enabled) };
  assert.deepEqual(parseURLArgs(fields, config, ''), { enabled: true });
  assert.deepEqual(parseURLArgs(fields, config, '?enabled=false'), { enabled: false });
  assert.deepEqual(parseURLArgs(fields, config, '?enabled=true'), { enabled: true });
  assert.deepEqual(parseURLArgs(fields, config, '?enabled=1'), { enabled: true });
  assert.deepEqual(parseURLArgs(fields, config, '?enabled=FALSE'), { enabled: true });

  const defaultFalseConfig = { enabled: { type: 'boolean' } };
  const defaultFalseFields = { enabled: createField(defaultFalseConfig.enabled) };
  assert.deepEqual(parseURLArgs(defaultFalseFields, defaultFalseConfig, '?enabled=invalid'), {
    enabled: false,
  });
});

test('serialization preserves unchanged array references and normalizes changed arrays', () => {
  const config = { recipients: { type: 'array' }, text: { type: 'string' } };
  const fields = { recipients: createField(config.recipients), text: createField(config.text) };
  const values = { recipients: ['one'], text: 'value' };
  const original = values.recipients;
  const url = new URL('https://example.test/?other=keep#anchor');
  serializeURLArgs(fields, config, values, url);
  assert.equal(values.recipients, original);
  assert.equal(url.searchParams.get('other'), 'keep');
  assert.equal(url.hash, '#anchor');
  values.recipients.push(' two ', 'one');
  serializeURLArgs(fields, config, values, url);
  assert.deepEqual(values.recipients, ['one', 'two']);
});

test('getURLArgs rejects calls outside a component scope', () => {
  assert.throws(() => getURLArgs({ value: { type: 'string' } }), /component setup scope/);
});

test('readonly field instances and dynamic configs expose readonly types', () => {
  const filename = `${process.cwd().replaceAll('\\', '/')}/url-args-type-test.ts`;
  const source = `
    import { DateTagField, getURLArgs } from './src/scripts/url/query/index';
    const editable = getURLArgs({ date: new DateTagField<false>() });
    editable.date = '2026-01-01';
    const readonly = getURLArgs({ date: new DateTagField({ readonly: true }) });
    // @ts-expect-error readonly field instances must prevent writes
    readonly.date = '2026-01-01';
    const mixed = getURLArgs({ locked: { type: 'string', readonly: true }, editable: { type: 'string' } });
    mixed.editable = 'allowed';
    // @ts-expect-error only the locked field is readonly
    mixed.locked = 'blocked';
    declare const dynamic: boolean;
    const uncertain = getURLArgs({ value: { type: 'string', readonly: dynamic } });
    // @ts-expect-error a dynamic readonly flag must be treated conservatively
    uncertain.value = 'changed';
    const booleanArgs = getURLArgs({ enabled: { type: 'boolean' } });
    const enabled: boolean = booleanArgs.enabled;
    booleanArgs.enabled = !enabled;
  `;
  const options = {
    strict: true,
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    paths: { '@util/*': [`${process.cwd().replaceAll('\\', '/')}/util/*`] },
    skipLibCheck: true,
  };
  const host = ts.createCompilerHost(options);
  const getSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (name, languageVersion, ...rest) =>
    name.replaceAll('\\', '/') === filename
      ? ts.createSourceFile(name, source, languageVersion, true)
      : getSourceFile(name, languageVersion, ...rest);
  const program = ts.createProgram([filename], options, host);
  const diagnostics = ts.getPreEmitDiagnostics(program);
  assert.deepEqual(
    diagnostics.map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')),
    []
  );
});

test('email draft links expose only an ID and transfer data to another channel', async () => {
  const id = createEmailContentId();
  const href = buildSendEmailHref({ title: 'title', content: 'private', to: ['one'] }, id);
  try {
    assert.equal(href, `/send-email?email-content-id=${id}#content`);
    assert.deepEqual(await requestEmailDraft(id), {
      title: 'title',
      content: 'private',
      to: ['one'],
      cc: undefined,
      bcc: undefined,
    });
  } finally {
    releaseEmailDraftLink(id);
  }
});

test('email draft cleanup runs only after session storage succeeds', () => {
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  let cleaned = false;
  try {
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      value: {
        setItem() {
          throw new Error('storage full');
        },
      },
    });
    assert.throws(() => saveEmailDraftThen('draft-id', {}, () => (cleaned = true)), /storage full/);
    assert.equal(cleaned, false);

    let stored = false;
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      value: {
        setItem() {
          stored = true;
        },
      },
    });
    saveEmailDraftThen('draft-id', {}, () => {
      assert.equal(stored, true);
      cleaned = true;
    });
    assert.equal(cleaned, true);
  } finally {
    if (previousStorage) Object.defineProperty(globalThis, 'sessionStorage', previousStorage);
    else delete globalThis.sessionStorage;
  }
});
