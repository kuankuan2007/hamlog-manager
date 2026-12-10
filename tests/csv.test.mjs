import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createJiti } from 'jiti';

const jiti = createJiti(import.meta.url);
const { serializeCsv } = await jiti.import('../src/scripts/csv.ts');

test('CSV serialization quotes fields and escapes quotes and line breaks', () => {
  assert.equal(
    serializeCsv([
      ['呼号', '备注'],
      ['K1ABC', '他说"你好"\r\n第二行'],
      [null, undefined],
    ]),
    '"呼号","备注"\r\n"K1ABC","他说""你好""\r\n第二行"\r\n"",""'
  );
});
