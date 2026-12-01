<template>
  <div class="table-wrapper">
    <table>
      <thead>
        <tr>
          <th>{{ getShowText('callsign') }}</th>
          <th>{{ getShowText('postalCode') }}</th>
          <th>{{ getShowText('address') }}</th>
          <th>{{ getShowText('recipientName') }}</th>
          <th>{{ getShowText('updatedAt') }}</th>
          <th>{{ getShowText('updatedBy') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="record in records" :key="record.callsign + record.updatedBy">
          <td class="data-mono">{{ record.callsign }}</td>
          <td class="data-mono">{{ record.postalCode }}</td>
          <td>{{ record.address }}</td>
          <td>{{ record.recipientName ?? '—' }}</td>
          <td class="data-mono">{{ record.updatedAt }}</td>
          <td>{{ formatUpdatedBy(record.updatedBy) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import type { Address } from '@schema/address';
import getShowText from '@/scripts/showText';
import { formatUpdatedBy } from '@/scripts/selfInfo';

defineProps<{
  records: Address[];
}>();
</script>

<style scoped lang="scss">
.table-wrapper {
  overflow-x: auto;
}
</style>
