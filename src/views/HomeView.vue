<template>
  <div class="box">
    <div class="button-list">
      <KButton @click="toggleCallsignVisibility">
        {{ showCallsign ? '隐藏呼号' : '显示呼号' }}
      </KButton>
      <KButton @click="hideUHF = !hideUHF">
        {{ hideUHF ? '显示U段' : '隐藏U段' }}
      </KButton>
      <KButton class="export-button" @click="exportCsv">导出 CSV</KButton>
      <KButton link="/new-log#callsign" target="_blank">新建日志</KButton>
      <KButton link="/callsign-search" target="_blank">呼号搜索</KButton>
      <KButton link="/address-list#address-select" target="_blank">地址列表</KButton>
      <KButton link="/qsl-manager" target="_blank">QSL 管理</KButton>
      <KButton link="/communication-proof#recipient-organization" target="_blank">通联证明</KButton>
    </div>
    <CommunicationLogTable
      :records="displayedCommunicationLogs"
      :show-id="!hideUHF"
      :show-qsl-status="true"
      :show-address="true"
      :show-summary="false"
    >
      <template #callsign="{ record }">
        <RouterLink
          v-if="showCallsign"
          :to="`/callsign/${encodeURIComponent(record.callsign)}#log-id-${record.id}`"
        >
          <span class="data-mono">{{ record.callsign }}</span>
        </RouterLink>
        <span v-else class="data-mono">XXXXXX</span>
      </template>
    </CommunicationLogTable>
    <div ref="loadMoreTarget" class="load-more" role="status" aria-live="polite">
      {{ isLoading ? '加载中' : hasMore ? '下拉加载更多' : '没有更多了' }}
    </div>
  </div>
</template>
<script setup lang="ts">
import type { CommunicationLog } from '@schema/communicationLog';
import KButton from '@/components/KButton.vue';
import CommunicationLogTable from '@/components/dataDisplay/CommunicationLogTable.vue';
import { selectCommunicationLogs } from '@/api/select';
import { broadcastEventCenter } from '@/scripts/broadcast';
import { getURLArgs } from '@/scripts/url';
import { downloadCsv } from '@/scripts/csv';

const args = getURLArgs({
  showCallsign: { type: 'choice', values: ['true', 'false'], default: 'true' },
});
const showCallsign = computed(() => args.showCallsign === 'true');
const communicationLogList = ref<CommunicationLog[]>([]);
const hideUHF = ref(false);
const loadMoreTarget = ref<HTMLElement | null>(null);
const isLoading = ref(false);
const currentPage = ref(0);
const totalCount = ref(0);
const pageSize = 100;
const isExporting = ref(false);
let requestGeneration = 0;
const hasMore = computed(() => communicationLogList.value.length < totalCount.value);

function getDisplayedRecords(records: CommunicationLog[]): CommunicationLog[] {
  if (!hideUHF.value) return records;
  const filteredRecords = records.filter(
    (record) => record.frequency < 300 || record.frequency >= 3000
  );
  return filteredRecords.map((record, index) => ({
    ...record,
    sequenceNumber: filteredRecords.length - index,
  }));
}

const displayedCommunicationLogs = computed(() =>
  getDisplayedRecords(communicationLogList.value)
);

function toggleCallsignVisibility(): void {
  args.showCallsign = showCallsign.value ? 'false' : 'true';
}

async function exportCsv(): Promise<void> {
  if (isExporting.value) return;
  isExporting.value = true;
  try {
    const firstPage = await selectCommunicationLogs(1, pageSize);
    const records = [...firstPage.items];
    const pageCount = Math.ceil(firstPage.total / pageSize);
    for (let page = 2; page <= pageCount; page += 1) {
      const result = await selectCommunicationLogs(page, pageSize);
      records.push(...result.items);
    }

    const headers = [
      ...(!hideUHF.value ? ['ID'] : []),
      '序号',
      '时间',
      '呼号',
      '频率',
      '模式',
      'RST RX',
      'RST TX',
      'QSL 收',
      'QSL 发',
      '地址',
    ];
    const rows = getDisplayedRecords(records).map((record) => [
      ...(!hideUHF.value ? [record.id] : []),
      record.sequenceNumber,
      record.time,
      showCallsign.value ? record.callsign : 'XXXXXX',
      record.frequency.toFixed(3),
      record.mode,
      record.rxReport,
      record.txReport,
      record.qslReceived ? '是' : '-',
      record.qslSent ? '是' : '-',
      record.hasAddress ? '是' : '-',
    ]);
    downloadCsv(
      `communication-logs-${new Date().toISOString().slice(0, 10)}.csv`,
      [headers, ...rows]
    );
  } catch (error) {
    console.error('Error exporting communication logs:', error);
  } finally {
    isExporting.value = false;
  }
}

async function loadCommunicationLogs(reset = false): Promise<void> {
  if (isLoading.value && !reset) return;
  if (!reset && !hasMore.value) return;

  const generation = reset ? ++requestGeneration : requestGeneration;
  if (reset) {
    currentPage.value = 0;
    totalCount.value = 0;
    communicationLogList.value = [];
  }

  const nextPage = reset ? 1 : currentPage.value + 1;
  isLoading.value = true;
  try {
    const logs = await selectCommunicationLogs(nextPage, pageSize);
    if (generation !== requestGeneration) return;
    communicationLogList.value = reset
      ? logs.items
      : [...communicationLogList.value, ...logs.items];
    currentPage.value = logs.page;
    totalCount.value = logs.total;
  } catch (error) {
    if (generation === requestGeneration) {
      console.error('Error fetching communication logs:', error);
    }
  } finally {
    if (generation === requestGeneration) isLoading.value = false;
  }
}

const observer = new IntersectionObserver(
  ([entry]) => {
    if (entry?.isIntersecting) void loadCommunicationLogs();
  },
  { rootMargin: '0px 0px 240px 0px' }
);

onMounted(() => {
  if (loadMoreTarget.value) observer.observe(loadMoreTarget.value);
  void loadCommunicationLogs(true);
});

const stopListening = broadcastEventCenter.onUpdate((data) => {
  if (data.type === 'log') {
    void loadCommunicationLogs(true);
  }
});

onUnmounted(() => {
  observer.disconnect();
  stopListening();
});
</script>
<style scoped lang="scss">
.box {
  position: relative;
  padding: 1em;
}

.load-more {
  padding: 1em;
  text-align: center;
  @include theme.use {
    color: theme.mix('color', 'active-color', 50%);
  }
}

.button-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5em;
  padding: 0.5em;

  .export-button {
    min-width: 6.5em;
  }
}
</style>
