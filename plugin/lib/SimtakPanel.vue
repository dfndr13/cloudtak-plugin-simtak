<template>
    <div class='simtak-panel d-flex flex-column w-100 h-100'>
        <div class='d-flex align-items-center gap-2 p-2 border-bottom flex-shrink-0'>
            <button
                type='button'
                class='btn btn-sm btn-ghost-secondary'
                title='Close'
                @click='router.push("/")'
            >
                <IconArrowLeft :size='20' />
            </button>
            <strong class='flex-grow-1'>SimTAK</strong>
            <span class='badge bg-yellow text-dark'>DRY RUN</span>
        </div>

        <div class='flex-grow-1 overflow-auto p-2 d-flex flex-column gap-2'>
            <div class='small text-secondary'>
                Only you see this exercise. Nothing is sent to TAK.
            </div>
            <div
                v-if='state.error'
                class='alert alert-danger mb-0 p-2'
                role='alert'
                v-text='state.error'
            />

            <template v-if='ex'>
                <div class='h3 mb-0'>
                    {{ ex.title }}
                </div>
                <div
                    v-if='ex.status === "failed"'
                    class='alert alert-danger mb-0 p-2'
                    role='alert'
                    v-text='ex.error'
                />
                <template v-else>
                    <div>
                        {{ STATUS[ex.status] ?? ex.status }} · {{ clock(ex.elapsed) }} of {{ clock(ex.duration) }}
                    </div>
                    <div class='progress progress-sm'>
                        <div
                            class='progress-bar'
                            :style='{ width: `${Math.min(100, 100 * ex.elapsed / Math.max(1, ex.duration))}%` }'
                        />
                    </div>
                </template>
                <div class='d-flex gap-2'>
                    <button
                        v-if='ex.status === "playing" || ex.status === "starting"'
                        type='button'
                        class='btn flex-fill'
                        :disabled='state.busy || ex.status === "starting"'
                        @click='pause'
                    >
                        Pause
                    </button>
                    <button
                        v-else-if='ex.status === "paused"'
                        type='button'
                        class='btn btn-primary flex-fill'
                        :disabled='state.busy'
                        @click='resume'
                    >
                        Resume
                    </button>
                    <button
                        type='button'
                        class='btn flex-fill'
                        :class='{ "btn-danger": ex.status !== "failed" }'
                        :disabled='state.busy'
                        @click='stop'
                    >
                        {{ ex.status === 'failed' ? 'Close' : 'Stop' }}
                    </button>
                    <button
                        v-if='ex.status !== "failed"'
                        type='button'
                        class='btn flex-fill'
                        @click='zoomTo'
                    >
                        Zoom to it
                    </button>
                </div>

                <template v-if='ex.status !== "failed"'>
                    <div class='fw-bold mt-2'>
                        Messages
                    </div>
                    <div
                        v-if='!ex.comms.length'
                        class='small text-secondary'
                    >
                        None yet
                    </div>
                    <div
                        v-for='(m, i) in [...ex.comms].reverse()'
                        :key='ex.comms.length - i'
                        class='small'
                    >
                        <span class='text-secondary'>{{ clock(m.t) }}</span> <strong>{{ m.from }}</strong>: {{ m.text }}
                    </div>

                    <div class='fw-bold mt-2'>
                        Units ({{ ex.units.length }})
                    </div>
                    <div
                        v-for='u in ex.units'
                        :key='u.uid'
                        class='small d-flex'
                    >
                        <span class='flex-grow-1 text-truncate'>{{ u.callsign }} <span class='text-secondary'>{{ u.label }}</span></span>
                        <span class='text-secondary text-nowrap'>{{ u.moving ? `${Math.round(u.speed * 2.237)} mph` : 'still' }}</span>
                    </div>
                    <div class='small text-secondary mt-2'>
                        {{ ex.messages.toLocaleString() }} updates would have gone to TAK.
                    </div>
                </template>
            </template>

            <template v-else>
                <label class='fw-bold'>
                    1. Pick a scenario
                    <select
                        class='form-select mt-1'
                        :value='state.picked'
                        @change='pick(($event.target as HTMLSelectElement).value)'
                    >
                        <option value=''>
                            Choose…
                        </option>
                        <optgroup
                            v-for='g in groups'
                            :key='g.name'
                            :label='g.name'
                        >
                            <option
                                v-for='s in g.items'
                                :key='s.id'
                                :value='s.id'
                                v-text='s.title'
                            />
                        </optgroup>
                    </select>
                </label>
                <div
                    v-if='picked'
                    class='small text-secondary'
                >
                    {{ picked.about }} {{ picked.units }} units, {{ Math.round(picked.duration / 60000) }} min.
                </div>

                <div class='fw-bold mt-2'>
                    2. Place it
                </div>
                <button
                    type='button'
                    class='btn'
                    :class='{ "btn-primary": state.placing }'
                    :disabled='!picked'
                    @click='state.placing ? cancelPlacing() : startPlacing()'
                >
                    {{ state.placing ? 'Click the map… (cancel)' : state.place ? 'Move it' : 'Click a place on the map' }}
                </button>

                <label class='fw-bold mt-2'>
                    3. Turn it: {{ state.turn }}°
                    <input
                        type='range'
                        class='form-range'
                        min='0'
                        max='355'
                        step='5'
                        :value='state.turn'
                        :disabled='!state.place'
                        @input='setTurn(Number(($event.target as HTMLInputElement).value))'
                    >
                </label>

                <div class='d-flex gap-2 mt-2'>
                    <button
                        type='button'
                        class='btn btn-primary flex-fill'
                        :disabled='!picked || !state.place || state.busy'
                        @click='play'
                    >
                        Play
                    </button>
                    <button
                        type='button'
                        class='btn flex-fill'
                        :disabled='!state.place'
                        @click='zoomTo'
                    >
                        Zoom to it
                    </button>
                </div>
            </template>
            <div
                v-if='state.version'
                class='small text-secondary mt-auto pt-2'
            >
                SimTAK {{ state.version }}
            </div>
        </div>
    </div>
</template>

<script setup lang='ts'>
import { computed, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { IconArrowLeft } from '@tabler/icons-vue';
import { cancelPlacing, clock, loadScenarios, pause, pick, play, resume, setTurn, startPlacing, state, stop, zoomTo } from './store.ts';
import type { Scenario } from './store.ts';

const STATUS: Record<string, string> = { starting: 'Starting', playing: 'Playing', paused: 'Paused', finished: 'Finished' };

const router = useRouter();
const ex = computed(() => state.exercise);
const picked = computed(() => state.scenarios.find((s) => s.id === state.picked));
const groups = computed(() => {
    const byName = new Map<string, Scenario[]>();
    for (const s of state.scenarios) byName.set(s.group, [...(byName.get(s.group) ?? []), s]);
    return [...byName].map(([name, items]) => ({ name, items }));
});

onMounted(() => { void loadScenarios(); });
onUnmounted(cancelPlacing);
</script>

<style scoped>
/* On a phone CloudTAK gives a menu no frame of its own: keep the map in view above it. */
@media (max-width: 600px) {
    .simtak-panel {
        position: fixed;
        inset: auto 0 0 0;
        height: 55dvh !important;
        z-index: 1030;
        background: var(--tblr-bg-surface, #182433);
        padding-bottom: env(safe-area-inset-bottom, 0px);
    }
}
</style>
