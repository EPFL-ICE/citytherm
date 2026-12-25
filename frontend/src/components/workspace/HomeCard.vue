<script setup lang="ts">
defineProps<{ title: string; subtitle: string; image: string }>()
</script>

<template>
  <article>
    <img :src="image" alt="" />
    <div class="heading">
      <h3>{{ title }}</h3>
      <p>{{ subtitle }}</p>
    </div>
    <slot />
  </article>
</template>

<style scoped>
article {
  background: white;
  border: 1px solid var(--rule);
  border-radius: 8px;
  box-shadow: 0 2px 4px rgb(15 31 52 / 5.5%);
  overflow: hidden;
}

img {
  display: block;
  width: 100%;
  height: clamp(96px, 12vw, 128px);
  object-fit: contain;
  background: var(--tint);
  border-bottom: 1px solid var(--rule);
}

.heading {
  padding: 16px var(--card-padding);
}

h3 {
  font-size: 20px;
  line-height: 1.3;
  font-weight: 600;
  letter-spacing: -0.35px;
}

p {
  margin-top: 3px;
  color: var(--muted);
}

@media (max-width: 810px) {
  p {
    font-size: 13px;
  }
}

@media (max-width: 690px) {
  img {
    float: right;
    width: 34%;
    height: 83px;
    margin-left: 4px;
    border: 0;
  }

  .heading {
    min-height: 83px;
  }
}
</style>
