<template>
  <div class="box">
    <form action="" @submit.prevent="formSubmit">
      <header class="page-header">
        <h1>地址列表</h1>
        <a href="/new-address#callsign" target="_blank">新增地址</a>
        <button type="submit">打印</button>
      </header>

      <p v-if="error" class="error">加载失败：{{ error }}</p>

      <div class="table-wrapper" v-if="addresses.length">
        <table>
          <thead>
            <tr>
              <th></th>
              <th>呼号</th>
              <th>邮政编码</th>
              <th>地址</th>
              <th>收件人</th>
              <th>更新时间</th>
              <th>提供者</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(address, index) in addresses" :key="address.callsign + address.updatedBy">
              <td class="align-center">
                <input
                  v-url-hash-focus="
                    index === 0
                      ? 'address-select'
                      : `address-select-${encodeURIComponent(address.callsign)}-${encodeURIComponent(address.updatedBy)}`
                  "
                  v-model="args.callsigns"
                  type="checkbox"
                  name="callsigns"
                  :value="address.callsign"
                />
              </td>
              <td class="align-left">
                <RouterLink
                  :to="`/callsign/${encodeURIComponent(address.callsign)}#address-id-${encodeURIComponent(address.updatedBy)}`"
                >
                  <span class="data-mono">{{ address.callsign }}</span>
                </RouterLink>
              </td>
              <td class="data-mono align-left">{{ address.postalCode }}</td>
              <td class="align-right">{{ address.address }}</td>
              <td class="align-right">{{ address.recipientName ?? '—' }}</td>
              <td class="data-mono align-right">{{ address.updatedAt }}</td>
              <td class="align-left">{{ formatUpdatedBy(address.updatedBy) }}</td>
              <td class="align-left">
                <a
                  :href="`/edit-address?callsign=${encodeURIComponent(address.callsign)}#postal-code`"
                  target="_blank"
                >
                  更新
                </a>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else-if="!loading">暂无地址记录</p>
    </form>
  </div>
</template>

<script setup lang="ts">
import { selectAllAddresses } from '@/api/select';
import type { Address } from '@schema/address';
import { broadcastEventCenter } from '@/scripts/broadcast';
import { formatUpdatedBy } from '@/scripts/selfInfo';
import { getURLArgs, vUrlHashFocus } from '@/scripts/url';

const args = getURLArgs({ callsigns: { type: 'array' } });
const addresses = ref<Address[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);

async function loadAddresses(): Promise<void> {
  loading.value = true;
  error.value = null;
  try {
    addresses.value = await selectAllAddresses();
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : String(reason);
  } finally {
    loading.value = false;
  }
}

loadAddresses();

onUnmounted(
  broadcastEventCenter.onUpdate((data) => {
    if (data.type === 'address') {
      void loadAddresses();
    }
  })
);

function formSubmit(): void {
  if (args.callsigns.length === 0) {
    alert('请选择要打印的地址。');
    return;
  }
  window.open(`/address-print?callsigns=${encodeURIComponent(args.callsigns.join(','))}`, '_blank');
}
</script>

<style scoped lang="scss">
.box {
  padding: 1em;
}

.page-header {
  margin-bottom: 1em;

  a,
  button {
    padding: 0.2em 0.5em;
    border: 1px solid;
    border-radius: 4px;
    background: transparent;
    text-decoration: none;
    font-size: 1em;
    margin-right: 0.5em;
    cursor: pointer;
    @include theme.use {
      color: theme.mix('color', 'active-color', 50%);
      border-color: theme.mix('color', 'active-color', 50%);
    }
  }
}

.table-wrapper {
  overflow-x: auto;
}
</style>
