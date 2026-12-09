<template>
  <div class="comment-node" :class="{ 'is-child': depth > 0 }">
    <div class="comment-card">
      <div class="comment-head">
        <div class="comment-author">
          <span class="author-avatar" :class="{ admin: node.is_admin }">
            {{ node.author_name.slice(0, 1).toUpperCase() }}
          </span>
          <a
            v-if="node.author_url"
            :href="safeUrl(node.author_url)"
            target="_blank"
            rel="noopener noreferrer"
            class="author-name link"
          >
            {{ node.author_name }}
          </a>
          <span v-else class="author-name">{{ node.author_name }}</span>
          <span v-if="node.is_admin" class="admin-badge">博主</span>
        </div>
        <div class="comment-meta">
          <span>{{ formatDateTime(node.created_at, 'YYYY.MM.DD HH:mm') }}</span>
          <button class="reply-btn" @click="$emit('reply', node)">回信</button>
        </div>
      </div>
      <div class="comment-body">{{ node.content }}</div>
    </div>

    <div v-if="node.replies && node.replies.length > 0" class="comment-children">
      <CommentNode
        v-for="child in node.replies"
        :key="child.id"
        :node="child"
        :depth="depth + 1"
        @reply="$emit('reply', $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { PublicCommentNode } from '@/api/publicBlog'
import { formatDateTime } from '@/utils/format'

withDefaults(
  defineProps<{
    node: PublicCommentNode
    depth?: number
  }>(),
  { depth: 0 }
)

defineEmits<{ (e: 'reply', node: PublicCommentNode): void }>()

function safeUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`
}
</script>

<style scoped>
.comment-node.is-child {
  margin-left: 26px;
  margin-top: 10px;
}

.comment-card {
  padding: 15px 18px;
  border-radius: 12px;
  background: var(--card);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-paper);
  transition: border-color 0.2s ease, transform 0.2s ease;
}

.comment-card:hover {
  border-color: var(--line-strong);
}

.comment-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.comment-author {
  display: flex;
  align-items: center;
  gap: 8px;
}

.author-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif);
  font-size: 12px;
  font-weight: 600;
  background: var(--paper-2);
  color: var(--ink-soft);
}

.author-avatar.admin {
  background: linear-gradient(135deg, var(--rose), var(--rose-deep));
  color: #fbf3ea;
}

.author-name {
  font-family: var(--serif);
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
  text-decoration: none;
}

.author-name.link:hover {
  color: var(--rose-deep);
}

.admin-badge {
  font-family: var(--hand);
  font-size: 11px;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--rose-soft);
  color: var(--rose-deep);
}

.comment-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: var(--latin);
  font-size: 13px;
  color: var(--pencil);
}

.reply-btn {
  border: none;
  background: none;
  color: var(--rose-deep);
  cursor: pointer;
  font-family: var(--hand);
  font-size: 12.5px;
  padding: 0;
}

.comment-body {
  font-size: 14px;
  line-height: 1.75;
  color: var(--ink);
  white-space: pre-wrap;
  word-break: break-word;
}

.comment-children {
  margin-top: 10px;
}

@media (max-width: 640px) {
  .comment-node.is-child {
    margin-left: 14px;
  }
}
</style>
