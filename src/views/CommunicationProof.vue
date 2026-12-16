<template>
  <div class="proof-page">
    <div class="screen-controls">
      <div class="proof-inputs">
        <div>
          <label>
            对方单位名称
            <input
              v-url-hash-focus="'recipient-organization'"
              class="recipient-input"
              v-model.trim="args.recipientOrganization"
              type="text"
              placeholder="请输入对方单位名称"
            />
          </label>
        </div>

        <div>
          <label>
            称呼
            <select v-url-hash-focus="'recipient-name'" v-model="args.recipientName">
              <option v-for="name in recipientNameList" :key="name" :value="name">
                {{ name }}
              </option>
            </select>
          </label>
        </div>

        <div>
          <KButton type="button" :disabled="printData.length === 0" @click="printProof">
            打印证明
          </KButton>
        </div>
      </div>

      <section class="log-picker">
        <h2 v-url-hash-active="'log-picker'">选择通联记录</h2>
        <div class="search-control">
          <div class="search-row">
            <label>
              按呼号搜索
              <input
                v-url-hash-focus="'callsign-search'"
                v-model.trim="args.search"
                type="search"
                placeholder="输入完整或部分呼号"
              />
            </label>
          </div>
          <div v-if="hasSearched" ref="searchPopover" class="search-popover">
            <p v-if="searchError" class="error">{{ searchError }}</p>
            <ul v-if="searchResults.length" class="search-results">
              <li v-for="result in searchResults" :key="result.callsign">
                <div class="callsign-heading">
                  <strong class="callsign-data data-mono">{{ result.callsign }}</strong>
                  <span
                    >{{
                      logsByCallsign[result.callsign]?.length ?? result.logs.length
                    }}
                    条记录</span
                  >
                </div>
                <ul v-if="logsByCallsign[result.callsign]?.length" class="log-options">
                  <li
                    v-for="record in logsByCallsign[result.callsign].slice(0, 3)"
                    :key="record.id"
                  >
                    <label>
                      <input
                        v-url-hash-focus="`record-selection-${record.id}`"
                        type="checkbox"
                        :checked="isSelected(record.id)"
                        @change="toggleRecord(record)"
                      />
                      <span>
                        <span class="data-mono">
                          {{ record.time }} · {{ record.frequency.toFixed(3) }} MHz ·
                          {{ record.mode }} · {{ record.rxReport }}/{{ record.txReport }}
                        </span>
                      </span>
                    </label>
                  </li>
                </ul>
                <details
                  v-if="(logsByCallsign[result.callsign]?.length ?? 0) > 3"
                  class="more-logs"
                >
                  <summary>
                    展开其余 {{ logsByCallsign[result.callsign].length - 3 }} 条记录
                  </summary>
                  <ul class="log-options">
                    <li v-for="record in logsByCallsign[result.callsign].slice(3)" :key="record.id">
                      <label>
                        <input
                          v-url-hash-focus="`record-selection-${record.id}`"
                          type="checkbox"
                          :checked="isSelected(record.id)"
                          @change="toggleRecord(record)"
                        />
                        <span>
                          <span class="data-mono">
                            {{ record.time }} · {{ record.frequency.toFixed(3) }} MHz ·
                            {{ record.mode }} · {{ record.rxReport }}/{{ record.txReport }}
                          </span>
                        </span>
                      </label>
                    </li>
                  </ul>
                </details>
              </li>
            </ul>
            <p v-else-if="!searchLoading && !searchError">没有匹配的呼号。</p>
          </div>
        </div>

        <section v-if="sortedPrintData.length" class="selected-logs">
          <h3 v-url-hash-active="'log-picker-selected'">已选 {{ sortedPrintData.length }} 条</h3>
          <ul>
            <li v-for="record in sortedPrintData" :key="record.id">
              <span class="data-mono">
                {{ record.callsign }} · {{ record.time }} · {{ record.frequency.toFixed(3) }} MHz
              </span>
              <KButton type="button" @click="removeRecord(record.id)">移除</KButton>
            </li>
          </ul>
        </section>
        <p v-if="error" class="error">{{ error }}</p>
      </section>
    </div>

    <article class="document">
      <h1>通联证明</h1>
      <p v-if="args.recipientOrganization" class="recipient">
        致{{ args.recipientOrganization }}：
      </p>
      <div class="proof-content">
        <p class="content">现就本台与{{ args.recipientName }}之间的业余无线电通联情况证明如下：</p>

        <h2 class="section-title level-one">一、通联记录</h2>
        <h3 class="section-title level-two">（一）记录明细</h3>
        <template v-if="printData.length > 0">
          <table>
            <thead>
              <tr>
                <th rowspan="2">序号</th>
                <th rowspan="2">通联时间</th>
                <th rowspan="2">对方呼号</th>
                <th rowspan="2">频率</th>
                <th rowspan="2">模式</th>
                <th colspan="2">信号报告</th>
                <th rowspan="2">编号</th>
              </tr>
              <tr>
                <th>收</th>
                <th>发</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(record, index) in sortedPrintData" :key="record.id">
                <td>{{ index + 1 }}</td>
                <td>{{ record.time }}</td>
                <td>{{ record.callsign }}</td>
                <td>{{ record.frequency.toFixed(3) }} MHz</td>
                <td>{{ record.mode }}</td>
                <td>{{ record.rxReport }}</td>
                <td>{{ record.txReport }}</td>
                <td>{{ record.id }}</td>
              </tr>
            </tbody>
          </table>
          <p class="content">
            以上共
            {{ printData.length }} 条记录。
          </p>
          <h3 class="section-title level-two">（二）记录说明</h3>
          <p class="content level-three">1. “通联时间”使用国际协调时（UTC）。</p>
          <p class="content level-three">
            2. “信号报告”中的“收”、“发”分别指本台接收到和发送出的信号报告。
          </p>
          <p class="content level-three">
            3. “编号”为本台日志中该条记录的标识，供检索、核对原始记录时使用。
          </p>
          <h3 class="section-title level-two">（三）记录来源</h3>
          <p class="content">
            上述记录均摘自本台业余无线电台日志。本台依照《业余无线电台管理办法》第三十六条的规定，如实记录通信时间、通信频率、通信模式和通信对象，并将日志保存两年以上。
          </p>

          <h2 class="section-title level-one">二、证明结论</h2>
          <p class="content">
            经核对，上述记录均依据本台日志如实摘录，与本台日志记载一致；本台确认其属实，并对其真实性负责。
          </p>
          <p class="content">原始日志由本台保存，如需核对，本台愿予协助。</p>
          <p class="content closing">特此证明。</p>
        </template>
        <p v-else-if="printLoading" class="loading" role="status" aria-live="polite">
          <span class="loading-indicator" aria-hidden="true"></span>
          正在加载已选通联记录…
        </p>
        <p v-else-if="!error" class="empty">请在页面上方搜索并选择通联记录。</p>
      </div>

      <div class="signature">
        <p class="certifier">出具人：{{ selfInfoData.communicationProofIssuer }}</p>
        <p>中国业余无线电台 {{ selfInfoData.callsign }}</p>
        <p class="date">{{ issueDate }}</p>
      </div>
    </article>
  </div>
</template>

<script setup lang="ts">
import KButton from '@/components/KButton.vue';

import type { CommunicationLog, CommunicationLogSearchResult } from '@schema/communicationLog';
import {
  searchCallsign,
  selectCommunicationLogById,
  selectCommunicationLogsByCallsign,
} from '@/api/select';
import { highlight } from '@/scripts/searchHighlight';
import { broadcastEventCenter } from '@/scripts/broadcast';
import { selfInfoData } from '@/scripts/selfInfo';
import { getURLArgs, vUrlHashFocus, vUrlHashActive } from '@/scripts/url';

const args = getURLArgs({
  ids: { type: 'array' },
  recipientOrganization: { type: 'string' },
  recipientName: { type: 'choice', values: ['友台', '您', '贵单位'], default: '友台' },
  search: { type: 'string' },
});
const printData = ref<CommunicationLog[]>([]);
const sortedPrintData = computed(() =>
  printData.value.toSorted((a, b) => a.sequenceNumber - b.sequenceNumber)
);
const error = ref('');
const printLoading = ref(false);
const searchResults = ref<CommunicationLogSearchResult[]>([]);
const searchError = ref('');
const searchLoading = ref(false);
const hasSearched = ref(false);
const logsByCallsign = ref<Record<string, CommunicationLog[]>>({});
const searchPopover = useTemplateRef<HTMLDivElement>('searchPopover');

const recipientNameList = ['您', '贵单位', '友台'] as const;

let requestVersion = 0;
let searchController: AbortController | undefined;
let recordsController: AbortController | undefined;
onScopeDispose(() => {
  requestVersion++;
  searchController?.abort();
  recordsController?.abort();
});

const now = new Date();
const issueDate = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`;

watch(
  () => args.ids.join(','),
  async (value) => {
    recordsController?.abort();
    recordsController = new AbortController();
    const currentVersion = ++requestVersion;
    const selectedIds = printData.value.map((record) => record.id).join(',');
    if (value === selectedIds) {
      printLoading.value = false;
      return;
    }

    printData.value = [];
    error.value = '';
    printLoading.value = Boolean(value);

    if (!value) {
      return;
    }

    const idTexts = value.split(',');
    const ids = idTexts.map(Number);
    if (
      idTexts.some((id) => !/^\d+$/.test(id)) ||
      ids.some((id) => !Number.isSafeInteger(id) || id <= 0)
    ) {
      error.value = '参数 ids 格式无效，请使用正整数 ID 并以英文逗号分隔。';
      printLoading.value = false;
      return;
    }

    const uniqueIds = [...new Set(ids)];
    try {
      const results = await Promise.all(
        uniqueIds.map((id) => selectCommunicationLogById(id, recordsController?.signal))
      );
      if (currentVersion !== requestVersion) return;

      const missingIds = uniqueIds.filter((_, index) => results[index] === null);
      if (missingIds.length > 0) {
        error.value = `未找到通联日志 ID：${missingIds.join(', ')}`;
        return;
      }

      printData.value = results.filter((record): record is CommunicationLog => record !== null);
    } catch (loadError) {
      if (currentVersion !== requestVersion) return;
      error.value = loadError instanceof Error ? loadError.message : String(loadError);
    } finally {
      if (currentVersion === requestVersion) printLoading.value = false;
    }
  },
  { immediate: true }
);

async function searchLogs(): Promise<void> {
  const query = args.search.trim();
  searchController?.abort();
  searchController = undefined;
  searchLoading.value = false;
  searchError.value = '';
  hasSearched.value = Boolean(query);
  if (!query) return;

  const controller = new AbortController();
  searchController = controller;
  searchLoading.value = true;
  try {
    const results = await searchCallsign(query, controller);
    if (controller.signal.aborted) return;

    const logs = await Promise.all(
      results.map(
        async ({ callsign }) =>
          [callsign, await selectCommunicationLogsByCallsign(callsign, controller)] as const
      )
    );
    if (controller.signal.aborted) return;
    logsByCallsign.value = Object.fromEntries(logs);
    searchResults.value = results;
  } catch (searchLoadError) {
    if (!controller.signal.aborted) {
      searchError.value =
        searchLoadError instanceof Error ? searchLoadError.message : String(searchLoadError);
    }
  } finally {
    if (searchController === controller) searchLoading.value = false;
  }
}

watch(
  () => args.search,
  () => {
    void searchLogs();
  },
  { immediate: true }
);

function highlightSearchResults(): void {
  const elements = searchPopover.value?.querySelectorAll('.callsign-data') ?? [];
  highlight(args.search, Array.from(elements), 'search-results');
}

onMounted(highlightSearchResults);
onUpdated(highlightSearchResults);
onUnmounted(
  broadcastEventCenter.onUpdate((data) => {
    if (data.type === 'log' && args.search.trim()) {
      void searchLogs();
    }
  })
);

function isSelected(id: number): boolean {
  return args.ids.includes(String(id));
}

function toggleRecord(record: CommunicationLog): void {
  error.value = '';
  if (isSelected(record.id)) {
    removeRecord(record.id);
    return;
  }
  args.ids = [...args.ids, String(record.id)];
}

function removeRecord(id: number): void {
  error.value = '';
  args.ids = args.ids.filter((selectedId) => selectedId !== String(id));
}

async function printProof(): Promise<void> {
  await document.fonts.ready;
  window.print();
}
</script>

<style scoped lang="scss">
@use '@/assets/fonts/font-defines.scss' as fonts;

$document-line: 28.8pt;

@page {
  size: A4;
  margin: 3.7cm 2.6cm 3.5cm 2.8cm;
}

.proof-page {
  padding: 1rem;
}

.screen-controls {
  display: grid;
  gap: 1rem;
  margin: 0 auto 1rem;
  max-width: 21cm;

  label {
    display: grid;
    gap: 0.25rem;
  }

  input[type='text'],
  input[type='search'] {
    width: min(90%, 26rem);
  }

  .k-button {
    padding: 0.25rem 0.5em;
    font-size: 0.8em;
    cursor: pointer;
    white-space: nowrap;
  }

  .k-button:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }

  .error {
    margin: 0;
    @include theme.use {
      color: theme.get('strong-color');
    }
  }
}

.proof-inputs,
.search-row {
  display: flex;
  align-items: end;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.search-control {
  position: relative;
  width: fit-content;
  max-width: 100%;
}

.search-popover {
  display: none;
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 10;
  box-sizing: border-box;
  width: min(34rem, calc(100vw - 2rem));
  max-height: min(60vh, 24rem);
  overflow: auto;
  padding: 0.25rem 0.5rem;
  border: 1px solid;
  border-radius: 0.25rem;
  font-size: 0.875rem;
  line-height: 1.35;

  @include theme.use {
    color: theme.get('color');
    background-color: theme.get('background');
    border-color: theme.mix('color', 'background', 50%);
    box-shadow: 0 0.25rem 0.75rem theme.mix('color', 'background', 50%, 18%);
  }

  > p {
    margin: 0.25rem 0;
  }
}

.search-control:has(input[type='search']:focus) .search-popover,
.search-control:has(input[type='search']:active) .search-popover,
.search-popover:focus-within,
.search-popover:hover {
  display: block;
}

.search-popover *::highlight(search-results) {
  @include theme.use {
    color: theme.get('strong-color');
  }
}

.log-picker {
  padding-top: 0.75rem;
  border-top: 1px solid;

  @include theme.use {
    border-color: theme.mix('color', 'background', 50%);
  }

  h2,
  h3 {
    margin: 0 0 0.5rem;
    font-size: 1rem;
  }
}

.search-results,
.log-options,
.selected-logs ul {
  list-style: none;
  padding: 0;
  margin: 0.5rem 0 0;
}

.search-popover .search-results {
  margin-top: 0;
}

.search-results > li {
  padding: 0.2rem 0;
  border-bottom: 1px solid;

  @include theme.use {
    border-color: theme.mix('color', 'background', 50%);
  }
}

.search-results > li:last-child {
  border-bottom: none;
}

.callsign-heading {
  display: flex;
  align-items: baseline;
  gap: 0.375rem;
  padding: 0.125rem 0;
}

.log-options {
  padding-left: 0.75rem;

  label {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.125rem 0;
  }
}

.more-logs {
  summary {
    padding: 0.125rem 0;
    cursor: pointer;
  }
}

.selected-logs {
  margin-top: 1rem;

  li {
    display: flex;
    margin: 0.25rem 0;
    align-items: center;
    justify-content: space-between;
  }
}

.document {
  box-sizing: border-box;
  width: 21cm;
  min-height: 29.7cm;
  max-width: 100%;
  margin: 0 auto;
  padding: 3.7cm 2.6cm 3.5cm 2.8cm;
  border: 1px solid;
  font-family: fonts.$font-document-fangsong;
  font-size: 16pt;
  line-height: $document-line;

  @include theme.use {
    color: theme.get('color');
    border-color: theme.get('color');
  }

  h1 {
    margin: ($document-line * 2) 0 $document-line;
    text-align: center;
    font-family: fonts.$font-document-xiaobiaosong;
    font-size: 22pt;
    font-weight: 400;
    line-height: $document-line;
  }

  .recipient {
    text-indent: 0;
  }

  p {
    margin: 0;
  }

  .content {
    text-indent: 2em;
  }

  .nowrap {
    white-space: nowrap;
  }

  .section-title {
    margin: 0;
    font-size: inherit;
    font-weight: 400;
    text-indent: 0;
  }

  .level-one {
    font-family: fonts.$font-document-heiti;
  }

  .level-two {
    font-family: fonts.$font-document-kaiti;
  }

  .level-three {
    font-family: fonts.$font-document-fangsong;
  }

  table {
    width: 100%;
    margin: 14pt 0;
    border-collapse: collapse;
    font-family: fonts.$font-document-fangsong;
    font-size: 12pt;
    line-height: 22pt;

    th,
    td {
      padding: 0 2pt;
      @include theme.use {
        border-color: theme.get('color');
      }
      text-align: center;
      font-weight: 400;
    }

    th {
      white-space: nowrap;
    }

    tr {
      break-inside: avoid;
    }
  }

  .empty {
    text-align: center;
    border: 1px solid;
    @include theme.use {
      border-color: theme.get('strong-color');
      color: theme.get('strong-color');
    }
  }

  .loading {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5em;
    border: 1px solid;
    @include theme.use {
      border-color: theme.mix('color', 'background', 50%);
      color: theme.get('color');
    }
  }

  .loading-indicator {
    width: 0.8em;
    height: 0.8em;
    border: 0.12em solid currentColor;
    border-right-color: transparent;
    border-radius: 50%;
    animation: proof-loading-spin 0.8s linear infinite;
  }

  .signature {
    margin-top: $document-line;
    width: fit-content;
    margin-left: auto;
    margin-right: 2em;
    text-align: right;

    .certifier {
      margin-bottom: $document-line;
    }

    .date {
      text-align: right;
    }
  }
}

@keyframes proof-loading-spin {
  to {
    transform: rotate(360deg);
  }
}

@media print {
  .proof-page {
    padding: 0;
  }

  .screen-controls {
    display: none;
  }

  .document {
    width: unset;
    min-height: 0;
    max-width: none;
    height: unset;
    margin: 0;
    padding: 0;
    border: none;
  }

  html[data-theme] .document {
    color: #000;
  }

  .document h2,
  .document h3 {
    break-after: avoid;
  }

  .document table thead {
    display: table-header-group;
  }

  .document table tr {
    break-inside: avoid;
  }

  .document .signature {
    break-inside: avoid;
    page-break-inside: avoid;
  }
}

@media screen and (max-width: 600px) {
  .document {
    min-height: 0;
    padding: 2rem 1.25rem;
  }

  .selected-logs li {
    align-items: flex-start;
  }
}
</style>
