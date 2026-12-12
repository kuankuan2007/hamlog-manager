<template>
  <div class="action-bar">
    <KButton :link="newSendHref" target="_blank">新增QSL发件</KButton>
    <KButton :link="newReceiveHref" target="_blank">新增QSL收件</KButton>
  </div>
</template>

<script setup lang="ts">
import KButton from '@/components/KButton.vue';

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
