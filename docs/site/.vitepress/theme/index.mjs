import DefaultTheme from 'vitepress/theme';
import ShowcaseGallery from './components/ShowcaseGallery.vue';
import ShowcaseViewer from './components/ShowcaseViewer.vue';
import './custom.css';

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('ShowcaseGallery', ShowcaseGallery);
    app.component('ShowcaseViewer', ShowcaseViewer);
  },
};
