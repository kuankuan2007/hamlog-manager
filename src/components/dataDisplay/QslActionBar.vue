<template>
  <div class="action-bar">
    <a class="operation-button" :href="newSendHref" target="_blank">新增QSL发件</a>
    <a class="operation-button" :href="newReceiveHref" target="_blank">新增QSL收件</a>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  callsign?: string;
}>();

const newSendHref = computed(() => {
  if (!props.callsign) return '/new-qsl-send#callsign';
  return `/new-qsl-send?callsign=${encodeURIComponent(props.callsign)}#sent-at`;
});

const newReceiveHref = computed(() => {
  if (!props.callsign) return '/new-qsl-receive#callsign';
  return `/new-qsl-receive?callsign=${encodeURIComponent(props.callsign)}#received-at`;
});
</script>

<style scoped lang="scss">
.action-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5em;
  margin-bottom: 1em;
}
</style>
