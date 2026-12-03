import { defineConfig } from 'vitepress';
import { withMermaid } from 'vitepress-plugin-mermaid';

// One source, two builds:
// - lab build (default): served by `swb serve` under /docs/, internal pages included;
// - public build: SWB_DOCS_PUBLIC=1 SITE_BASE=/soar-workbench/ DOCS_BASE=/soar-workbench/docs/ npm run build
const PUBLIC = process.env.SWB_DOCS_PUBLIC === '1';
const SITE_BASE = process.env.SITE_BASE || '';
const BASE = process.env.DOCS_BASE || '/docs/';
// VitePress prefixes every root-relative nav link with the docs base, so the project
// home is always written as an absolute URL (SITE_BASE may be a path or a full URL).
const HOME_URL = new URL(SITE_BASE || '/soar-workbench/', 'https://www.soar-lab.org').href;
const GITHUB_URL = 'https://github.com/NJU-SOARLAB/soar-workbench';

const showcaseItems = (prefix, t) => [
  { text: t.overview, link: `${prefix}/showcase/` },
  { text: t.apollo, link: `${prefix}/showcase/apollo-lm` },
  { text: t.biped, link: `${prefix}/showcase/biped25` },
  { text: t.wheel, link: `${prefix}/showcase/wheel-mount-cae` },
  { text: t.contribute, link: `${prefix}/showcase/contribute` },
];

const zhSidebar = [
  {
    text: '上手与实战教程',
    collapsed: false,
    items: [
      { text: '系统概览、安装与 Codex / DSH 双模式', link: '/guide/quickstart' },
      { text: '怎么做设计修改（人机交互）', link: '/guide/design-changes' },
      { text: '实战教程一：正向设计全流程（动量轮 & 登月舱）', link: '/guide/tutorial-forward-design' },
      { text: '实战教程二：图片逆向重建全流程（AM1 无人机）', link: '/guide/tutorial-reverse-reconstruction' },
      { text: '实战教程三：Agent 驱动 CAD-CAE 联合优化（SR-100 动量轮支架）', link: '/guide/tutorial-cad-cae-loop' },
    ],
  },
  {
    text: '作品展示',
    collapsed: false,
    items: showcaseItems('', {
      overview: '作品总览',
      apollo: 'Apollo 11 登月舱 LM-5',
      biped: 'biped25 桌面双足',
      wheel: '动量轮支架 CAD-CAE 优化',
      contribute: '提交你的作品',
    }),
  },
  {
    text: '核心概念与进阶指南',
    collapsed: false,
    items: [
      { text: '架构与三级目录规范', link: '/guide/architecture' },
      { text: 'AIGC 生图循环（概念与外形探索）', link: '/guide/concept-loop' },
      { text: '按照片/图纸重建三维模型', link: '/guide/image-to-model' },
      { text: '原话记录、设计约束、验收条件与结构树', link: '/guide/constraints-and-tree' },
      { text: '设计树：子装配、缓存、骨架与成熟度', link: '/guide/design-tree' },
      { text: 'dsh 里的 agent 内循环：反馈、测量、动作', link: '/guide/dsh-loop' },
      { text: '工作台三维界面', link: '/guide/ui' },
      { text: '装配约束、运动学与三级仿真导出', link: '/guide/kinematics-and-constraints' },
      { text: 'CAE 分析与双版本仿真导出', link: '/guide/cae-and-sim' },
      { text: '项目管理', link: '/guide/projects' },
      { text: '自主迭代引擎', link: '/guide/engine' },
    ],
  },
  {
    text: '技术参考与契约',
    collapsed: false,
    items: [
      { text: 'SimpleCADAPI 建模速查卡', link: '/reference/scad-cheatsheet' },
      { text: 'CLI 与 HTTP 接口规范', link: '/reference/cli-and-api' },
      { text: 'HTTP API 参考', link: '/reference/http-api' },
      { text: 'dsh 插件与多 Agent 协作', link: '/reference/dsh-plugin' },
      { text: 'Three.js WebGPU 迁移评估', link: '/zh/spec/webgpu-evaluation' },
    ],
  },
  ...(PUBLIC
    ? []
    : [
        {
          text: '课题组内部（不随公网构建发布）',
          collapsed: true,
          items: [{ text: '课题组部署与内网入口', link: '/internal/lab-deployment' }],
        },
      ]),
];

const enSidebar = [
  {
    text: 'Getting Started & Tutorials',
    collapsed: false,
    items: [
      { text: 'Overview, Installation & the Codex / DSH Modes', link: '/en/guide/quickstart' },
      { text: 'Making Design Changes (Human in the Loop)', link: '/en/guide/design-changes' },
      { text: 'Tutorial 1: Forward Design (Reaction Wheel & Lunar Module)', link: '/en/guide/tutorial-forward-design' },
      { text: 'Tutorial 2: Reconstruction from Photos (AM1 Drone)', link: '/en/guide/tutorial-reverse-reconstruction' },
      { text: 'Tutorial 3: Agent-Driven CAD-CAE Optimization (SR-100 Wheel Mount)', link: '/en/guide/tutorial-cad-cae-loop' },
      { text: 'More Guides (Chinese)', link: '/en/guide/more' },
    ],
  },
  {
    text: 'Showcase',
    collapsed: false,
    items: showcaseItems('/en', {
      overview: 'Overview',
      apollo: 'Apollo 11 Lunar Module LM-5',
      biped: 'biped25 Desktop Biped',
      wheel: 'Wheel Mount CAD-CAE Optimization',
      contribute: 'Submit Your Design',
    }),
  },
];

const search = {
  provider: 'local',
  options: {
    miniSearch: {
      options: {
        tokenize: text =>
          Array.from(new Intl.Segmenter('zh', { granularity: 'word' }).segment(text))
            .filter(x => x.isWordLike)
            .map(x => x.segment),
      },
    },
    locales: {
      root: {
        translations: {
          button: { buttonText: '搜索文档', buttonAriaLabel: '搜索文档' },
          modal: {
            noResultsText: '无法找到相关结果',
            resetButtonTitle: '清除查询条件',
            footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' },
          },
        },
      },
    },
  },
};

export default withMermaid(defineConfig({
  title: 'SOAR Workbench',
  description: 'SOAR Workbench：面向 Agent 的机械全流程自动化设计工作台',
  base: BASE,
  lang: 'zh-CN',
  lastUpdated: false,
  cleanUrls: false,
  srcExclude: PUBLIC ? ['internal/**', 'README.md'] : ['README.md'],
  head: [
    ['link', { rel: 'icon', type: 'image/png', href: `${BASE}favicon.png` }],
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${BASE}logo.svg` }],
  ],
  markdown: {
    math: true,
    theme: { light: 'github-light', dark: 'github-dark' },
    image: { lazyLoading: true },
  },
  mermaid: { securityLevel: 'strict' },
  locales: {
    root: {
      label: '简体中文',
      lang: 'zh-CN',
      themeConfig: {
        nav: [
          { text: '项目主页', link: `${HOME_URL}zh/`, target: '_self' },
          { text: '快速上手', link: '/guide/quickstart' },
          { text: '作品展示', link: '/showcase/' },
          {
            text: '教程',
            items: [
              { text: '怎么做设计修改', link: '/guide/design-changes' },
              { text: '正向设计全流程', link: '/guide/tutorial-forward-design' },
              { text: '图片逆向重建', link: '/guide/tutorial-reverse-reconstruction' },
              { text: 'CAD-CAE 联合优化', link: '/guide/tutorial-cad-cae-loop' },
            ],
          },
          {
            text: '参考',
            items: [
              { text: 'CLI 与 HTTP 接口规范', link: '/reference/cli-and-api' },
              { text: 'HTTP API 参考', link: '/reference/http-api' },
              { text: 'SimpleCADAPI 速查', link: '/reference/scad-cheatsheet' },
              { text: 'dsh 插件', link: '/reference/dsh-plugin' },
            ],
          },
          { text: 'GitHub', link: GITHUB_URL },
        ],
        sidebar: zhSidebar,
        outline: { label: '本页目录', level: [2, 3] },
        docFooter: { prev: '上一页', next: '下一页' },
        darkModeSwitchLabel: '外观',
        lightModeSwitchTitle: '切换到浅色模式',
        darkModeSwitchTitle: '切换到深色模式',
        returnToTopLabel: '回到顶部',
        sidebarMenuLabel: '目录',
        langMenuLabel: '切换语言',
        footer: { message: 'SOARLAB · Nanjing University' },
      },
    },
    en: {
      label: 'English',
      lang: 'en-US',
      description: 'SOAR Workbench: an agent-oriented workbench for end-to-end mechanical design',
      themeConfig: {
        nav: [
          { text: 'Project Home', link: HOME_URL, target: '_self' },
          { text: 'Quick Start', link: '/en/guide/quickstart' },
          { text: 'Showcase', link: '/en/showcase/' },
          {
            text: 'Tutorials',
            items: [
              { text: 'Making Design Changes', link: '/en/guide/design-changes' },
              { text: 'Forward Design', link: '/en/guide/tutorial-forward-design' },
              { text: 'Reconstruction from Photos', link: '/en/guide/tutorial-reverse-reconstruction' },
              { text: 'CAD-CAE Optimization', link: '/en/guide/tutorial-cad-cae-loop' },
            ],
          },
          {
            text: 'Reference',
            items: [
              { text: 'CLI & HTTP Interface (Chinese)', link: '/reference/cli-and-api' },
              { text: 'HTTP API (Chinese)', link: '/reference/http-api' },
              { text: 'SimpleCADAPI Cheat Sheet (Chinese)', link: '/reference/scad-cheatsheet' },
              { text: 'More Guides (Chinese)', link: '/en/guide/more' },
            ],
          },
          { text: 'GitHub', link: GITHUB_URL },
        ],
        sidebar: enSidebar,
        outline: { label: 'On this page', level: [2, 3] },
        footer: { message: 'SOARLAB · Nanjing University' },
      },
    },
  },
  themeConfig: {
    logo: '/logo.svg',
    siteTitle: 'SOAR Workbench',
    socialLinks: [{ icon: 'github', link: GITHUB_URL }],
    search,
  },
}));
