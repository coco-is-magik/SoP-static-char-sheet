<script setup lang="ts">
defineProps<{ busy: boolean; failed: boolean }>()
defineEmits(['refresh'])
</script>

<template>
  <div>
    <span v-if="failed" role="alert">
      Couldn’t apply the update. Try again or close all tabs and reopen.
    </span>
    <template v-else-if="!busy">
      Update ready ·
      <span class="alternative">Close all tabs and reopen, or</span>
    </template>
    <button type="button" class="plain refresh" :disabled="busy" @click="$emit('refresh')">
      {{ busy ? 'Saving and refreshing…' : 'Save and refresh' }}
    </button>
  </div>
</template>

<style scoped>
.refresh {
  color: var(--teal);
  text-decoration: underline;
  text-underline-offset: 0.16em;
  padding: 0.35em;
}
@media (max-width: 440px) {
  .offlineNotice .alternative {
    display: none;
  }
  .refresh {
    min-height: 36px;
  }
}
</style>
