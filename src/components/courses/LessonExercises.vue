<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { loadExercises, runPractice, type Exercise, type ExerciseScope, type PracticeResult } from '@/services/textbookService'
import TextbookTable from './TextbookTable.vue'

const props = defineProps<{ scope: ExerciseScope, drafts: Record<number, string> }>()
const exercises = ref<Exercise[]>([])
const failed = ref(false)
const pending = ref<number>()
const results = ref<Record<number, PracticeResult & { graded: boolean }>>({})
let controller = new AbortController()

async function load() {
    controller.abort()
    controller = new AbortController()
    const { signal } = controller
    pending.value = undefined
    failed.value = false
    exercises.value = []
    results.value = {}
    try {
        const items = await loadExercises(props.scope, signal)
        if (!signal.aborted) exercises.value = items
    } catch {
        if (!signal.aborted) failed.value = true
    }
}

async function execute(id: number, graded: boolean) {
    if (pending.value !== undefined) return
    const sql = props.drafts[id]?.trim()
    if (!sql) {
        results.value[id] = { graded, error: 'Сначала напишите запрос.' }
        return
    }
    const { signal } = controller
    pending.value = id
    delete results.value[id]
    const response = await runPractice(id, sql, graded, signal, props.scope)
    if (!signal.aborted) {
        pending.value = undefined
        results.value[id] = { ...response, graded }
    }
}

watch(() => props.scope, load, { immediate: true })
onUnmounted(() => controller.abort())
</script>

<template>
    <div v-if="failed" role="alert">
        Не удалось загрузить упражнения.
        <button type="button" class="underline" @click="load">Повторить</button>
    </div>
    <section v-else-if="exercises.length" class="my-6">
        <h3 class="text-xl font-bold">Попробуйте сами</h3>
        <section v-for="(item, i) in exercises" :key="item.id" class="my-4 rounded-lg bg-course-grid p-4">
            <h4 v-if="exercises.length > 1" class="mb-2 font-semibold">{{ i + 1 }}. {{ item.title }}</h4>
            <p class="whitespace-pre-wrap break-words">{{ item.text }}</p>
            <details class="my-3">
                <summary>Схема базы · {{ item.database }}</summary>
                <p v-for="table in item.tables" :key="table.name" class="break-words text-sm">
                    <strong>{{ table.name }}</strong> ({{ table.columns.join(', ') }})
                </p>
            </details>
            <details v-if="item.hint" class="mb-3">
                <summary>Подсказка</summary>
                <p class="whitespace-pre-wrap">{{ item.hint }}</p>
            </details>
            <label :for="'sql-' + item.id" class="text-sm font-bold">MySQL · один SELECT без комментариев</label>
            <textarea :id="'sql-' + item.id" v-model="drafts[item.id]" :readonly="pending === item.id"
                rows="5" maxlength="8192" placeholder="SELECT …" spellcheck="false" autocapitalize="off"
                class="my-3 block w-full rounded-md bg-zinc-900 p-4 font-mono text-white"
                @input="delete results[item.id]" @keydown.ctrl.enter.prevent="execute(item.id, true)"
                @keydown.meta.enter.prevent="execute(item.id, true)"></textarea>
            <div class="flex flex-wrap gap-3 text-sm">
                <button :disabled="pending !== undefined" class="bg-primary-action text-white hover:bg-primary-action-hover"
                    @click="execute(item.id, true)">Проверить ответ</button>
                <button :disabled="pending !== undefined" class="border border-course-grid-stroke"
                    @click="execute(item.id, false)">Выполнить</button>
            </div>
            <p class="mt-3 text-sm">
                Попытки курса не расходуются. Проверяем порядок столбцов и повторы строк
                {{ item.second ? 'на двух наборах данных' : 'на одном наборе данных' }}. Порядок строк свободный.
            </p>
            <p role="status" class="mt-2 break-words font-bold">
                <template v-if="pending === item.id">Выполняем запрос…</template>
                <template v-else-if="results[item.id]">
                    {{ results[item.id]?.error || (results[item.id]?.graded ? 'Верно! Результаты совпали.' : 'Запрос выполнен без проверки.') }}
                </template>
            </p>
            <TextbookTable v-if="results[item.id]?.actual" title="Ваш результат" :table="results[item.id]!.actual!" />
            <TextbookTable v-if="results[item.id]?.expected" title="Ожидалось" :table="results[item.id]!.expected!" />
            <details v-if="item.answer" class="mt-3">
                <summary>Показать решение</summary>
                <pre class="my-3 overflow-x-auto rounded-md bg-zinc-900 p-4 text-white">{{ item.answer }}</pre>
                <p v-if="item.note" class="whitespace-pre-wrap">{{ item.note }}</p>
            </details>
        </section>
    </section>
</template>

<style scoped>
summary { cursor: pointer; font-weight: 600; }
button { padding: .5rem 1rem; border-radius: .375rem; }
button:disabled { opacity: .65; cursor: wait; }
</style>
