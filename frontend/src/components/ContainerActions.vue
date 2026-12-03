<template>
    <div class="container-actions">
        <router-link v-if="running" class="mini-btn shell-btn" :to="bashTo">{{ $t("shell") }}</router-link>
        <span v-else class="text-body-secondary">—</span>
    </div>
</template>

<script>
/**
 * The shell link of a container, shared by the desktop table and the mobile
 * cards. Start, stop, and restart are in ServiceControls.
 */
export default {
    props: {
        status: {
            type: String,
            default: "N/A",
        },
        /** Router location of the Bash terminal for this service */
        bashTo: {
            type: [ Object, String ],
            default: "",
        },
    },
    computed: {
        running() {
            return this.status === "running" || this.status === "healthy";
        },
    },
};
</script>

<style scoped lang="scss">
.container-actions {
    display: flex;
    align-items: center;
    gap: 0.3rem;
}

.shell-btn {
    display: inline-flex;
    align-items: center;
    text-decoration: none;
}
</style>
