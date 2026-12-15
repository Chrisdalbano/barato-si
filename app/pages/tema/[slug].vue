<script setup lang="ts">
// /tema/<slug>/ and /en/topic/<english slug>/: see LandingPage.vue.
definePageMeta({ alias: ['/en/topic/:slug'] })
</script>

<template>
  <LandingPage kind="tema" />
</template>
