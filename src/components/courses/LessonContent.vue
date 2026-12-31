<script setup lang="ts">
import { ref, watch } from 'vue'
import { lessonBody, saveProgress, type OutlineItem } from '@/services/textbookService'

const props = defineProps<{ course: number, lesson: OutlineItem }>()
const emit = defineEmits<{ completed: [value: boolean] }>()
const body = ref<string>()
const saving = ref(false)
const error = ref('')
// Old lessons contain rich HTML from CKEditor. Keep it outside the application DOM.
const head = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https: http: data:">
<base target="_blank"><style>
body{margin:0;font:16px/1.65 system-ui;color:#222;overflow-wrap:anywhere}
pre{overflow:auto;background:#20212a;color:white;padding:1em;border-radius:8px}
table{border-collapse:collapse}th,td{border:1px solid #999;padding:.3em .7em}
img{max-width:100%;height:auto}a{color:#3945af}
</style>`

watch(() => [props.course, props.lesson.id], async (_, __, cleanup) => {
    let active = true
    cleanup(() => { active = false })
    error.value = ''
    body.value = undefined
    try {
        const text = await lessonBody(props.course, props.lesson.id)
        if (active) body.value = text
    } catch {
        if (active) error.value = 'Не удалось загрузить урок.'
    }
}, { immediate: true })

async function toggle() {
    saving.value = true
    error.value = ''
    const lesson = props.lesson
    try {
        await saveProgress(props.course, lesson.id, !lesson.completed)
        if (lesson === props.lesson) emit('completed', !lesson.completed)
    } catch {
        error.value = 'Не удалось сохранить отметку.'
    } finally {
        saving.value = false
    }
}

function resize(event: Event) {
    const frame = event.target as HTMLIFrameElement
    const doc = frame.contentDocument
    if (doc) frame.style.height = Math.min(1200, doc.body.scrollHeight + 20) + 'px'
}
</script>

<template>
    <div>
        <iframe v-if="body" :title="lesson.title" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            :srcdoc="head + body" class="my-4 w-full rounded-md bg-white p-2" @load="resize"></iframe>
        <p v-else-if="body === ''">Текст урока пока не добавлен.</p>
        <p v-else-if="!error">Загрузка урока…</p>
        <button v-if="lesson.can_track && body !== undefined" :disabled="saving" :aria-pressed="lesson.completed"
            class="my-3 rounded-md border border-course-grid-stroke px-3 py-2 text-sm" @click="toggle">
            {{ lesson.completed ? '✓ Изучено · снять отметку' : 'Отметить как изученное' }}
        </button>
        <p v-if="error" role="alert">{{ error }}</p>
    </div>
</template>
