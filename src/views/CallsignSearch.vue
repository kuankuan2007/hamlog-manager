<template>
  <div class="box">
    <h1>呼号搜索</h1>
    <p class="search-box">
      <KInputCallsign
        id="query"
        autofocus
        v-model="args.query"
        placeholder="输入呼号进行搜索"
        :enable-search="false"
      />
      <a
        :href="
          args.query
            ? `/new-log?callsign=${encodeURIComponent(args.query)}#rx-report`
            : '/new-log#callsign'
        "
        class="operation-button new-log-button"
        target="_blank"
        >新增通联记录</a
      >
    </p>
    <div class="result-box">
      <h2 v-url-hash-active="'search-results'">搜索结果</h2>
      <ul class="result-list" v-if="searchResult.length > 0" ref="resultListEle">
        <li v-for="item in searchResult" :key="item.callsign">
          <h3 v-url-hash-active="`search-results-${item.callsign}`" class="callsign-data data-mono">
            {{ item.callsign }}
          </h3>
          <p>
            <a
              :href="`/callsign/${item.callsign}`"
              class="operation-button detail-button"
              target="_blank"
              >详情</a
            >
            <a
              :href="`/new-log?callsign=${encodeURIComponent(item.callsign)}#rx-report`"
              class="operation-button new-log-button"
              target="_blank"
              >新增通联记录</a
            >
          </p>
          <CommunicationLogBasicTable :records="item.logs" time-field="time">
            <template #callsign="{ record }">
              <span class="callsign-data data-mono">{{ record.callsign }}</span>
            </template>
          </CommunicationLogBasicTable>
        </li>
      </ul>
      <p v-else>暂无搜索结果</p>
    </div>
  </div>
</template>
<script setup lang="ts">
import { searchCallsign } from '@/api/select';
import CommunicationLogBasicTable from '@/components/dataDisplay/CommunicationLogBasicTable.vue';
import KInputCallsign from '@/components/input/KInputCallsign.vue';
import { broadcastEventCenter } from '@/scripts/broadcast';
import { highlight } from '@/scripts/searchHighlight';
import type { CommunicationLogSearchResult } from '@schema/communicationLog';
import { getURLArgs, vUrlHashActive } from '@/scripts/url';

const args = getURLArgs({ query: { type: 'string' } });
const searchResult = ref<CommunicationLogSearchResult[]>([]);
const resultListEle = useTemplateRef<HTMLUListElement>('resultListEle');
function highlightCallsign(callsign: string) {
  const elements = resultListEle.value?.querySelectorAll('.callsign-data') || [];
  highlight(callsign, Array.from(elements), 'search-results');
}

let abortController: AbortController | null = null;
onScopeDispose(() => abortController?.abort());

function updateSearchResult(query: string) {
  abortController?.abort();
  const controller = new AbortController();
  abortController = controller;
  searchCallsign(query, controller)
    .then((res) => {
      if (!controller.signal.aborted && args.query === query) {
        searchResult.value = res;
      }
    })
    .catch((error: unknown) => {
      if (!controller.signal.aborted) console.error(error);
    });
}
watch(
  () => args.query,
  async (newVal) => {
    if (newVal) {
      updateSearchResult(newVal);
    } else {
      abortController?.abort();
      searchResult.value = [];
    }
  },
  { immediate: true }
);
onMounted(() => {
  highlightCallsign(args.query);
});
onUpdated(() => {
  highlightCallsign(args.query);
});
onUnmounted(
  broadcastEventCenter.onUpdate((data) => {
    if (data.type === 'log' && args.query) {
      updateSearchResult(args.query);
    }
  })
);
</script>
<style scoped lang="scss">
.search-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5em;
}
.box {
  padding: 1em;
}
.result-list li p {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5em;
}
.result-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.box *::highlight(search-results) {
  @include theme.use {
    color: theme.get('strong-color');
  }
}
</style>
