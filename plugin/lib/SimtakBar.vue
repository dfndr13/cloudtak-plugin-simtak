<template>
    <div
        v-if='state.exercise'
        class='d-flex align-items-center gap-2 text-nowrap'
    >
        <span class='badge bg-yellow text-dark'>EXERCISE</span>
        <span class='small'>{{ clock(state.exercise.elapsed) }} / {{ clock(state.exercise.duration) }}</span>
        <button
            v-if='state.exercise.status === "playing"'
            type='button'
            class='btn btn-sm'
            :disabled='state.busy'
            @click='pause'
        >
            Pause
        </button>
        <button
            v-else-if='state.exercise.status === "paused"'
            type='button'
            class='btn btn-sm'
            :disabled='state.busy'
            @click='resume'
        >
            Resume
        </button>
        <button
            type='button'
            class='btn btn-sm btn-danger'
            :disabled='state.busy'
            @click='stop'
        >
            Stop
        </button>
    </div>
</template>

<script setup lang='ts'>
import { clock, pause, resume, state, stop } from './store.ts';
</script>
