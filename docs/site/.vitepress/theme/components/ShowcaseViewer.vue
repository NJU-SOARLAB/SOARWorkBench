<script setup>
// Interactive 3D model of one showcase entry. The viewer itself is the same module
// the landing page uses; it is copied to public/showcase-assets/ by
// scripts/sync-showcase.mjs and loaded on demand, so pages that never open a model
// do not download three.js.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useData, withBase } from 'vitepress';
import index from '../../../../../showcase/index.json';

const props = defineProps({
  entry: { type: String, required: true },
  height: { type: [Number, String], default: undefined },
});

const { lang } = useData();
const zh = computed(() => lang.value.startsWith('zh'));
const pick = value => (value && typeof value === 'object' ? (zh.value ? value.zh : value.en) : value || '');
const item = index.entries.find(candidate => candidate.id === props.entry);
const asset = file => withBase(`/showcase-assets/entries/${props.entry}/${file}`);

const stage = ref(null);
const state = ref('poster'); // poster | loading | live | failed
let viewer = null;
let observer = null;
let unmounted = false;

async function load() {
  if (state.value !== 'poster' || !item) return;
  state.value = 'loading';
  try {
    const module = await import(/* @vite-ignore */ withBase('/showcase-assets/viewer/swb-viewer.js'));
    if (unmounted) return;
    if (!module.webglAvailable()) throw new Error('WebGL is not available');
    const view = item.viewer || {};
    stage.value.addEventListener('swbv:ready', () => { state.value = 'live'; }, { once: true });
    stage.value.addEventListener('swbv:error', () => { state.value = 'failed'; }, { once: true });
    viewer = module.createViewer(stage.value, {
      models: item.models.map(model => ({ id: model.id, label: pick(model.label), src: asset(model.file) })),
      label: pick(item.title),
      lang: zh.value ? 'zh' : 'en',
      azimuth: view.azimuth,
      elevation: view.elevation,
      zoom: view.zoom,
      focus: view.focus || [],
      dim: view.dim || [],
    });
  } catch {
    state.value = 'failed';
  }
}

onMounted(() => {
  // A desktop loads the model when the page scrolls to it; a phone waits for a tap.
  const eager = window.matchMedia('(min-width: 900px) and (pointer: fine)').matches
    && !(navigator.connection && navigator.connection.saveData);
  if (!eager || !stage.value) return;
  observer = new IntersectionObserver(entries => {
    if (!entries.some(e => e.isIntersecting)) return;
    observer.disconnect();
    load();
  }, { rootMargin: '160px' });
  observer.observe(stage.value);
});

onBeforeUnmount(() => {
  unmounted = true;
  if (observer) observer.disconnect();
  if (viewer) viewer.dispose();
});
</script>

<template>
  <figure v-if="item" class="swb-viewer">
    <div
      class="swb-viewer-frame"
      :style="height ? { height: typeof height === 'number' ? `${height}px` : height, aspectRatio: 'auto' } : undefined"
    >
      <div ref="stage" class="swb-viewer-stage" />
      <img v-if="state !== 'live'" class="swb-viewer-poster" :src="asset(item.cover)" :alt="pick(item.title)" />
      <button v-if="state === 'poster'" type="button" class="swb-viewer-load" @click="load">
        {{ zh ? '加载三维模型' : 'Load 3D model' }}
      </button>
      <p v-if="state === 'failed'" class="swb-viewer-note">
        {{ zh ? '这台设备无法显示三维模型，以上为渲染图。' : 'This device cannot display the 3D model; a render is shown instead.' }}
      </p>
    </div>
    <figcaption>
      {{ pick(item.title) }} ·
      {{ zh ? '拖动旋转，点击后滚轮缩放，悬停或点按查看零件' : 'drag to rotate, click then scroll to zoom, hover or tap a part' }}
    </figcaption>
  </figure>
  <p v-else class="swb-viewer-note">Unknown showcase entry: {{ entry }}</p>
</template>
