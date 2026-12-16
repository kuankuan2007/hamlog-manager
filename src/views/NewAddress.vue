<template>
  <div class="box">
    <h1>新建地址</h1>
    <form @submit.prevent="submitForm">
      <p>
        呼号：
        <KInputCallsign id="callsign" required v-model="args.callsign" />
      </p>
      <p>
        邮政编码：
        <input
          v-url-hash-focus="'postalCode'"
          class="data-mono"
          type="text"
          name="postalCode"
          required
          v-model="args.postalCode"
        />
      </p>
      <p>
        地址：
        <input
          v-url-hash-focus="'address'"
          type="text"
          name="address"
          required
          v-model="args.address"
        />
      </p>
      <p>
        收件人姓名：
        <input
          v-url-hash-focus="'recipientName'"
          type="text"
          name="recipientName"
          v-model="args.recipientName"
        />
      </p>
      <p>
        <label>
          <input type="checkbox" v-model="args.addAnother" />
          继续添加
        </label>
      </p>
      <p><KButton type="submit">提交</KButton></p>
    </form>
  </div>
</template>
<script setup lang="ts">
import KButton from '@/components/KButton.vue';
import { type CreateAddressRequest, newAddress } from '@/api/update';
import KInputCallsign from '@/components/input/KInputCallsign.vue';
import { broadcastEventCenter } from '@/scripts/broadcast';
import { getURLArgs, vUrlHashFocus } from '@/scripts/url';
import router from '@/router';

const args = getURLArgs({
  callsign: { type: 'string' },
  postalCode: { type: 'string' },
  address: { type: 'string' },
  recipientName: { type: 'string' },
  addAnother: { type: 'boolean', default: false },
});

const submitForm = () => {
  const options: CreateAddressRequest = {
    callsign: args.callsign,
    postalCode: args.postalCode,
    address: args.address,
    recipientName: args.recipientName || undefined,
  };
  newAddress(options)
    .then((record) => {
      broadcastEventCenter.emit('update', { type: 'address', callsign: record.callsign });
      alert('提交成功');
      if (args.addAnother) {
        router.push(`/new-address?callsign=${encodeURIComponent(options.callsign)}`);
      } else {
        router.push(
          `/callsign/${encodeURIComponent(record.callsign)}#address-id-${encodeURIComponent(record.updatedBy)}`
        );
      }
    })
    .catch((err) => {
      alert(`提交失败: ${err}`);
    });
};
</script>
<style scoped lang="scss">
.box {
  padding: 1em;
}
</style>
