<script setup lang="ts">
import type { ResultTable } from '@/services/textbookService'

defineProps<{ table: ResultTable, title: string }>()
</script>

<template>
    <div class="my-4 overflow-x-auto">
        <table class="text-left text-sm">
            <caption class="pb-2 text-left font-semibold">{{ title }}</caption>
            <thead>
                <tr>
                    <th v-for="(column, i) in table.columns" :key="i" scope="col">{{ column }}</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="(row, index) in table.rows" :key="index">
                    <td v-for="(value, i) in row" :key="i">
                        <em v-if="value === null" class="text-text-secondary">NULL</em>
                        <template v-else>{{ value }}</template>
                    </td>
                </tr>
            </tbody>
        </table>
        <p v-if="!table.rows.length">Нет строк</p>
    </div>
</template>

<style scoped>
th, td { padding: .4rem 1rem; border: 1px solid var(--course-stroke); white-space: pre; }
th { background: var(--course-grid); }
</style>
