<template>
  <div class="box">
    <h1>新增 QSL 收件记录</h1>
    <form @submit.prevent="submitForm">
      <p>呼号：<KInputCallsign id="callsign" v-model="args.callsign" required /></p>
      <p>
        收件日期：
        <input
          v-url-hash-focus="'received-at'"
          v-model="args.receivedAt"
          type="date"
          name="receivedAt"
          required
        />
      </p>
      <p>
        <button type="submit" :disabled="submitting">{{ submitting ? '提交中' : '提交' }}</button>
      </p>
    </form>
  </div>
</template>

<script setup lang="ts">
import { type CreateQSLReceiveInput, newQSLReceive } from '@/api/update';
import KInputCallsign from '@/components/input/KInputCallsign.vue';
import { broadcastEventCenter } from '@/scripts/broadcast';
import { getCurrentTimeTagString } from '@util/time';
import { DateTagField, getURLArgs } from '@/scripts/urlArgs';
import { vUrlHashFocus } from '@/scripts/urlHash';

const args = getURLArgs({
  callsign: { type: 'string' },
  receivedAt: new DateTagField<false>(getCurrentTimeTagString().slice(0, 10)),
});
const submitting = ref(false);

async function submitForm() {
  const options: CreateQSLReceiveInput = {
    callsign: args.callsign,
    receivedAt: args.receivedAt,
  };

  submitting.value = true;
  try {
    const record = await newQSLReceive(options);
    broadcastEventCenter.emit('update', {
      type: 'qsl-receive',
      id: record.id,
      callsign: record.callsign,
    });
    alert('提交成功');
  } catch (error) {
    alert(`提交失败: ${error}`);
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped lang="scss">
.box {
  padding: 1em;
}
</style>
