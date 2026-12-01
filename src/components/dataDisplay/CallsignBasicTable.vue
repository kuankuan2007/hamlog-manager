<template>
  <div class="table-wrapper">
    <table>
      <thead>
        <tr>
          <th>{{ getShowText('callsign') }}</th>
          <th>{{ getShowText('communicationCount') }}</th>
          <th>{{ getShowText('lastCommunicationAt') }}</th>
          <th>{{ getShowText('firstCommunicationAt') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="data-mono">{{ record.callsign }}</td>
          <td class="data-mono">{{ record.communicationCount }}</td>
          <td class="data-mono">{{ record.lastCommunicationAt ?? '—' }}</td>
          <td class="data-mono">{{ record.firstCommunicationAt ?? '—' }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import type { CallsignDetail } from '@schema/communicationLog';
import getShowText from '@/scripts/showText';

defineProps<{
  record: CallsignDetail['basic'];
}>();
</script>

<style scoped lang="scss">
.table-wrapper {
  overflow-x: auto;
}
</style>
