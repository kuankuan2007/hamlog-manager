<template>
  <div class="table-wrapper">
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>{{ getShowText('callsign') }}</th>
          <th>{{ getShowText('sentAt') }}</th>
          <th>{{ getShowText('confirmedAt') }}</th>
          <th>{{ getShowText('status') }}</th>
          <th>{{ getShowText('trackingNumber') }}</th>
          <th v-if="showActions">{{ actionLabel }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="record in records"
          :key="record.id"
          v-url-hash-active="`qsl-send-id-${record.id}`"
        >
          <td class="data-mono align-right">{{ record.id }}</td>
          <td class="data-mono align-left">
            <RouterLink
              v-if="linkCallsign"
              :to="`/callsign/${encodeURIComponent(record.callsign)}#qsl-send-id-${record.id}`"
            >
              {{ record.callsign }}
            </RouterLink>
            <span v-else>{{ record.callsign }}</span>
          </td>
          <td class="data-mono align-right">{{ record.sentAt }}</td>
          <td class="data-mono align-right">{{ record.confirmedAt ?? '—' }}</td>
          <td class="align-center">{{ formatStatusValue(record.status) }}</td>
          <td class="data-mono align-left">{{ record.trackingNumber ?? '—' }}</td>
          <td v-if="showActions" class="align-left">
            <DataActionBar :actions="getActions(record)" />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import type { QSLSend, QSLSendStatus } from '@schema/qsl';
import DataActionBar, { type DataAction } from '@/components/dataDisplay/DataActionBar.vue';
import { buildEmailPrepareHref } from '@/scripts/sendEmail';
import getShowText from '@/scripts/showText';
import { vUrlHashActive } from '@/scripts/url';

const props = withDefaults(
  defineProps<{
    records: QSLSend[];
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

function formatStatusValue(status: QSLSendStatus | null): string {
  if (status === 'received') return '已收到';
  if (status === 'returned') return '已退回';
  if (status === 'not_received') return '未收到';
  return '待确认';
}

function getActions(record: QSLSend): DataAction[] {
  return [
    {
      label: record.confirmedAt === null ? '确认' : '更新',
      href: `/confirm-qsl-send?id=${record.id}#status`,
      target: '_blank',
    },
    {
      label: '发送邮件',
      href: buildEmailPrepareHref({ qslSendId: record.id }),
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
