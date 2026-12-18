<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { highlight, languages } from 'prismjs'
import 'prismjs/components/prism-sql'
import { useAuthStore } from '@/stores/authStore'
import { loadTextbook, runPractice, type PracticeResult, type Textbook } from '@/services/textbookService'
import TextbookTable from '@/components/courses/TextbookTable.vue'
import { backendUrl } from '@/config/backend'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const book = ref<Textbook>()
const failed = ref(false)
const topic = computed(() => Number(route.params.lesson || 1))
const lesson = computed(() => book.value?.lessons[topic.value - 1])
const drafts = ref<Record<number, string>>({})
const result = ref<PracticeResult>()
const busy = ref(false)
const graded = ref(false)
let request: AbortController | undefined

const link = (n: number) => ({ name: 'textbook', params: { lesson: n } })
const formatSQL = (sql: string) => highlight(sql, languages.sql!, 'sql')

async function load() {
    failed.value = false
    try {
        book.value = await loadTextbook()
    } catch {
        failed.value = true
    }
}

async function execute(grade: boolean) {
    if (busy.value || !auth.isAuth) return
    const sql = drafts.value[topic.value]?.trim()
    if (!sql) {
        result.value = { error: 'Сначала напишите запрос.' }
        return
    }
    const controller = new AbortController()
    request = controller
    busy.value = true
    graded.value = grade
    result.value = undefined
    const response = await runPractice(topic.value, sql, grade, controller.signal)
    if (!controller.signal.aborted) {
        result.value = response
        busy.value = false
    }
}

watch(topic, () => {
    request?.abort()
    result.value = undefined
    busy.value = false
})
onUnmounted(() => request?.abort())
onMounted(load)
</script>

<template>
    <div class="mx-auto max-w-[1240px] px-4 py-6 sm:px-8 lg:py-10">
        <p v-if="failed" role="alert">
            Не удалось загрузить учебник.
            <button type="button" class="underline" @click="load">Попробовать снова</button>
        </p>
        <p v-else-if="!book" role="status">Загрузка учебника…</p>
        <div v-else class="grid items-start gap-6 lg:grid-cols-[290px_minmax(0,1fr)] lg:gap-12">
            <nav aria-label="Оглавление учебника" class="min-w-0 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto">
                <h1 class="text-xl font-bold">Учебник SQL</h1>
                <RouterLink v-if="auth.isAuth" to="/courses/22/details" class="accent text-sm hover:underline">
                    К курсу «Оператор SELECT» ↗
                </RouterLink>
                <select class="mt-4 w-full rounded-md border border-course-grid-stroke bg-bg p-2 lg:hidden"
                    aria-label="Выберите урок" :value="topic"
                    @change="router.push(link(Number(($event.target as HTMLSelectElement).value)))">
                    <option v-for="(item, i) in book.lessons" :key="i" :value="i + 1">{{ i + 1 }}. {{ item.title }}</option>
                </select>
                <ol class="mt-5 hidden space-y-1 text-sm lg:block">
                    <li v-for="(item, i) in book.lessons" :key="i">
                        <RouterLink :to="link(i + 1)" :aria-current="topic === i + 1 ? 'step' : undefined"
                            class="flex gap-3 rounded-md px-3 py-2 hover:underline"
                            :class="{ 'bg-course-grid font-bold': topic === i + 1 }">
                            <span class="accent">{{ String(i + 1).padStart(2, '0') }}</span>{{ item.title }}
                        </RouterLink>
                    </li>
                </ol>
            </nav>
            <p v-if="!lesson">Урок не найден. <RouterLink to="/textbook" class="underline">К первому уроку</RouterLink></p>
            <article v-else :key="topic" class="min-w-0 leading-7">
                <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span class="accent font-semibold">Урок {{ topic }} из {{ book.lessons.length }}</span>
                    <a class="hover:underline" :href="backendUrl + '/api/course-22/library.sql'" download>↓ library.sql</a>
                </div>
                <h2 class="my-4 text-2xl font-bold sm:text-4xl">{{ lesson.title }}</h2>
                <details class="rounded-lg bg-course-grid px-4 py-3">
                    <summary>Исходные таблицы · books и instances</summary>
                    <TextbookTable v-for="table in book.tables" :key="table.title" :title="table.title" :table="table" />
                    <p class="text-sm">{{ book.extra }}</p>
                </details>
                <h3>{{ lesson.question }}</h3>
                <p>{{ lesson.intro }}</p>
                <pre><code v-html="formatSQL(lesson.example)"></code></pre>
                <TextbookTable title="Результат" :table="lesson.result" />
                <p>{{ lesson.explanation }}</p>
                <aside class="my-5 border-l-4 border-amber-500 bg-amber-500/10 px-4 py-3">
                    <strong>Где легко ошибиться.</strong> {{ lesson.mistake }}
                </aside>

                <h3>Попробуйте сами</h3>
                <p>{{ lesson.exercise }}</p>
                <div v-if="auth.isAuth" class="my-4 rounded-lg bg-course-grid p-4">
                    <label for="sql" class="text-sm font-bold">MySQL · один SELECT без комментариев</label>
                    <textarea id="sql" v-model="drafts[topic]" :readonly="busy" rows="5" maxlength="8192"
                        placeholder="SELECT …" spellcheck="false" autocapitalize="off"
                        class="my-3 block w-full rounded-md bg-zinc-900 p-4 font-mono text-white"
                        @input="result = undefined" @keydown.ctrl.enter.prevent="execute(true)" @keydown.meta.enter.prevent="execute(true)"></textarea>
                    <div class="flex flex-wrap gap-3 text-sm">
                        <button :disabled="busy" class="bg-primary-action text-white hover:bg-primary-action-hover" @click="execute(true)">Проверить ответ</button>
                        <button :disabled="busy" class="border border-course-grid-stroke" @click="execute(false)">Выполнить</button>
                    </div>
                    <p class="mt-3 text-sm">Попытки курса не расходуются. Проверяем порядок столбцов и повторы строк на двух наборах данных. Порядок строк свободный.</p>
                    <p role="status" class="mt-2 break-words font-bold">
                        <template v-if="busy">Выполняем запрос…</template>
                        <template v-else-if="result">{{ result.error || (graded ? 'Верно! Оба набора данных совпали.' : 'Запрос выполнен без проверки.') }}</template>
                    </p>
                    <p v-if="result?.second" class="text-sm">{{ book.extra }}</p>
                    <TextbookTable v-if="result?.actual" title="Ваш результат" :table="result.actual" />
                    <TextbookTable v-if="result?.expected" title="Ожидалось" :table="result.expected" />
                </div>
                <RouterLink v-else :to="{ name: 'login', query: { redirect: route.fullPath } }" class="accent my-4 block underline">
                    Войти для практики в MySQL →
                </RouterLink>
                <details>
                    <summary>Показать решение</summary>
                    <pre><code v-html="formatSQL(lesson.answer)"></code></pre>
                    <p>{{ lesson.note }}</p>
                </details>
                <nav aria-label="Переход между уроками" class="accent mt-8 flex justify-between border-t border-course-grid-stroke pt-5 text-sm">
                    <RouterLink v-if="topic > 1" :to="link(topic - 1)">← Назад</RouterLink>
                    <RouterLink v-if="topic < book.lessons.length" class="ml-auto" :to="link(topic + 1)">Следующий урок →</RouterLink>
                </nav>
            </article>
        </div>
    </div>
</template>

<style scoped>
.accent { color: var(--link-default); }
h3 { margin: 1.6rem 0 .65rem; font-size: 1.2rem; font-weight: bold; }
summary { cursor: pointer; font-weight: 600; }
pre { margin: 1rem 0; padding: 1rem; border-radius: .5rem; overflow-x: auto; background: #18181b; color: #fafafa; }
code :deep(.token) { color: inherit; background: none; text-shadow: none; }
code :deep(.keyword) { color: #93c5fd; }
code :deep(.string) { color: #86efac; }
code :deep(.number) { color: #fcd34d; }
button { padding: .5rem 1rem; border-radius: .375rem; }
button:disabled { opacity: .65; cursor: wait; }
</style>
