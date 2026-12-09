import {
  createRouter,
  createWebHashHistory,
  createWebHistory,
  type RouteRecordRaw,
} from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/layouts/BlogLayout.vue'),
    meta: { public: true },
    children: [
      {
        path: '',
        name: 'BlogHome',
        component: () => import('@/views/blog/BlogHomeView.vue'),
        meta: { title: '首页', public: true },
      },
      {
        path: 'post/:slug',
        name: 'BlogPost',
        component: () => import('@/views/blog/BlogPostView.vue'),
        meta: { title: '文章阅读', public: true },
      },
      {
        path: 'archive',
        name: 'BlogArchive',
        component: () => import('@/views/blog/BlogArchiveView.vue'),
        meta: { title: '归档与标签', public: true },
      },
      {
        path: 'about',
        name: 'BlogAbout',
        component: () => import('@/views/blog/BlogAboutView.vue'),
        meta: { title: '关于我', public: true },
      },
    ],
  },
  {
    path: '/login',
    redirect: '/admin/login',
  },
  {
    path: '/admin/login',
    name: 'AdminLogin',
    component: () => import('@/views/LoginView.vue'),
    meta: { title: '管理员登录', public: true },
  },
  {
    path: '/admin',
    component: () => import('@/layouts/AdminLayout.vue'),
    redirect: '/admin/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/DashboardView.vue'),
        meta: { title: '仪表盘' },
      },
      {
        path: 'articles',
        name: 'Articles',
        component: () => import('@/views/ArticleListView.vue'),
        meta: { title: '文章管理' },
      },
      {
        path: 'articles/new',
        name: 'ArticleCreate',
        component: () => import('@/views/ArticleEditView.vue'),
        meta: { title: '撰写文章' },
      },
      {
        path: 'articles/:id/edit',
        name: 'ArticleEdit',
        component: () => import('@/views/ArticleEditView.vue'),
        meta: { title: '编辑文章' },
      },
      {
        path: 'categories',
        name: 'Categories',
        component: () => import('@/views/CategoryView.vue'),
        meta: { title: '分类管理' },
      },
      {
        path: 'tags',
        name: 'Tags',
        component: () => import('@/views/TagView.vue'),
        meta: { title: '标签管理' },
      },
      {
        path: 'comments',
        name: 'Comments',
        component: () => import('@/views/CommentView.vue'),
        meta: { title: '评论管理' },
      },
      {
        path: 'media',
        name: 'Media',
        component: () => import('@/views/MediaView.vue'),
        meta: { title: '媒体资源' },
      },
      {
        path: 'settings',
        name: 'Settings',
        component: () => import('@/views/SettingsView.vue'),
        meta: { title: '系统设置' },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

const history =
  import.meta.env.VITE_STATIC_DEMO === 'true'
    ? createWebHashHistory(import.meta.env.BASE_URL)
    : createWebHistory(import.meta.env.BASE_URL)

const router = createRouter({
  history,
  routes,
  scrollBehavior(_to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    return { top: 0 }
  },
})

router.beforeEach(async (to) => {
  const title = (to.meta?.title as string) || '个人博客'
  document.title = to.path.startsWith('/admin') ? `${title} - 博客后台管理` : title

  const authStore = useAuthStore()
  if (to.meta?.public) {
    if (to.path === '/admin/login' && authStore.isAuthenticated) {
      return '/admin/dashboard'
    }
    return true
  }

  if (!authStore.isAuthenticated) {
    return { path: '/admin/login', query: { redirect: to.fullPath } }
  }

  if (!authStore.userInfo) {
    try {
      await authStore.fetchMe()
    } catch {
      authStore.logout()
      return { path: '/admin/login', query: { redirect: to.fullPath } }
    }
  }

  return true
})

export default router
