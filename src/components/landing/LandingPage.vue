<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { useThemeStore } from '@/stores/themeStore'
import { useAuthStore } from '@/stores/authStore'
import DatabaseSchemaIllustration from './DatabaseSchemaIllustration.vue'
import BookIndex from '@/components/courses/BookIndex.vue'
import {
    landingFeatures,
    landingStats,
    learningSteps,
} from './landingContent'

type LearningStep = typeof learningSteps[number]

const themeStore = useThemeStore()
const { resolvedTheme } = storeToRefs(themeStore)

const authStore = useAuthStore()
const { isAuth } = storeToRefs(authStore)

const startLearningRoute = computed(() => {
    return isAuth.value ? '/courses/my' : '/register'
})

const startLearningText = computed(() => {
    return isAuth.value ? 'Продолжить обучение' : 'Начать обучение'
})

const bottomSecondaryRoute = computed(() => {
    return isAuth.value ? '/courses/all' : '/login'
})

const bottomSecondaryText = computed(() => {
    return isAuth.value ? 'К курсам' : 'Войти'
})

function getFeatureIconClass() {
    return resolvedTheme.value === 'dark' ? 'text-white' : 'text-primary-action'
}

function getStepIndicatorClass(step: LearningStep) {
    if (step.statusTone === 'success') {
        return resolvedTheme.value === 'dark'
            ? 'border-2 border-white bg-white text-black'
            : 'border-2 border-primary-action bg-primary-action text-white'
    }

    if (step.number === '3') {
        return resolvedTheme.value === 'dark'
            ? 'border-2 border-white bg-card-surface-gradient text-white'
            : 'border-2 border-primary-action bg-card text-app-text'
    }

    return resolvedTheme.value === 'dark'
        ? 'border border-app-border bg-card-surface-gradient text-white'
        : 'border border-app-border-soft bg-status-progress-bg text-app-text'
}
</script>

<template>
    <div class="min-h-screen bg-page font-mono text-app-text transition-colors duration-200">
        <main>
            <section class="mx-auto w-full max-w-[1635px] px-4 pt-8 sm:px-5 sm:pt-[46px]">
                <div class="overflow-hidden rounded-[9px] border-2 border-app-border bg-panel-gradient xl:min-h-[640px]">
                    <div class="border-b-2 border-app-border bg-panel-gradient px-4 py-3 text-[16px] leading-tight text-app-text sm:px-5 sm:py-4 sm:text-[24px] xl:text-[26px]">
                        &gt; SELECT * FROM learnsql_courses;
                    </div>

                    <div class="grid items-start gap-10 px-4 py-8 md:px-8 xl:grid-cols-[minmax(0,650px)_minmax(620px,1fr)] xl:gap-[56px] xl:px-[38px] xl:py-9">
                        <div class="flex flex-col justify-start xl:self-stretch">
                            <h1 class="max-w-[680px] text-[34px] font-medium leading-[1.18] text-app-text sm:text-[42px] xl:text-[52px]">
                                Изучайте SQL через<br />практику
                            </h1>

                            <p class="mt-8 max-w-[640px] text-[16px] leading-[1.25] text-app-text sm:text-[18px] xl:mt-8 xl:text-[20px] xl:leading-[1.25]">
                                Решайте реальные задачи, получайте обратную связь и отслеживайте свой прогресс на онлайн платформе по изучению SQL от преподавателей ИТМО
                            </p>

                            <div class="mt-7 flex flex-wrap gap-3 sm:gap-5 xl:mt-8">
                                <RouterLink
                                    :to="startLearningRoute"
                                    class="inline-flex h-11 w-full items-center justify-center gap-3 rounded-[8px] bg-primary-gradient text-[14px] text-white shadow-sm transition hover:opacity-90 sm:w-[240px] xl:h-[54px] xl:text-[16px]"
                                >
                                    <AppIcon name="play" :size="20" />
                                    {{ startLearningText }}
                                </RouterLink>

                                <RouterLink
                                    to="/courses/all"
                                    class="inline-flex h-11 w-full items-center justify-center gap-3 rounded-[8px] border-2 border-app-border bg-surface-contrast text-[14px] text-app-text transition hover:bg-panel sm:w-[240px] xl:h-[54px] xl:text-[16px]"
                                >
                                    <AppIcon name="book" :size="24" />
                                    Смотреть курсы
                                </RouterLink>
                            </div>
                            <RouterLink to="#textbooks" class="mt-5 inline-flex items-center gap-2 underline underline-offset-4">
                                Учебники по курсам ↓
                            </RouterLink>

                            <div class="mt-8 w-full xl:mt-0 xl:flex xl:flex-1 xl:items-center">
                                <div class="grid w-full max-w-[650px] grid-cols-2 items-center gap-y-6 rounded-[19px] border-2 border-app-border bg-card-surface-gradient px-5 py-7 sm:grid-cols-4 xl:grid-cols-2 xl:gap-y-7 xl:px-7 xl:py-8 2xl:grid-cols-4 2xl:px-8 2xl:py-9">
                                    <div
                                        v-for="(stat, index) in landingStats"
                                        :key="stat.label"
                                        :class="[
                                        'flex min-h-[68px] flex-col items-center justify-start px-3 text-center sm:px-4 xl:px-6 2xl:px-6',
                                        index !== landingStats.length - 1 ? 'sm:border-r-2 sm:border-app-border xl:border-r-0 2xl:border-r-2' : '',
                                    ]"
                                >
                                        <div class="flex h-[32px] items-center justify-center text-[26px] font-medium leading-none text-app-text xl:text-[28px] 2xl:text-[30px]">{{ stat.value }}</div>
                                        <div class="mt-2.5 flex min-h-[28px] items-start justify-center text-[12px] leading-tight text-app-text xl:text-[12px] 2xl:text-[13px]">{{ stat.label }}</div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="w-full self-start overflow-hidden rounded-[19px] border-2 border-app-border bg-card-surface-gradient">
                            <div class="flex min-h-[52px] items-center justify-between gap-4 border-b-2 border-app-border px-4 py-3 text-[12px] text-app-text sm:text-[14px] xl:h-[70px] xl:px-[28px] xl:py-0 xl:text-[16px]">
                                <span>&gt;&gt;&gt; editor / result / schema</span>
                                <span>[ v1 ]</span>
                            </div>

                            <div class="grid gap-4 p-4 md:grid-cols-[minmax(0,1.65fr)_minmax(170px,0.85fr)] xl:gap-[20px] xl:p-[24px]">
                                <div class="rounded-[13px] border-2 border-app-border bg-inner-panel-gradient">
                                    <div class="border-b-2 border-app-border px-4 py-3 text-[12px] text-app-text sm:px-6 sm:py-4">query.sql</div>
                                    <div class="space-y-4 px-4 py-5 text-[14px] leading-none sm:px-6 sm:text-[17px] xl:space-y-5 xl:px-8 xl:py-7 xl:text-[19px]">
                                        <p><span class="text-app-text">1</span>&nbsp;&nbsp;SELECT <span class="text-sql-pink">u.name</span>,</p>
                                        <p><span class="text-app-text">2</span>&nbsp;&nbsp;<span class="text-primary-action">COUNT(*)</span> AS orders</p>
                                        <p><span class="text-app-text">3</span>&nbsp;&nbsp;FROM users u</p>
                                        <p><span class="text-app-text">4</span>&nbsp;&nbsp;JOIN orders o ON</p>
                                        <p><span class="text-app-text">5</span>&nbsp;&nbsp;o.user_id = u.id;</p>
                                    </div>
                                </div>

                                <div class="rounded-[13px] border-2 border-app-border bg-inner-panel-gradient">
                                    <div class="border-b-2 border-app-border px-4 py-3 text-[12px] text-app-text sm:px-6 sm:py-4">result</div>
                                    <div class="space-y-3 p-4 text-[12px] sm:space-y-[14px] sm:p-6 xl:p-5">
                                        <div class="grid h-[47px] grid-cols-[1fr_auto] items-center rounded-[9px] border border-app-border bg-result-header px-[16px]">
                                            <span>name</span>
                                            <span class="justify-self-end text-right">orders</span>
                                        </div>
                                        <div class="grid h-[47px] grid-cols-[1fr_auto] items-center rounded-[9px] border border-app-border px-[16px]">
                                            <span>Anna</span>
                                            <span class="justify-self-end text-right">14</span>
                                        </div>
                                        <div class="grid h-[47px] grid-cols-[1fr_auto] items-center rounded-[9px] border border-app-border px-[16px]">
                                            <span>Mark</span>
                                            <span class="justify-self-end text-right">11</span>
                                        </div>
                                        <div class="grid h-[47px] grid-cols-[1fr_auto] items-center rounded-[9px] border border-app-border px-[16px]">
                                            <span>Iris</span>
                                            <span class="justify-self-end text-right">8</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div class="grid gap-4 px-4 pb-4 md:grid-cols-2 xl:gap-[20px] xl:px-[24px] xl:pb-[24px]">
                                <div class="rounded-[13px] border-2 border-app-border bg-inner-panel-gradient px-4 py-5 sm:px-6 xl:px-[34px] xl:py-[25px]">
                                    <div class="text-[12px] text-app-text">Схема</div>
                                    <div class="mx-auto mt-6 w-[150px] sm:mt-8 sm:w-[164px] xl:mt-8">
                                        <DatabaseSchemaIllustration />
                                    </div>
                                    <p class="mt-[23px] text-center text-[12px] text-app-text">таблицы, поля и связи</p>
                                </div>

                                <div class="rounded-[13px] border-2 border-app-border bg-inner-panel-gradient px-4 py-5 sm:px-6 xl:px-[35px] xl:py-[25px]">
                                    <div class="text-[12px] text-app-text">Прогресс</div>
                                    <div class="mt-6 space-y-6 text-[14px] xl:mt-[31px] xl:space-y-[29px]">
                                        <div>
                                            <div class="flex justify-between"><span>SELECT</span><span>65%</span></div>
                                            <div class="mt-[14px] h-[11px] rounded-full bg-progress-track">
                                                <div class="h-full w-[65%] rounded-full bg-primary-action"></div>
                                            </div>
                                        </div>
                                        <div>
                                            <div class="flex justify-between"><span>JOIN</span><span>35%</span></div>
                                            <div class="mt-[14px] h-[11px] rounded-full bg-progress-track">
                                                <div class="h-full w-[35%] rounded-full bg-progress-green"></div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section id="textbooks" class="mx-auto mt-12 w-full max-w-[1635px] px-4 sm:px-5">
                <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <h2 class="text-2xl font-bold">Учебники по курсам</h2>
                    <RouterLink to="/textbooks" class="underline">Весь указатель →</RouterLink>
                </div>
                <BookIndex />
                <RouterLink v-if="!isAuth" to="/login?redirect=/textbooks" class="mt-4 inline-block underline">
                    Войти и открыть материалы курсов
                </RouterLink>
            </section>
            <section class="mx-auto mt-14 w-full max-w-[1635px] px-4 sm:px-5 xl:mt-[110px]">
                <div class="rounded-[9px] border-2 border-app-border bg-panel-gradient px-5 py-10 sm:px-8 xl:min-h-[523px] xl:px-[38px] xl:py-[58px]">
                    <div class="text-center">
                        <h2 class="text-[28px] font-medium leading-tight text-app-text sm:text-[34px] xl:text-[40px]">Всё необходимое для изучения SQL</h2>
                        <p class="mx-auto mt-3 max-w-[670px] text-[14px] leading-[1.45] text-app-muted sm:text-[16px]">
                            Современная платформа для эффективного изучения SQL с акцентом на практику и результат
                        </p>
                    </div>

                    <div class="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-4 xl:mt-[62px] xl:gap-[95px]">
                        <article
                            v-for="feature in landingFeatures"
                            :key="feature.title"
                            class="min-h-[180px] rounded-[19px] border border-app-border bg-card-surface-gradient px-[23px] py-[26px] xl:min-h-[221px]"
                        >
                            <div
                                class="flex h-[45px] w-[45px] items-center justify-center rounded-[10px] bg-icon-box"
                                :class="getFeatureIconClass()"
                            >
                                <AppIcon :name="feature.icon" :size="23" />
                            </div>
                            <h3 class="mt-6 text-[16px] font-normal leading-tight text-app-text xl:mt-[34px] xl:text-[18px]">{{ feature.title }}</h3>
                            <p class="mt-[18px] text-[13px] leading-[1.45] text-app-muted xl:text-[14px] xl:leading-[1.5]">{{ feature.text }}</p>
                        </article>
                    </div>
                </div>
            </section>

            <section class="mx-auto mt-16 w-full max-w-[880px] px-4 pb-16 sm:px-5 xl:mt-[135px] xl:pb-[90px]">
                <div class="text-center">
                    <h2 class="text-[28px] font-medium leading-tight text-app-text sm:text-[34px] xl:text-[40px]">Ваш путь в изучении SQL</h2>
                    <p class="mt-4 text-[14px] text-app-muted sm:text-[16px]">Структурированная программа от основ до продвинутых техник</p>
                </div>

                <div class="relative mt-10 xl:mt-[70px]">
                    <div
                        v-for="(step, index) in learningSteps"
                        :key="step.title"
                        class="relative grid grid-cols-[48px_1fr] gap-4 pb-[23px] sm:grid-cols-[64px_1fr] sm:gap-[24px]"
                    >
                        <div
                            v-if="index < learningSteps.length - 1"
                            class="absolute left-[24px] top-[24px] border-l-2 border-app-border bottom-[-24px] sm:left-[32px] sm:top-[32px] sm:bottom-[-32px]"
                        ></div>
                        <div
                            :class="[
                                'z-10 flex h-12 w-12 items-center justify-center rounded-[12px] text-[18px] sm:h-[64px] sm:w-[64px] sm:text-[24px]',
                                getStepIndicatorClass(step),
                            ]"
                        >
                            <AppIcon v-if="step.icon" :name="step.icon" :size="22" />
                            <span v-else>{{ step.number }}</span>
                        </div>

                        <article class="min-h-[92px] rounded-[12px] border border-app-border-soft bg-panel-gradient px-4 py-4 sm:px-[28px] sm:py-[21px]">
                            <div class="flex items-start justify-between gap-3">
                                <div>
                                    <h3 class="text-[16px] font-normal text-app-text sm:text-[18px]">{{ step.title }}</h3>
                                    <p class="mt-[10px] text-[12px] font-normal text-app-muted sm:text-[13px]">{{ step.text }}</p>
                                </div>
                                <span
                                    v-if="step.status"
                                    :class="[
                                        'shrink-0 rounded-full px-[10px] py-[5px] text-[11px]',
                                        step.statusTone === 'success'
                                            ? 'bg-status-success-bg text-status-success-text'
                                            : 'bg-status-progress-bg text-status-progress-text',
                                    ]"
                                >
                                    {{ step.status }}
                                </span>
                            </div>
                        </article>
                    </div>
                </div>
            </section>

            <section class="min-h-[360px] bg-panel-gradient py-10 text-center text-app-text xl:min-h-[450px] xl:py-[42px]">
                <div class="mx-auto max-w-[980px] px-5">
                    <div class="mx-auto inline-flex h-[35px] items-center gap-2 rounded-[10px] border border-app-border bg-surface-contrast px-[18px] text-[12px] text-app-text">
                        <AppIcon name="spark" :size="20" class="text-app-text" />
                        Присоединяйтесь к LearnSQL
                    </div>

                    <h2 class="mt-7 text-[30px] font-medium leading-tight sm:text-[38px] xl:mt-[34px] xl:whitespace-nowrap xl:text-[48px]">Начните изучать SQL уже сегодня</h2>

                    <p class="mt-5 text-[15px] leading-[1.35] text-app-muted sm:text-[18px] xl:mt-[28px]">
                        Решайте задачи, проходите курсы, отслеживайте прогресс и становитесь<br class="hidden xl:block" />
                        экспертом SQL на современной платформе обучения
                    </p>

                    <div class="mt-8 flex flex-wrap justify-center gap-4 xl:mt-[45px]">
                        <RouterLink
                            :to="startLearningRoute"
                            class="inline-flex h-12 w-full items-center justify-center rounded-[8px] bg-primary-gradient text-[14px] text-white transition hover:opacity-90 sm:w-[214px] xl:h-[54px] xl:text-[16px]"
                        >
                            {{ startLearningText }}
                        </RouterLink>

                        <RouterLink
                            :to="bottomSecondaryRoute"
                            class="inline-flex h-12 w-full items-center justify-center rounded-[8px] border border-app-border bg-surface-contrast text-[14px] text-app-text transition hover:bg-panel sm:w-[129px] xl:h-[54px] xl:text-[16px]"
                        >
                            {{ bottomSecondaryText }}
                        </RouterLink>
                    </div>

                    <div class="mt-8 flex flex-wrap justify-center gap-5 text-[12px] sm:gap-[62px] sm:text-[14px] xl:mt-[45px]">
                        <span class="inline-flex items-center gap-1"><AppIcon name="check-circle" :size="20" class="text-primary-action" /> Бесплатный доступ</span>
                        <span class="inline-flex items-center gap-1"><AppIcon name="check-circle" :size="20" class="text-primary-action" /> Связь с преподавателями</span>
                        <span class="inline-flex items-center gap-1"><AppIcon name="check-circle" :size="20" class="text-primary-action" /> 100+ задач</span>
                    </div>
                </div>
            </section>
        </main>
    </div>
</template>
