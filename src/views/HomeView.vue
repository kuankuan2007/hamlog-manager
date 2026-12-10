<template>
  <div class="box">
    <div class="button-list">
      <button @click="toggleCallsignVisibility">
        {{ showCallsign ? '隐藏呼号' : '显示呼号' }}
      </button>
      <button @click="hideUHF = !hideUHF">
        {{ hideUHF ? '显示U段' : '隐藏U段' }}
      </button>
      <a href="/new-log#callsign" target="_blank">新建日志</a>
      <a href="/callsign-search" target="_blank">呼号搜索</a>
      <a href="/address-list#address-select" target="_blank">地址列表</a>
      <a href="/qsl-manager" target="_blank">QSL 管理</a>
      <a href="/communication-proof#recipient-organization" target="_blank">通联证明</a>
    </div>
    <CommunicationLogTable
      :records="displayedCommunicationLogs"
      :show-id="!hideUHF"
      :show-qsl-status="true"
      :show-address="true"
      :show-summary="false"
    >
      <template #callsign="{ record }">
        <span class="data-mono">{{ showCallsign ? record.callsign : 'XXXXXX' }}</span>
      </template>
    </CommunicationLogTable>
  </div>
</template>
<script setup lang="ts">
import type { CommunicationLog } from '@schema/communicationLog';
import CommunicationLogTable from '@/components/dataDisplay/CommunicationLogTable.vue';
import { selectCommunicationLogs } from '@/api/select';
import { broadcastEventCenter } from '@/scripts/broadcast';
import { getURLArgs } from '@/scripts/url';

const args = getURLArgs({
  showCallsign: { type: 'choice', values: ['true', 'false'], default: 'true' },
});
const showCallsign = computed(() => args.showCallsign === 'true');
const communicationLogList = ref<CommunicationLog[]>([]);
const hideUHF = ref(false);
const displayedCommunicationLogs = computed(() => {
  if (!hideUHF.value) return communicationLogList.value;
  const records = communicationLogList.value.filter(
    (record) => record.frequency < 300 || record.frequency >= 3000
  );
  return records.map((record, index) => ({ ...record, sequenceNumber: records.length - index }));
});

function toggleCallsignVisibility(): void {
  args.showCallsign = showCallsign.value ? 'false' : 'true';
}

async function loadCommunicationLogs(): Promise<void> {
  try {
    const logs = await selectCommunicationLogs();
    communicationLogList.value = logs.items;
  } catch (error) {
    console.error('Error fetching communication logs:', error);
  }
}

loadCommunicationLogs();

onUnmounted(
  broadcastEventCenter.onUpdate((data) => {
    if (data.type === 'log') {
      void loadCommunicationLogs();
    }
  })
);
</script>
<style scoped lang="scss">
.box {
  position: relative;
  padding: 1em;
}

.button-list {
  padding: 0.5em;

  a,
  button {
    padding: 0.2em 0.5em;
    border-radius: 4px;
    border: 1px solid;
    background-color: transparent;
    margin-left: 0.5em;
    text-decoration: none;
    font-size: 1em;
    @include theme.use {
      color: theme.mix('color', 'active-color', 50%);
      border-color: theme.mix('color', 'active-color', 50%);
    }
  }
}
</style>
