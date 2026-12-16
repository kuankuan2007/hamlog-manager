<template>
  <div class="table-wrapper">
    <table>
      <thead>
        <tr>
          <th rowspan="2" v-if="showId">{{ getShowText('id') }}</th>
          <th rowspan="2">{{ getShowText('sequenceNumber') }}</th>
          <th rowspan="2">{{ getShowText('time') }}</th>
          <th rowspan="2" v-if="showCallsign">{{ getShowText('callsign') }}</th>
          <th rowspan="2">{{ getShowText('frequency') }}</th>
          <th rowspan="2">{{ getShowText('mode') }}</th>
          <th colspan="2">{{ getShowText('rst') }}</th>
          <th colspan="2" v-if="showQslStatus">{{ getShowText('qsl') }}</th>
          <th rowspan="2" v-if="showAddress">{{ getShowText('address') }}</th>
          <th rowspan="2" v-if="showSummary">{{ getShowText('summary') }}</th>
          <th rowspan="2" v-if="showActions">{{ actionLabel }}</th>
        </tr>
        <tr>
          <th>{{ getShowText('rx') }}</th>
          <th>{{ getShowText('tx') }}</th>

          <th rowspan="2" v-if="showQslStatus">
            {{ getShowText('received') }}
          </th>
          <th rowspan="2" v-if="showQslStatus">{{ getShowText('sent') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="record in records"
          :key="record.id"
          v-url-hash-active="rowIdPrefix ? `${rowIdPrefix}${record.id}` : undefined"
        >
          <td v-if="showId" class="data-mono align-right">{{ record.id }}</td>
          <td class="data-mono align-right">{{ record.sequenceNumber }}</td>
          <td class="data-mono align-right">{{ record.time }}</td>
          <td v-if="showCallsign" class="align-left">
            <slot name="callsign" :record="record">
              <RouterLink
                v-if="linkCallsign"
                :to="`/callsign/${encodeURIComponent(record.callsign)}#${rowIdPrefix || 'log-id-'}${record.id}`"
              >
                <span class="data-mono">{{ record.callsign }}</span>
              </RouterLink>
              <span v-else class="data-mono">{{ record.callsign }}</span>
            </slot>
          </td>
          <td class="data-mono align-right">{{ record.frequency.toFixed(3) }}</td>
          <td class="align-center">{{ record.mode }}</td>
          <td class="data-mono align-left">{{ record.rxReport }}</td>
          <td class="data-mono align-left">{{ record.txReport }}</td>
          <td v-if="showQslStatus" class="align-center">{{ record.qslReceived ? '是' : '-' }}</td>
          <td v-if="showQslStatus" class="align-center">{{ record.qslSent ? '是' : '-' }}</td>
          <td v-if="showAddress" class="align-center">{{ record.hasAddress ? '是' : '-' }}</td>
          <td v-if="showSummary" class="align-right">{{ record.summary ?? '—' }}</td>
          <td v-if="showActions" class="align-left">
            <DataActionBar :actions="getActions(record)" />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import type { CommunicationLog } from '@schema/communicationLog';
import DataActionBar, { type DataAction } from '@/components/dataDisplay/DataActionBar.vue';
import { buildEmailPrepareHref } from '@/scripts/sendEmail';
import getShowText from '@/scripts/showText';
import { vUrlHashActive } from '@/scripts/url';

const props = withDefaults(
  defineProps<{
    records: CommunicationLog[];
    showId?: boolean;
    showCallsign?: boolean;
    linkCallsign?: boolean;
    showSummary?: boolean;
    showQslStatus?: boolean;
    showAddress?: boolean;
    rowIdPrefix?: string;
    actionLabel?: string;
    showActions?: boolean;
  }>(),
  {
    showId: true,
    showCallsign: true,
    linkCallsign: false,
    showSummary: true,
    showQslStatus: false,
    showAddress: false,
    rowIdPrefix: '',
    actionLabel: '操作',
    showActions: true,
  }
);

const {
  records,
  showId,
  showCallsign,
  linkCallsign,
  showSummary,
  showQslStatus,
  showAddress,
  rowIdPrefix,
  actionLabel,
  showActions,
} = toRefs(props);

function getActions(record: CommunicationLog): DataAction[] {
  return [
    {
      label: '新建',
      href: `/new-log?callsign=${encodeURIComponent(record.callsign)}#rx-report`,
      target: '_blank',
    },
    {
      label: '发送邮件',
      href: buildEmailPrepareHref({ communicationLogId: record.id }),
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
