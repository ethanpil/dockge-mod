<template>
    <transition name="slide-fade" appear>
        <div>
            <div class="d-flex align-items-center gap-3 mb-3 flex-wrap">
                <h1 class="page-title">{{ $t("resources") }}</h1>
                <select v-if="$root.agentCount > 1" class="form-select w-auto" :aria-label="$tc('dockgeAgent', 1)" :value="endpoint" @change="changeEndpoint($event.target.value)">
                    <option v-for="(agent, agentEndpoint) in $root.agentList" :key="agentEndpoint" :value="agentEndpoint">
                        {{ $root.endpointDisplayFunction(agentEndpoint) }}
                    </option>
                </select>
            </div>

            <!-- Images -->
            <div class="panel">
                <div class="panel-head">
                    <span class="panel-title">{{ $t("images") }}</span>
                    <span class="panel-note me-auto">{{ resources.images.length }}</span>
                    <button class="mini-btn" type="button" :disabled="busy.images" :title="$t('refresh')" :aria-label="$t('refresh')" @click="load('images')">
                        <font-awesome-icon :icon="busy.images ? 'spinner' : 'rotate'" :spin="busy.images" />
                    </button>
                    <button class="mini-btn" type="button" :disabled="busy.images" :title="$t('pruneDanglingImagesNote')" @click="ask('prune', 'images')">
                        {{ $t("pruneDanglingImages") }}
                    </button>
                    <button class="mini-btn text-danger" type="button" :disabled="busy.images" :title="$t('pruneUnusedImagesNote')" @click="ask('prune', 'images-all')">
                        {{ $t("pruneUnusedImages") }}
                    </button>
                </div>
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>{{ $t("image") }}</th>
                                <th>{{ $t("imageId") }}</th>
                                <th>{{ $t("size") }}</th>
                                <th>{{ $t("created") }}</th>
                                <th>{{ $t("inUse") }}</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-if="resources.images.length === 0">
                                <td colspan="6" class="note">{{ busy.images ? $t("loading") : $t("noResources") }}</td>
                            </tr>
                            <tr v-for="img in resources.images" :key="img.ID + img.Repository + img.Tag">
                                <td class="mono">{{ img.Repository }}:{{ img.Tag }}</td>
                                <td class="mono note">{{ shortId(img.ID) }}</td>
                                <td>{{ img.Size }}</td>
                                <td>{{ img.CreatedSince }}</td>
                                <td>
                                    <span class="badge state-badge" :class="useClass(img.inUse)">
                                        {{ useText(img.inUse) }}
                                    </span>
                                </td>
                                <td class="text-end">
                                    <button class="mini-btn text-danger" type="button" :disabled="busy.images" @click="ask('remove', 'images', imageName(img))">
                                        {{ $t("remove") }}
                                    </button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Volumes -->
            <div class="panel">
                <div class="panel-head">
                    <span class="panel-title">{{ $t("volumes") }}</span>
                    <span class="panel-note me-auto">{{ resources.volumes.length }}</span>
                    <button class="mini-btn" type="button" :disabled="busy.volumes" :title="$t('refresh')" :aria-label="$t('refresh')" @click="load('volumes')">
                        <font-awesome-icon :icon="busy.volumes ? 'spinner' : 'rotate'" :spin="busy.volumes" />
                    </button>
                    <button class="mini-btn text-danger" type="button" :disabled="busy.volumes" :title="$t('pruneVolumesNote')" @click="ask('prune', 'volumes')">
                        {{ $t("pruneAnonymousVolumes") }}
                    </button>
                </div>
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>{{ $t("name") }}</th>
                                <th>{{ $t("driver") }}</th>
                                <th>{{ $t("inUse") }}</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-if="resources.volumes.length === 0">
                                <td colspan="4" class="note">{{ busy.volumes ? $t("loading") : $t("noResources") }}</td>
                            </tr>
                            <tr v-for="vol in resources.volumes" :key="vol.Name">
                                <td class="mono">{{ vol.Name }}</td>
                                <td>{{ vol.Driver }}</td>
                                <td>
                                    <span class="badge state-badge" :class="useClass(vol.inUse)">
                                        {{ useText(vol.inUse) }}
                                    </span>
                                </td>
                                <td class="text-end">
                                    <!-- Docker refuses to remove a volume that
                                         a container uses -->
                                    <button v-if="vol.inUse === false" class="mini-btn text-danger" type="button" :disabled="busy.volumes" @click="ask('remove', 'volumes', vol.Name)">
                                        {{ $t("remove") }}
                                    </button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Networks -->
            <div class="panel">
                <div class="panel-head">
                    <span class="panel-title">{{ $t("networks") }}</span>
                    <span class="panel-note me-auto">{{ resources.networks.length }}</span>
                    <button class="mini-btn" type="button" :disabled="busy.networks" :title="$t('refresh')" :aria-label="$t('refresh')" @click="load('networks')">
                        <font-awesome-icon :icon="busy.networks ? 'spinner' : 'rotate'" :spin="busy.networks" />
                    </button>
                    <button class="mini-btn text-danger" type="button" :disabled="busy.networks" :title="$t('pruneNetworksNote')" @click="ask('prune', 'networks')">
                        {{ $t("pruneUnusedNetworks") }}
                    </button>
                </div>
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>{{ $t("name") }}</th>
                                <th>{{ $t("driver") }}</th>
                                <th>{{ $t("scope") }}</th>
                                <th>{{ $t("inUse") }}</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-if="resources.networks.length === 0">
                                <td colspan="5" class="note">{{ busy.networks ? $t("loading") : $t("noResources") }}</td>
                            </tr>
                            <template v-for="net in resources.networks" :key="net.ID">
                                <tr>
                                    <td class="mono">
                                        <!-- An agent without the overview event shows no details -->
                                        <button v-if="networkInfo[net.Name]" class="link-btn mono" type="button" :aria-expanded="openNetwork === net.Name" :title="$t('networkDetails')" @click="toggleNetwork(net.Name)">
                                            <font-awesome-icon :icon="openNetwork === net.Name ? 'chevron-down' : 'chevron-right'" class="me-1" />{{ net.Name }}
                                        </button>
                                        <template v-else>{{ net.Name }}</template>
                                    </td>
                                    <td>{{ net.Driver }}</td>
                                    <td>{{ net.Scope }}</td>
                                    <td>
                                        <span class="badge state-badge" :class="useClass(net.inUse)">
                                            {{ useText(net.inUse) }}
                                        </span>
                                    </td>
                                    <td class="text-end">
                                        <!-- Docker refuses to remove a network of a
                                             container, and the networks of docker
                                             itself -->
                                        <button v-if="!isDefaultNetwork(net.Name) && net.inUse === false" class="mini-btn text-danger" type="button" :disabled="busy.networks" @click="ask('remove', 'networks', net.Name)">
                                            {{ $t("remove") }}
                                        </button>
                                    </td>
                                </tr>
                                <tr v-if="openNetwork === net.Name && networkInfo[net.Name]" class="details-row">
                                    <td colspan="5">
                                        <div class="network-facts">
                                            <span v-for="range in networkInfo[net.Name].subnets" :key="range.subnet">
                                                {{ $t("subnet") }} <span class="mono">{{ range.subnet }}</span>
                                                <template v-if="range.gateway">, {{ $t("gateway") }} <span class="mono">{{ range.gateway }}</span></template>
                                            </span>
                                            <span v-if="networkInfo[net.Name].internal" class="badge bg-secondary-subtle text-secondary-emphasis">{{ $t("networkInternal") }}</span>
                                            <span v-if="networkInfo[net.Name].attachable" class="badge bg-secondary-subtle text-secondary-emphasis">{{ $t("networkAttachable") }}</span>
                                        </div>
                                        <div v-if="networkInfo[net.Name].stacks.length > 0" class="network-facts">
                                            {{ $tc("stackCount", networkInfo[net.Name].stacks.length) }}
                                            <template v-for="stack in networkInfo[net.Name].stacks" :key="stack.name">
                                                <router-link v-if="stack.managed" :to="stackLink(stack.name)" class="badge stack-chip">{{ stack.name }}</router-link>
                                                <span v-else class="badge stack-chip other" :title="$t('otherProject')">{{ stack.name }}</span>
                                            </template>
                                        </div>
                                        <table v-if="networkInfo[net.Name].containers.length > 0" class="data-table inner-table">
                                            <thead>
                                                <tr>
                                                    <th>{{ $tc("container", 1) }}</th>
                                                    <th>{{ $t("service") }}</th>
                                                    <th>{{ $t("ip") }}</th>
                                                    <th>{{ $t("state") }}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <tr v-for="container in networkInfo[net.Name].containers" :key="container.name">
                                                    <td class="mono">{{ container.name }}</td>
                                                    <td>{{ container.service ? container.project + " / " + container.service : "" }}</td>
                                                    <td class="mono">{{ [ container.ipv4, container.ipv6 ].filter(Boolean).join(", ") }}</td>
                                                    <td>
                                                        <span class="badge state-badge" :class="container.running ? 'bg-success-subtle text-success-emphasis' : 'bg-secondary-subtle text-secondary-emphasis'">
                                                            {{ container.running ? $t("active") : $t("exited") }}
                                                        </span>
                                                    </td>
                                                </tr>
                                            </tbody>
                                        </table>
                                        <div v-else class="note">{{ $t("noContainersOnNetwork") }}</div>
                                    </td>
                                </tr>
                            </template>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Network map: which stacks share each network -->
            <div v-if="networkMap.length > 0" class="panel">
                <div class="panel-head">
                    <span class="panel-title">{{ $t("networkMap") }}</span>
                    <span class="panel-note me-auto">{{ $t("networkMapNote") }}</span>
                </div>
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>{{ $t("name") }}</th>
                                <th>{{ $t("subnet") }}</th>
                                <th>{{ $tc("stackCount", 2) }}</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="net in networkMap" :key="net.name">
                                <td class="mono">
                                    {{ net.name }}
                                    <span v-if="net.shared" class="badge bg-info-subtle text-info-emphasis ms-1">{{ $t("sharedNetwork") }}</span>
                                </td>
                                <td class="mono">{{ net.subnets.map((range) => range.subnet).join(", ") }}</td>
                                <td>
                                    <template v-for="stack in net.stacks" :key="stack.name">
                                        <router-link v-if="stack.managed" :to="stackLink(stack.name)" class="badge stack-chip">{{ stack.name }}</router-link>
                                        <span v-else class="badge stack-chip other" :title="$t('otherProject')">{{ stack.name }}</span>
                                    </template>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Image updates -->
            <div class="panel">
                <div class="panel-head">
                    <span class="panel-title">{{ $t("imageUpdates") }}</span>
                    <span class="panel-note me-auto"><template v-if="checkRunning">{{ $t("checkProgress", { n: progress.checked, m: progress.total }) }}</template></span>
                    <button class="mini-btn" type="button" :disabled="busy.updates" :title="$t('refresh')" :aria-label="$t('refresh')" @click="loadUpdates">
                        <font-awesome-icon :icon="busy.updates ? 'spinner' : 'rotate'" :spin="busy.updates" />
                    </button>
                    <button class="mini-btn" type="button" :disabled="busy.updates || checkBusy" @click="checkNow">
                        <font-awesome-icon v-if="checkBusy" icon="spinner" spin class="me-1" />
                        {{ $t("checkNow") }}
                    </button>
                </div>
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>{{ $t("image") }}</th>
                                <th>{{ $t("status") }}</th>
                                <th>{{ $t("lastChecked") }}</th>
                                <th>{{ $t("error") }}</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-if="imageUpdates.length === 0">
                                <td colspan="4" class="note">{{ busy.updates ? $t("loading") : $t("noResources") }}</td>
                            </tr>
                            <tr v-for="row in imageUpdates" :key="row.image">
                                <td class="mono">{{ row.image }}</td>
                                <td>
                                    <span class="badge state-badge" :class="row.updateAvailable ? 'bg-warning-subtle text-warning-emphasis' : 'bg-success-subtle text-success-emphasis'">
                                        {{ row.updateAvailable ? $t("updateAvailable") : $t("upToDate") }}
                                    </span>
                                </td>
                                <td>
                                    {{ formatTime(row.checkedAt) }}
                                    <!-- An image that failed waits longer for
                                         its next check -->
                                    <div v-if="hasNextCheck(row)" class="note">{{ $t("nextCheck", { t: formatTime(row.nextCheck) }) }}</div>
                                </td>
                                <td class="text-danger">{{ row.error }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <Confirm
                ref="confirm" btn-style="btn-danger" :busy="confirmBusy" no-on-dismiss
                :yes-text="$t('remove')" :no-text="$t('cancel')" @yes="run" @no="dialogOpen = false"
            >
                <span v-if="pending && pending.action === 'remove'">{{ $t("removeResourceMsg", [ pending.name ]) }}</span>
                <template v-else-if="pending">
                    <p id="plan-title">{{ $t("pruneWillRemove", { n: pending.candidates.length }) }}</p>
                    <!-- The list can scroll. A keyboard needs the focus in it. -->
                    <ul class="plan-list" tabindex="0" role="group" aria-labelledby="plan-title">
                        <!-- Two rows of docker images can hold the same ID,
                             thus the position gives the key -->
                        <li v-for="(item, index) in pending.candidates" :key="index">
                            {{ item.name }}
                            <span v-if="item.detail" class="note">({{ item.detail }})</span>
                        </li>
                    </ul>
                    <p v-if="pending.kept > 0" class="note mb-0">{{ $t("pruneKept", { n: pending.kept }) }}</p>
                </template>
            </Confirm>
        </div>
    </transition>
</template>

<script>
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";
import dayjs from "dayjs";
import Confirm from "../components/Confirm.vue";

const KINDS = [ "images", "volumes", "networks" ];

// A removal runs docker rm one item at a time, which can take minutes
const REMOVE_TIMEOUT = 5 * 60 * 1000;
const DEFAULT_NETWORKS = [ "bridge", "host", "none" ];

export default {
    components: {
        FontAwesomeIcon,
        Confirm,
    },

    data() {
        return {
            resources: {
                images: [],
                volumes: [],
                networks: [],
            },
            imageUpdates: [],
            // Details of each network by name, from getNetworkOverview
            networkInfo: {},
            // The network whose details are open
            openNetwork: null,
            busy: {
                images: false,
                volumes: false,
                networks: false,
                updates: false,
            },
            checking: false,
            // The action that waits for the answer of the confirm dialog
            pending: null,
            // True while the dialog is on screen. A plan that arrives late
            // must not change the question that the user reads.
            dialogOpen: false,
            // True while the action of the dialog runs
            confirmBusy: false,
        };
    },

    computed: {
        endpoint() {
            return this.$route.params.endpoint || "";
        },

        /** The state of the check that the server sends */
        progress() {
            return this.$root.imageUpdateProgressOf(this.endpoint);
        },

        /**
         * Networks that stacks use, for the network map. Networks shared by
         * two or more stacks of this server come first.
         * @returns {object[]}
         */
        networkMap() {
            return Object.values(this.networkInfo)
                .filter((net) => net.stacks.length > 0 && net.name !== "host" && net.name !== "none")
                .map((net) => ({
                    ...net,
                    shared: net.stacks.filter((stack) => stack.managed).length > 1,
                }))
                .sort((a, b) => Number(b.shared) - Number(a.shared) || b.stacks.length - a.stacks.length || a.name.localeCompare(b.name));
        },

        /** True while a check runs on the server */
        checkRunning() {
            return this.progress.running;
        },

        /** True while this page waits for a check, or a check runs */
        checkBusy() {
            return this.checking || this.checkRunning;
        },
    },

    watch: {
        endpoint() {
            // The check of the host before this one is not the check of
            // this host, thus the button becomes usable again
            this.checking = false;
            // The plan belongs to the host before this one. A removal
            // must not go to a different host.
            this.closeDialog();
            this.loadAll();
        },

        // The check ended. The rows load one time, and the button
        // becomes usable again.
        checkRunning(running) {
            if (running) {
                return;
            }
            this.checking = false;
            this.loadUpdates();
        },

        // A check that gives no progress event, for example on an older
        // agent, must not keep the button closed
        checking(value) {
            clearTimeout(this.checkTimer);
            if (value) {
                this.checkTimer = setTimeout(() => {
                    this.checking = false;
                }, 120000);
            }
        },
    },

    mounted() {
        this.loadAll();
    },

    unmounted() {
        // The requests that wait must stay quiet after the page is gone
        this.cancels.forEach((cancel) => cancel());
        clearTimeout(this.checkTimer);
    },

    created() {
        // The cancel functions of the requests that wait for an answer
        this.cancels = [];
    },

    methods: {
        /**
         * Send an event to the agent of this page. The answer is for the
         * agent that the page showed at the time of the request. An answer
         * for a different agent is ignored, because the page changed in
         * the interval.
         * @param {string} event event name
         * @param {Array} args arguments before the callback
         * @param {Function} cb gets the answer, or a timeout result
         * @returns {void}
         */
        request(event, args, cb, timeoutMs = 30000) {
            const endpoint = this.endpoint;
            const cancel = this.$root.emitAgentWithTimeout(endpoint, event, args, timeoutMs, (res) => {
                this.cancels = this.cancels.filter((c) => c !== cancel);
                if (endpoint !== this.endpoint) {
                    return;
                }
                cb(res);
            });
            this.cancels.push(cancel);
        },

        /**
         * Go to the page of a different agent.
         * @param {string} endpoint the agent endpoint
         * @returns {void}
         */
        changeEndpoint(endpoint) {
            this.$router.push(endpoint ? `/resources/${endpoint}` : "/resources");
        },

        /**
         * Get all lists from the agent.
         * @returns {void}
         */
        loadAll() {
            KINDS.forEach((kind) => this.load(kind));
            this.loadUpdates();
        },

        /**
         * Get one list from the agent.
         * @param {string} kind images, volumes, or networks
         * @returns {void}
         */
        load(kind) {
            this.busy[kind] = true;
            if (kind === "networks") {
                this.loadNetworkOverview();
            }
            this.request("getDockerResources", [ kind ], (res) => {
                this.busy[kind] = false;
                if (res.ok) {
                    this.resources[kind] = res.resources;
                } else {
                    this.resources[kind] = [];
                    this.$root.toastRes(res);
                }
            });
        },

        /**
         * Get the details of the networks. An agent without this event
         * (Dockge, or an older dockge-mod) does not answer; the page then
         * shows the plain list.
         * @returns {void}
         */
        loadNetworkOverview() {
            this.request("getNetworkOverview", [], (res) => {
                const info = {};
                if (res.ok && Array.isArray(res.networks)) {
                    for (const net of res.networks) {
                        info[net.name] = net;
                    }
                }
                this.networkInfo = info;
                if (this.openNetwork !== null && !info[this.openNetwork]) {
                    this.openNetwork = null;
                }
            });
        },

        /**
         * Open or close the details of a network.
         * @param {string} name the network name
         * @returns {void}
         */
        toggleNetwork(name) {
            this.openNetwork = this.openNetwork === name ? null : name;
        },

        /**
         * The page of a stack on this agent.
         * @param {string} name the stack name
         * @returns {string} the route
         */
        stackLink(name) {
            return this.endpoint ? `/compose/${name}/${this.endpoint}` : `/compose/${name}`;
        },

        /**
         * Get the image update rows from the agent.
         * @returns {void}
         */
        loadUpdates() {
            this.busy.updates = true;
            this.request("getImageUpdates", [], (res) => {
                this.busy.updates = false;
                if (res.ok) {
                    this.imageUpdates = res.imageUpdates;
                } else {
                    this.imageUpdates = [];
                    this.$root.toastRes(res);
                }
            });
        },

        /**
         * Start a check on the agent. The check runs in the background.
         * The progress events show the count, and the watch loads the rows
         * again at the end of the check.
         * @returns {void}
         */
        checkNow() {
            this.checking = true;
            this.request("checkImageUpdates", [], (res) => {
                if (!res.ok) {
                    this.checking = false;
                    this.$root.toastRes(res);
                    return;
                }
                // A check that already runs gives started false. The rows
                // load now, thus the page shows the last result of the
                // check that runs.
                if (res.started === false) {
                    this.checking = false;
                    this.$root.toastRes({
                        ok: true,
                        msg: "checkInProgress",
                        msgi18n: true,
                    });
                    this.loadUpdates();
                }
            });
        },

        /**
         * Open the confirm dialog for a remove or a prune.
         * @param {string} action remove or prune
         * @param {string} kind the resource kind, or the prune kind
         * @param {string} [name] the resource name, for a remove
         * @returns {void}
         */
        ask(action, kind, name) {
            if (action === "prune") {
                this.askPrune(kind);
                return;
            }
            this.pending = { action,
                kind,
                name };
            this.showDialog();
        },

        /**
         * Get the plan of a prune, then show it in the confirm dialog. The
         * user reads the full list of the items before the prune runs.
         * @param {string} kind images, images-all, volumes, or networks
         * @returns {void}
         */
        askPrune(kind) {
            const listKind = this.listKindOf(kind);
            const endpoint = this.endpoint;
            this.busy[listKind] = true;
            this.request("getPrunePlan", [ kind ], (res) => {
                this.busy[listKind] = false;
                // The user went to a different host, or a dialog is
                // already on screen. A new question here would change
                // the text above the buttons that the user reads.
                if (this.endpoint !== endpoint || this.dialogOpen) {
                    return;
                }
                if (!res.ok) {
                    this.$root.toastRes(res);
                    return;
                }
                // An empty plan needs no question
                if (res.candidates.length === 0) {
                    this.$root.toastRes({
                        ok: true,
                        msg: "pruneNothingToRemove",
                        msgi18n: true,
                    });
                    return;
                }
                this.pending = { action: "prune",
                    kind,
                    candidates: res.candidates,
                    kept: res.kept };
                this.showDialog();
            });
        },

        /**
         * Show the confirm dialog for the action in pending.
         * @returns {void}
         */
        showDialog() {
            this.dialogOpen = true;
            this.confirmBusy = false;
            this.$refs.confirm.show();
        },

        /**
         * Close the dialog and forget its action. A change of the host
         * needs this, because the plan belongs to the host before it.
         * @returns {void}
         */
        closeDialog() {
            if (this.dialogOpen) {
                this.$refs.confirm?.hide();
            }
            this.dialogOpen = false;
            this.confirmBusy = false;
            this.pending = null;
        },

        /**
         * Run the action that the user confirmed, then load the list again.
         *
         * The data of the dialog stays. The dialog is still on screen while
         * it closes, and it must keep its text to the end of the animation.
         * @returns {void}
         */
        run() {
            // The buttons stay on screen while the dialog closes. A
            // second press must not send the action again.
            if (this.confirmBusy || !this.pending) {
                return;
            }
            this.confirmBusy = true;
            this.dialogOpen = false;

            const { action, kind, name, candidates } = this.pending;
            const listKind = this.listKindOf(kind);
            this.busy[listKind] = true;

            if (action === "remove") {
                this.request("removeDockerResource", [ kind, name ], (res) => {
                    this.busy[listKind] = false;
                    this.confirmBusy = false;
                    this.$root.toastRes(res);
                    this.load(listKind);
                }, REMOVE_TIMEOUT);
                return;
            }

            // The server removes only the items of this list. An item
            // that became busy after the plan stays for the next time.
            const accepted = candidates.map((item) => item.id);
            this.request("pruneDockerResources", [ kind, accepted ], (res) => {
                this.busy[listKind] = false;
                this.confirmBusy = false;
                if (res.ok) {
                    this.reportPrune(res);
                } else {
                    this.$root.toastRes(res);
                }
                this.load(listKind);
            }, REMOVE_TIMEOUT);
        },

        /**
         * Tell the user what the prune removed, and what stayed after an
         * error.
         * @param {object} res the answer of pruneDockerResources
         * @returns {void}
         */
        reportPrune(res) {
            const removed = res.removed ? res.removed.length : 0;
            const failed = res.failed ? res.failed.length : 0;
            this.$root.toastRes({
                ok: true,
                msg: { key: "pruneRemoved",
                    values: { n: removed } },
                msgi18n: true,
            });
            if (failed > 0) {
                this.$root.toastRes({
                    ok: false,
                    msg: { key: "pruneFailed",
                        values: { n: failed } },
                    msgi18n: true,
                });
            }
            // A container can take an item between the plan and the
            // removal. The server keeps such an item.
            if (res.skipped > 0) {
                this.$root.toastRes({
                    ok: true,
                    msg: { key: "pruneSkipped",
                        values: { n: res.skipped } },
                    msgi18n: true,
                });
            }
        },

        /**
         * The colour of the badge that shows if a container uses a row.
         * @param {boolean|undefined} inUse the field of the row
         * @returns {string} the class of the badge
         */
        useClass(inUse) {
            if (inUse === undefined) {
                return "bg-warning-subtle text-warning-emphasis";
            }
            return inUse ? "bg-success-subtle text-success-emphasis" : "bg-secondary-subtle text-secondary-emphasis";
        },

        /**
         * The text of that badge. An older agent sends no answer for
         * this field, and the page must not say that the row is free.
         * @param {boolean|undefined} inUse the field of the row
         * @returns {string} the text of the badge
         */
        useText(inUse) {
            if (inUse === undefined) {
                return this.$t("inUseUnknown");
            }
            return inUse ? this.$t("inUseYes") : this.$t("inUseNo");
        },

        /**
         * The list that an action changes.
         * @param {string} kind a resource kind, or a prune kind
         * @returns {string} images, volumes, or networks
         */
        listKindOf(kind) {
            // The prune kind "images-all" belongs to the images list
            return kind === "images-all" ? "images" : kind;
        },

        /**
         * The name that docker accepts for an image.
         * @param {object} img an image row
         * @returns {string} repository:tag, or the ID when the tag is none
         */
        imageName(img) {
            if (img.Tag === "<none>" || img.Repository === "<none>") {
                return img.ID;
            }
            return `${img.Repository}:${img.Tag}`;
        },

        /**
         * The short form of an ID.
         * @param {string} id a docker ID, with or without the sha256 prefix
         * @returns {string} the first 12 characters of the hash
         */
        shortId(id) {
            return (id || "").replace("sha256:", "").substring(0, 12);
        },

        /**
         * True for the networks that docker makes and that you cannot remove.
         * @param {string} name the network name
         * @returns {boolean}
         */
        isDefaultNetwork(name) {
            return DEFAULT_NETWORKS.includes(name);
        },

        /**
         * True when the agent keeps the row for a check at a later time.
         * @param {object} row an image update row
         * @returns {boolean}
         */
        hasNextCheck(row) {
            if (!row.nextCheck) {
                return false;
            }
            return new Date(row.nextCheck).getTime() > Date.now();
        },

        /**
         * A readable time, in the same format as the compose page.
         * @param {string|number} value a date string or a timestamp
         * @returns {string} the time, or an empty string
         */
        formatTime(value) {
            if (!value) {
                return "";
            }
            return dayjs(value).format("YYYY-MM-DD HH:mm:ss");
        },
    },
};
</script>

<style scoped>
.page-title {
    margin: 0;
    font-size: 24px;
    font-weight: 600;
}

.note {
    font-size: 12px;
    color: var(--bs-secondary-color);
}

td, th {
    overflow-wrap: anywhere;
}

/* A network name that opens its details */
.link-btn {
    background: none;
    border: 0;
    padding: 0;
    color: inherit;
    text-align: left;
}

.link-btn:hover {
    text-decoration: underline;
}

.details-row > td {
    background: var(--bs-tertiary-bg);
}

.network-facts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
    margin-bottom: 8px;
    font-size: 13px;
}

.inner-table {
    margin-bottom: 0;
}

.stack-chip {
    margin: 2px 4px 2px 0;
    background: var(--bs-primary-bg-subtle);
    color: var(--bs-primary-text-emphasis);
    text-decoration: none;
    font-weight: 500;
}

/* A compose project that is not a stack of this server */
.stack-chip.other {
    background: var(--bs-secondary-bg-subtle);
    color: var(--bs-secondary-color);
}

/* A long plan must not make the dialog longer than the screen */
.plan-list {
    max-height: 40vh;
    overflow-y: auto;
    padding-left: 1.2rem;
    margin-bottom: 0.5rem;
    overflow-wrap: anywhere;
}
</style>
