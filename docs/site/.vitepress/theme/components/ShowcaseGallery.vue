<script setup>
// Cards for every showcase entry plus the open slots, generated from
// showcase/index.json so a merged submission appears without editing this page.
import { computed } from 'vue';
import { useData, withBase } from 'vitepress';
import index from '../../../../../showcase/index.json';

const { lang } = useData();
const zh = computed(() => lang.value.startsWith('zh'));
const prefix = computed(() => (zh.value ? '/' : '/en/'));
const pick = value => (zh.value ? value.zh : value.en);
const cards = computed(() => index.entries.map(entry => ({
  id: entry.id,
  title: pick(entry.title),
  summary: pick(entry.summary),
  author: entry.author.name,
  cover: withBase(`/showcase-assets/entries/${entry.id}/${entry.cover}`),
  // Entries without a documentation page open in the landing-page showcase.
  href: entry.docs ? withBase(`${prefix.value}${entry.docs}.html`) : 'https://www.soar-lab.org/soar-workbench/#showcase',
})));
const slots = computed(() => Array.from({ length: index.open_slots || 0 }, (_, i) => i));
</script>

<template>
  <div class="swb-gallery">
    <a v-for="card in cards" :key="card.id" class="swb-gallery-card" :href="card.href">
      <img :src="card.cover" :alt="card.title" loading="lazy" />
      <strong>{{ card.title }}</strong>
      <span>{{ card.summary }}</span>
      <em>{{ card.author }}</em>
    </a>
    <a v-for="slot in slots" :key="`slot-${slot}`" class="swb-gallery-card swb-gallery-slot" :href="withBase(`${prefix}showcase/contribute.html`)">
      <strong>{{ zh ? '留给你的展示位' : 'Your machine goes here' }}</strong>
      <span>{{ zh ? '用 swb 完成设计，把投稿提示词交给你的 Coding Agent，提一个 PR。' : 'Finish a design in swb, hand the submission prompt to your Coding Agent and open a pull request.' }}</span>
      <em>{{ zh ? '怎么投稿 →' : 'How to submit →' }}</em>
    </a>
  </div>
</template>
