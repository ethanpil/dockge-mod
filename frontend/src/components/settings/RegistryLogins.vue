<template>
    <div>
        <div class="my-3">
            <p class="note">{{ $t("registryLoginsNote") }}</p>

            <div v-if="$root.agentCount > 1" class="mb-3">
                <select class="form-select w-auto" :aria-label="$tc('dockgeAgent', 1)" :value="endpoint" @change="changeEndpoint($event.target.value)">
                    <option v-for="(agent, agentEndpoint) in $root.agentList" :key="agentEndpoint" :value="agentEndpoint">
                        {{ $root.endpointDisplayFunction(agentEndpoint) }}
                    </option>
                </select>
            </div>

            <div v-if="!loaded" class="my-3">
                <font-awesome-icon icon="spinner" spin />
            </div>

            <div v-else-if="info">
                <div class="note mb-2">
                    {{ $t("registryLoginsFile", [ info.configDir + "/config.json" ]) }}
                </div>
                <div v-if="info.source === 'data'" class="note mb-2">{{ $t("registryLoginsDataNote") }}</div>
                <div v-if="!info.writable" class="alert alert-warning">{{ $t("registryLoginsReadOnly") }}</div>

                <div v-if="info.logins.length === 0" class="note my-3">{{ $t("noRegistryLogins") }}</div>

                <div v-for="item in info.logins" :key="item.registry" class="target-item">
                    <div class="target-text">
                        <div class="target-name">{{ item.registry }}</div>
                        <div class="target-info">
                            <template v-if="item.helper">{{ $t("registryLoginHelper", [ item.helper ]) }}</template>
                            <template v-else>{{ item.username }}</template>
                        </div>
                        <div v-if="item.warning" class="target-warning">
                            <font-awesome-icon icon="exclamation-circle" class="me-1" />{{ $t(item.warning) }}
                        </div>
                    </div>
                    <button v-if="info.writable" class="btn btn-normal btn-sm" type="button" :disabled="busy" @click="askRemove(item.registry)">
                        <font-awesome-icon icon="trash" /> {{ $t("registryLoginRemove") }}
                    </button>
                </div>

                <button v-if="!form && info.writable" class="btn btn-primary mt-3" type="button" @click="add">
                    <font-awesome-icon icon="plus" /> {{ $t("addRegistryLogin") }}
                </button>
            </div>

            <form v-if="form" class="shadow-box form-box mt-3" autocomplete="off" @submit.prevent="save">
                <div class="mb-3">
                    <label for="registryHost" class="form-label">{{ $t("registryHost") }}</label>
                    <input id="registryHost" v-model="form.registry" type="text" class="form-control" placeholder="ghcr.io" required>
                </div>

                <div class="mb-3">
                    <label for="registryUsername" class="form-label">{{ $t("Username") }}</label>
                    <input id="registryUsername" v-model="form.username" type="text" class="form-control" autocomplete="off" required>
                </div>

                <div class="mb-3">
                    <label for="registryToken" class="form-label">{{ $t("registryToken") }}</label>
                    <input id="registryToken" v-model="form.token" type="password" class="form-control" autocomplete="new-password" required>
                    <div class="form-text">{{ $t("registryTokenHint") }}</div>
                </div>

                <div class="d-flex gap-2 flex-wrap">
                    <button class="btn btn-primary" type="submit" :disabled="busy">
                        <font-awesome-icon v-if="busy" icon="spinner" spin class="me-1" />
                        {{ $t("registryLoginSave") }}
                    </button>
                    <button class="btn btn-secondary ms-auto" type="button" :disabled="busy" @click="form = null">
                        {{ $t("cancel") }}
                    </button>
                </div>
            </form>

            <Confirm ref="confirmRemove" btn-style="btn-danger" :yes-text="$t('registryLoginRemove')" :no-text="$t('cancel')" @yes="remove">
                {{ $t("registryLoginRemoveMsg", [ removing ]) }}
            </Confirm>
        </div>
    </div>
</template>

<script>
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";
import Confirm from "../Confirm.vue";
import { useToast } from "vue-toastification";

export default {
    name: "RegistryLogins",
    components: {
        FontAwesomeIcon,
        Confirm,
    },

    data() {
        return {
            // The agent whose logins are shown, "" for this server
            endpoint: "",
            loaded: false,
            busy: false,
            info: null,
            // The login in the form, or null when the form is closed
            form: null,
            // The registry the remove dialog asks about
            removing: "",
        };
    },

    created() {
        // The cancel functions of the requests that wait for an answer
        this.cancels = [];
        this.toast = useToast();
    },

    mounted() {
        this.load();
    },

    unmounted() {
        this.cancels.forEach((cancel) => cancel());
    },

    methods: {
        /**
         * Send an event to the selected agent. An answer that arrives after
         * the agent changed is dropped.
         * @param {string} event event name
         * @param {Array} args arguments before the callback
         * @param {Function} cb gets the answer, or a timeout result
         * @returns {void}
         */
        request(event, args, cb) {
            const endpoint = this.endpoint;
            const cancel = this.$root.emitAgentWithTimeout(endpoint, event, args, 60000, (res) => {
                this.cancels = this.cancels.filter((c) => c !== cancel);
                if (endpoint === this.endpoint) {
                    cb(res);
                }
            });
            this.cancels.push(cancel);
        },

        /**
         * Show the logins of another agent.
         * @param {string} endpoint the agent endpoint
         * @returns {void}
         */
        changeEndpoint(endpoint) {
            this.endpoint = endpoint;
            this.form = null;
            this.busy = false;
            this.load();
        },

        /**
         * Get the saved logins.
         * @returns {void}
         */
        load() {
            this.loaded = false;
            this.request("getRegistryLogins", [], (res) => {
                this.loaded = true;
                if (res.ok) {
                    this.info = res;
                } else {
                    this.info = null;
                    this.$root.toastRes(res);
                }
            });
        },

        /**
         * Open an empty form.
         * @returns {void}
         */
        add() {
            this.form = {
                registry: "ghcr.io",
                username: "",
                token: "",
            };
        },

        /**
         * Log in. The server checks the login with the registry first.
         * @returns {void}
         */
        save() {
            this.busy = true;
            this.request("addRegistryLogin", [ this.form.registry, this.form.username, this.form.token ], (res) => {
                this.busy = false;
                if (res.ok && res.warning) {
                    // Saved, but pulls with it will fail: keep the toast until closed
                    this.toast.warning(this.$t(res.warning), { timeout: false });
                } else {
                    this.$root.toastRes(res);
                }
                if (res.ok) {
                    this.form = null;
                    this.load();
                }
            });
        },

        /**
         * Ask before a login is removed.
         * @param {string} registry the registry
         * @returns {void}
         */
        askRemove(registry) {
            this.removing = registry;
            this.$refs.confirmRemove.show();
        },

        /**
         * Remove the login the dialog asked about.
         * @returns {void}
         */
        remove() {
            this.busy = true;
            this.request("removeRegistryLogin", [ this.removing ], (res) => {
                this.busy = false;
                this.$root.toastRes(res);
                if (res.ok) {
                    this.load();
                }
            });
        },
    },
};
</script>

<style scoped>
.note {
    font-size: 0.9em;
    color: var(--bs-secondary-color);
    overflow-wrap: anywhere;
}

.target-item {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.5rem 0;
    border-bottom: 1px solid var(--bs-border-color);
}

.target-item:last-of-type {
    border-bottom: 0;
}

.target-text {
    flex: 1;
    min-width: 0;
}

.target-name {
    font-weight: 600;
}

.target-info {
    font-size: 0.85em;
    color: var(--bs-secondary-color);
    overflow-wrap: anywhere;
}

.target-warning {
    font-size: 0.85em;
    color: var(--bs-warning-text-emphasis);
}

.form-box {
    padding: 0.75rem;
}
</style>
