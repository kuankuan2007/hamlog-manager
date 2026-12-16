<template>
  <div class="table-wrapper">
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>{{ getShowText('callsign') }}</th>
          <th>{{ getShowText('receivedAt') }}</th>
          <th v-if="showActions">{{ actionLabel }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="record in records"
          :key="record.id"
          v-url-hash-active="`qsl-receive-id-${record.id}`"
        >
          <td class="data-mono align-right">{{ record.id }}</td>
          <td class="data-mono align-left">
            <RouterLink
              v-if="linkCallsign"
              :to="`/callsign/${encodeURIComponent(record.callsign)}#qsl-receive-id-${record.id}`"
            >
              {{ record.callsign }}
            </RouterLink>
            <span v-else>{{ record.callsign }}</span>
          </td>
          <td class="data-mono align-right">{{ record.receivedAt }}</td>
          <td v-if="showActions" class="align-left">
            <DataActionBar :actions="getActions(record)" />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import type { QSLReceive } from '@schema/qsl';
import DataActionBar, { type DataAction } from '@/components/dataDisplay/DataActionBar.vue';
import { buildEmailPrepareHref } from '@/scripts/sendEmail';
import getShowText from '@/scripts/showText';
import { vUrlHashActive } from '@/scripts/url';

const props = withDefaults(
  defineProps<{
    records: QSLReceive[];
    linkCallsign?: boolean;
    actionLabel?: string;
    showActions?: boolean;
  }>(),
  {
    linkCallsign: false,
    actionLabel: '操作',
    showActions: true,
  }
);

const { records, linkCallsign, actionLabel, showActions } = toRefs(props);

function getActions(record: QSLReceive): DataAction[] {
  return [
    {
      label: '发送邮件',
      href: buildEmailPrepareHref({ qslReceiveId: record.id }),
      target: '_blank',
    },
  ];
}
</script>

<style scoped lang="scss">
@use '@/styles/theme.scss' as *;

.table-wrapper {
  overflow-x: auto;
}

tr.url-hash-active > td {
  @include theme.use {
    background: color.mix(theme.get('strong-color'), theme.get('background'), 20%);
  }
}
</style>
