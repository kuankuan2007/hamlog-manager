<template>
  <div class="box">
    <h1>新增 QSL 收件记录</h1>
    <form @submit.prevent="submitForm">
      <p>呼号：<KInputCallsign id="callsign" v-model="args.callsign" required /></p>
      <p>
        收件日期：
        <input
          v-url-hash-focus="'received-at'"
          class="data-mono"
          v-model="args.receivedAt"
          type="date"
          name="receivedAt"
          required
        />
      </p>
      <p>
        <label>
          <input type="checkbox" v-model="args.addAnother" />
          继续添加
        </label>
      </p>
      <p>
        <KButton type="submit" :disabled="submitting">
          {{ submitting ? '提交中' : '提交' }}
        </KButton>
      </p>
    </form>
  </div>
</template>

<script setup lang="ts">
import KButton from '@/components/KButton.vue';
import { type CreateQSLReceiveInput, newQSLReceive } from '@/api/update';
import KInputCallsign from '@/components/input/KInputCallsign.vue';
import { broadcastEventCenter } from '@/scripts/broadcast';
import { getCurrentTimeTagString } from '@util/time';
import { DateTagField, getURLArgs, vUrlHashFocus } from '@/scripts/url';
import router from '@/router';

const args = getURLArgs({
  callsign: { type: 'string' },
  receivedAt: new DateTagField<false>(getCurrentTimeTagString().slice(0, 10)),
  addAnother: { type: 'boolean', default: false },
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
    if (args.addAnother) {
      router.push(`/new-qsl-receive?callsign=${encodeURIComponent(options.callsign)}`);
    } else {
      router.push(`/callsign/${encodeURIComponent(record.callsign)}#qsl-receive-id-${record.id}`);
    }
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
