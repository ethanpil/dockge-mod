<template>
    <div class="service-controls">
        <button
            v-if="stopped"
            type="button"
            class="ctl-btn text-success"
            :disabled="processing"
            :title="$t('startStack')"
            :aria-label="$t('startStack')"
            @click="$emit('start')"
        >
            <font-awesome-icon icon="play" fixed-width />
        </button>
        <button
            v-else
            type="button"
            class="ctl-btn text-danger"
            :disabled="processing"
            :title="$t('stopStack')"
            :aria-label="$t('stopStack')"
            @click="$emit('stop')"
        >
            <font-awesome-icon icon="stop" fixed-width />
        </button>
        <button
            type="button"
            class="ctl-btn"
            :disabled="processing || stopped"
            :title="$t('restartStack')"
            :aria-label="$t('restartStack')"
            @click="$emit('restart')"
        >
            <font-awesome-icon icon="rotate" fixed-width />
        </button>
    </div>
</template>

<script>
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";

/** States in which a service has no running container */
const STOPPED_STATES = [ "exited", "created", "dead", "N/A", "" ];

/**
 * Start or stop, and restart, of one service. Stop shows while the
 * container runs; Start shows when it does not. The table asks to confirm.
 */
export default {
    components: {
        FontAwesomeIcon,
    },
    props: {
        status: {
            type: String,
            default: "N/A",
        },
        processing: {
            type: Boolean,
            default: false,
        },
    },
    emits: [
        "start",
        "stop",
        "restart",
    ],
    computed: {
        stopped() {
            return STOPPED_STATES.includes(this.status ?? "");
        },
    },
};
</script>

<style scoped lang="scss">
.service-controls {
    display: inline-flex;
    align-items: center;
    gap: 0.15rem;
}

.ctl-btn {
    border: 1px solid transparent;
    background: transparent;
    border-radius: 6px;
    padding: 0.15rem 0.3rem;
    line-height: 1;
    color: var(--bs-secondary-color);

    &.text-success {
        color: var(--bs-success) !important;
    }

    &.text-danger {
        color: var(--bs-danger) !important;
    }

    &:hover:not(:disabled) {
        border-color: var(--bs-border-color);
        background-color: var(--bs-secondary-bg);
    }

    &:disabled {
        opacity: 0.35;
    }
}
</style>
