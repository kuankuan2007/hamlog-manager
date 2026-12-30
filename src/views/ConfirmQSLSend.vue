<template>
  <div class="box">
    <h1>确认 QSL 发件记录</h1>
    <p v-if="loading">正在加载记录……</p>
    <p v-else-if="error" class="error">{{ error }}</p>
    <form v-else-if="record" @submit.prevent="submitForm">
      <p>记录 ID：<span class="data-mono">{{ record.id }}</span></p>
      <p>呼号：<span class="data-mono">{{ record.callsign }}</span></p>
      <p>发送日期：<span class="data-mono">{{ record.sentAt }}</span></p>
      <p>
        邮件状态：
        <select v-url-hash-focus="'status'" v-model="args.status" name="status" required>
          <option value="received">已收到</option>
          <option value="returned">已退回</option>
          <option value="not_received">未收到</option>
        </select>
      </p>
      <p>
        确认日期：
        <input
          v-url-hash-focus="'confirmed-at'"
          class="data-mono"
          v-model="args.confirmedAt"
          type="date"
          name="confirmedAt"
          required
        />
      </p>
      <p>
        <KButton type="submit" :disabled="submitting">
          {{ submitting ? '提交中' : '确认' }}
        </KButton>
      </p>
    </form>
  </div>
</template>

<script setup lang="ts">
import KButton from '@/components/KButton.vue';
import { selectQSLSendById } from '@/api/select';
import { confirmQSLSend, type ConfirmQSLSendInput } from '@/api/update';
import type { QSLSend } from '@schema/qsl';
import { broadcastEventCenter } from '@/scripts/broadcast';
import { getCurrentTimeTagString } from '@util/time';
import { DateTagField, getURLArgs, vUrlHashFocus } from '@/scripts/url';
import router from '@/router';

const args = getURLArgs({
  id: { type: 'number', integer: true, min: 1 },
  status: { type: 'choice', values: ['received', 'returned', 'not_received'] },
  confirmedAt: new DateTagField<false>(),
});

const record = ref<QSLSend | null>(null);
const loading = ref(false);
const error = ref<string | null>(null);
const submitting = ref(false);
let loadVersion = 0;
let loadController: AbortController | undefined;
onScopeDispose(() => {
  loadVersion++;
  loadController?.abort();
});

async function submitForm() {
  if (record.value === null || !args.status) return;
  const options: ConfirmQSLSendInput = {
    id: record.value.id,
    confirmedAt: args.confirmedAt,
    status: args.status,
  };

  submitting.value = true;
  try {
    const updated = await confirmQSLSend(options);
    broadcastEventCenter.emit('update', {
      type: 'qsl-send',
      id: updated.id,
      callsign: updated.callsign,
    });
    alert('确认成功');
    router.push(`/callsign/${encodeURIComponent(updated.callsign)}#qsl-send-id-${updated.id}`);
  } catch (error) {
    alert(`确认失败: ${error}`);
  } finally {
    submitting.value = false;
  }
}

async function loadRecord() {
  loadController?.abort();
  loadController = new AbortController();
  const version = ++loadVersion;
  const id = args.id;
  if (!Number.isSafeInteger(id) || id <= 0) {
    error.value = '缺少有效的 QSL 发件记录 ID';
    record.value = null;
    loading.value = false;
    return;
  }

  loading.value = true;
  error.value = null;
  record.value = null;
  try {
    const result = await selectQSLSendById(id, loadController.signal);
    if (version !== loadVersion || args.id !== id) return;
    record.value = result;
    if (result === null) {
      error.value = `未找到 ID 为 ${id} 的 QSL 发件记录`;
      return;
    }
    if (!args.status) args.status = result.status ?? 'received';
    if (!args.confirmedAt) {
      args.confirmedAt = result.confirmedAt ?? getCurrentTimeTagString().slice(0, 10);
    }
  } catch (reason) {
    if (version !== loadVersion || args.id !== id) return;
    error.value = `加载失败：${reason instanceof Error ? reason.message : String(reason)}`;
  } finally {
    if (version === loadVersion && args.id === id) loading.value = false;
  }
}

watch(
  () => args.id,
  () => void loadRecord(),
  { immediate: true }
);
</script>

<style scoped lang="scss">
.box {
  padding: 1em;
}
</style>
