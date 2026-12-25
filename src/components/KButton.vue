<template>
  <a
    v-if="link"
    :href="link"
    class="k-button"
    v-bind="$attrs"
    :class="{ disabled }"
    @click="emit('click', $event)"
  >
    <slot />
  </a>
  <button
    v-else
    :type="type"
    class="k-button"
    v-bind="$attrs"
    :class="{ disabled: disabled }"
    @click="emit('click', $event)"
  >
    <slot />
  </button>
</template>

<script setup lang="ts">
defineOptions({ inheritAttrs: false });

withDefaults(
  defineProps<{
    link?: string;
    type?: 'button' | 'submit' | 'reset';
    disabled?: boolean;
  }>(),
  { type: 'button', disabled: false }
);

const emit = defineEmits<{
  click: [event: MouseEvent];
}>();
</script>

<style scoped lang="scss">
.k-button {
  padding: 0.2em 0.5em;
  border-radius: 4px;
  background: transparent;
  border: 1px solid;
  margin: 0;
  cursor: pointer;
  font-size: 1em;
  text-decoration: none;
  outline: none;

  &.disabled {
    cursor: not-allowed;
    opacity: 0.6;
    &:hover,
    &:active,
    &:focus,
    & {
      transform: none;
      @include theme.use {
        background: theme.mix('color', 'background', 50%);
        border-color: theme.mix('color', 'background', 50%);
        color: theme.get('background');
      }
    }
  }

  transition:
    all 0.2s ease-in-out,
    transform 0.2s ease-out;
  @include theme.use {
    color: theme.mix('color', 'active-color', 50%);
    border-color: theme.mix('color', 'active-color', 50%);
  }
  &:focus {
    @include theme.use {
      background: theme.mix('color', 'active-color', 40%);
      border-color: theme.mix('color', 'active-color', 40%);
      color: theme.get('background');
    }
  }
  &:hover {
    transform: scale(1.05);
    @include theme.use {
      background: theme.mix('color', 'active-color', 30%);
      border-color: theme.mix('color', 'active-color', 30%);
      color: theme.get('background');
    }
  }
  &:active {
    transform: scale(0.95);
    transition:
      all 0.2s ease-in-out,
      transform 0.1s ease-out;
    @include theme.use {
      background: theme.get('active-color');
      border-color: theme.get('active-color');
      color: theme.get('background');
    }
  }
}
</style>
