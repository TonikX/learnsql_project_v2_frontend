<script setup lang="ts">
import { computed, toRefs } from 'vue';

const props = withDefaults(defineProps<{
    pageCount: number
    currentPage: number
    range?: number
}>(), {
    currentPage: 1,
    range: 5
})

const emit = defineEmits(['pageUpdate',])

const { pageCount, currentPage } = toRefs(props)
const half = props.range >> 1

const range = computed(() => { 
    let start = Math.max(currentPage.value - half, 1)
    let end = start + props.range - 1

    if (end > pageCount.value) {
        start = Math.max(start + pageCount.value - end, 1)
        end = pageCount.value
    } 

    let arr = []
    for (let i = start; i <= end; i++) arr.push(i)
  
    return arr
})

const disabledStyle = "cursor-default pointer-events-none"
const enabledStyle = "cursor-pointer hover:underline"
</script>

<template>
<div class="w-full mt-4 flex justify-center gap-4">
    <div 
        :class="(currentPage > 1) ? enabledStyle : disabledStyle" 
        @click="$emit('pageUpdate', 1)"><<
    </div>
    <template v-for="i in range" :key="i">
        <div v-if="i===currentPage" :class="disabledStyle">[{{ i }}]</div>
        <div v-else :class="enabledStyle" @click="$emit('pageUpdate', i)">{{ i }}</div>
    </template>
    <div 
        :class="(currentPage < pageCount) ? enabledStyle : disabledStyle"
        @click="$emit('pageUpdate', pageCount)" >>>
    </div>
</div>
</template>