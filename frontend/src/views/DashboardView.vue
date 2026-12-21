<template>
  <div v-loading="loading" class="dashboard-page">
    <div class="kpi-grid">
      <div v-for="card in kpiCards" :key="card.label" class="kpi-card">
        <div class="kpi-label">{{ card.label }}</div>
        <div class="kpi-value">{{ card.value }}</div>
      </div>
    </div>

    <div class="page-card status-quick-card">
      <div class="card-header" style="margin-bottom: 10px">
        <h3>此刻状态快捷切换（Sleepy Live）</h3>
        <span style="font-size: 12px; color: var(--text-secondary)">
          点击「更新状态」会自动更新仓库数据文件并触发 GitHub Pages 重新部署
        </span>
      </div>
      <div class="status-quick-row">
        <el-radio-group v-model="statusForm.state" size="small" @change="onPresetState">
          <el-radio-button value="coding">💻 写代码</el-radio-button>
          <el-radio-button value="online">🟢 在线</el-radio-button>
          <el-radio-button value="music">🎧 听歌</el-radio-button>
          <el-radio-button value="gaming">🎮 游戏中</el-radio-button>
          <el-radio-button value="sleeping">🌙 睡觉中</el-radio-button>
          <el-radio-button value="away">☕ 暂离</el-radio-button>
        </el-radio-group>
        <el-input v-model="statusForm.label" size="small" placeholder="状态文案" style="width: 140px" />
        <el-input v-model="statusForm.app_name" size="small" placeholder="设备 / 应用" style="width: 130px" />
        <el-input v-model="statusForm.note" size="small" placeholder="一句近况..." style="width: 220px" />
        <el-button size="small" type="primary" :loading="savingStatus" @click="saveStatus">更新状态</el-button>
      </div>
    </div>

    <div class="page-card chart-card">
      <div class="card-header">
        <h3>发文与阅读趋势</h3>
        <div class="header-actions">
          <el-radio-group v-model="days" size="small" @change="fetchStats">
            <el-radio-button :value="7">近 7 天</el-radio-button>
            <el-radio-button :value="30">近 30 天</el-radio-button>
          </el-radio-group>
          <el-button size="small" type="primary" @click="router.push('/admin/articles/new')">新建文章</el-button>
          <el-button size="small" @click="router.push('/admin/media')">上传图片</el-button>
          <el-button size="small" @click="router.push('/admin/settings')">导出备份</el-button>
        </div>
      </div>
      <div ref="chartRef" class="trend-chart"></div>
    </div>

    <div class="todo-grid">
      <div class="page-card">
        <div class="card-header">
          <h3>待审核评论</h3>
          <el-link type="primary" @click="router.push('/admin/comments')">查看全部</el-link>
        </div>
        <el-empty v-if="stats.pending_comments.length === 0" description="暂无待审核评论" :image-size="60" />
        <div v-else class="todo-list">
          <div v-for="c in stats.pending_comments" :key="c.id" class="todo-item">
            <div class="todo-content">
              <div class="todo-title">
                <strong>{{ c.author_name }}</strong> 评论于《{{ c.article_title }}》
              </div>
              <div class="todo-sub">{{ c.content }}</div>
            </div>
            <div class="todo-btns">
              <el-button size="small" type="success" text @click="moderateComment(c.id, 'approved')">通过</el-button>
              <el-button size="small" type="danger" text @click="moderateComment(c.id, 'rejected')">拒绝</el-button>
            </div>
          </div>
        </div>
      </div>

      <div class="page-card">
        <div class="card-header">
          <h3>最近草稿</h3>
          <el-link type="primary" @click="router.push('/admin/articles')">全部文章</el-link>
        </div>
        <el-empty v-if="stats.recent_drafts.length === 0" description="暂无草稿" :image-size="60" />
        <div v-else class="todo-list">
          <div v-for="d in stats.recent_drafts" :key="d.id" class="todo-item">
            <div class="todo-content">
              <div class="todo-title">{{ d.title }}</div>
              <div class="todo-sub">更新于 {{ formatDateTime(d.updated_at) }}</div>
            </div>
            <el-button size="small" type="primary" text @click="router.push(`/admin/articles/${d.id}/edit`)">
              继续编辑
            </el-button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import * as echarts from 'echarts'
import { ElMessage } from 'element-plus'
import { patchCommentStatusApi } from '@/api/comment'
import { getDashboardStatsApi, type DashboardStats } from '@/api/dashboard'
import {
  getSettingsApi,
  updateBloggerStatusApi,
  type BloggerState,
  type BloggerStatus,
} from '@/api/mediaAndSetting'
import { usePublicSite } from '@/composables/usePublicSite'
import { formatDateTime } from '@/utils/format'

const router = useRouter()
const { loadSiteInfo } = usePublicSite()
const loading = ref(false)
const savingStatus = ref(false)
const days = ref<7 | 30>(7)
const chartRef = ref<HTMLDivElement | null>(null)
let chartInstance: echarts.ECharts | null = null

const PRESET_STATUS: Record<BloggerState, { label: string; app_name: string }> = {
  coding: { label: '正在写代码', app_name: 'VS Code' },
  online: { label: '在线摸鱼中', app_name: 'Browser' },
  music: { label: '听歌放空中', app_name: 'Music' },
  gaming: { label: '游戏中', app_name: 'PC' },
  sleeping: { label: '睡着了 · 明天见', app_name: 'Offline' },
  away: { label: '暂时离开', app_name: '' },
}

const statusForm = reactive<BloggerStatus>({
  state: 'coding',
  label: '正在写代码',
  app_name: 'VS Code',
  note: '',
})

function onPresetState(val: BloggerState) {
  const preset = PRESET_STATUS[val]
  if (preset) {
    statusForm.label = preset.label
    statusForm.app_name = preset.app_name
  }
}

async function fetchStatus() {
  try {
    const s = await getSettingsApi()
    Object.assign(statusForm, s.blogger_status)
  } catch {
    // ignore
  }
}

async function saveStatus() {
  savingStatus.value = true
  try {
    await updateBloggerStatusApi({ ...statusForm })
    await loadSiteInfo(true)
    ElMessage.success('此刻状态已更新，并已触发 GitHub 重新部署流程')
  } finally {
    savingStatus.value = false
  }
}

const stats = ref<DashboardStats>({
  kpi: {
    published_count: 0,
    draft_count: 0,
    category_count: 0,
    tag_count: 0,
    pending_comment_count: 0,
    total_views: 0,
  },
  trends: {
    dates: [],
    publish_counts: [],
    view_counts: [],
  },
  pending_comments: [],
  recent_drafts: [],
})

const kpiCards = computed(() => [
  { label: '已发布文章', value: stats.value.kpi.published_count },
  { label: '草稿箱', value: stats.value.kpi.draft_count },
  { label: '分类数', value: stats.value.kpi.category_count },
  { label: '标签数', value: stats.value.kpi.tag_count },
  { label: '待审核评论', value: stats.value.kpi.pending_comment_count },
  { label: '累计阅读量', value: stats.value.kpi.total_views },
])

function renderChart() {
  if (!chartRef.value) return
  if (!chartInstance) {
    chartInstance = echarts.init(chartRef.value)
  }
  chartInstance.setOption({
    tooltip: { trigger: 'axis' },
    legend: { data: ['发文数量', '阅读量'] },
    grid: { left: 40, right: 40, top: 36, bottom: 28 },
    xAxis: { type: 'category', data: stats.value.trends.dates },
    yAxis: [
      { type: 'value', name: '发文数', minInterval: 1 },
      { type: 'value', name: '阅读量', minInterval: 1 },
    ],
    series: [
      {
        name: '发文数量',
        type: 'bar',
        data: stats.value.trends.publish_counts,
        itemStyle: { color: '#3b82f6', borderRadius: [4, 4, 0, 0] },
      },
      {
        name: '阅读量',
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        data: stats.value.trends.view_counts,
        itemStyle: { color: '#10b981' },
      },
    ],
  })
}

async function fetchStats() {
  loading.value = true
  try {
    stats.value = await getDashboardStatsApi(days.value)
    await nextTick()
    renderChart()
  } finally {
    loading.value = false
  }
}

async function moderateComment(id: number, status: 'approved' | 'rejected') {
  await patchCommentStatusApi(id, status)
  ElMessage.success(status === 'approved' ? '已通过审核' : '已拒绝评论')
  fetchStats()
}

function handleResize() {
  chartInstance?.resize()
}

onMounted(() => {
  fetchStats()
  fetchStatus()
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  chartInstance?.dispose()
})
</script>

<style scoped>
.dashboard-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.status-quick-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 14px;
}

.kpi-card {
  background: #ffffff;
  border-radius: 8px;
  padding: 18px 20px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.kpi-label {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 8px;
}

.kpi-value {
  font-size: 26px;
  font-weight: 700;
  color: #111827;
}

.card-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.card-header h3 {
  margin: 0;
  font-size: 16px;
}

.header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.trend-chart {
  width: 100%;
  height: 300px;
}

.todo-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 16px;
}

.todo-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.todo-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f3f4f6;
}

.todo-item:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.todo-content {
  min-width: 0;
  flex: 1;
}

.todo-title {
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.todo-sub {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.todo-btns {
  display: flex;
  gap: 4px;
}
</style>
