<template>
    <div class="panel">
        <div class="panel-head">
            <span class="panel-title">{{ $tc("container", 2) }}</span>
            <span class="panel-note">{{ containerRows.length }}</span>
        </div>

        <!-- One layout renders at a time. Both together would
             double the rows that every 5 second poll patches. -->
        <div v-if="wideLayout" class="ctable-scroll">
            <table class="ctable">
                <thead>
                    <tr>
                        <th class="c-svc">{{ $t("service") }}</th>
                        <th class="c-img">{{ $t("dockerImage") }}</th>
                        <th class="c-state">{{ $t("state") }}</th>
                        <th v-if="serviceActions" class="c-ctl"><span class="visually-hidden">{{ $t("actions") }}</span></th>
                        <th class="c-up">{{ $t("uptime") }}</th>
                        <th class="c-addr">{{ $t("ip") }} / {{ $tc("port", 2) }}</th>
                        <th class="c-num">{{ $t("CPU") }}</th>
                        <th class="c-num">{{ $t("memory") }}</th>
                        <th class="c-num c-net">{{ $t("networkIO") }}</th>
                        <th class="c-num c-blk">{{ $t("blockIO") }}</th>
                        <th class="c-act"></th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="row in containerRows" :key="row.key">
                        <td class="c-svc">
                            <span class="status-dot me-2" :class="'dot-' + row.color"></span><strong class="svc-name" :title="row.service">{{ row.service }}</strong>
                            <div v-if="row.showInstanceName" class="cell-sub">{{ row.instanceName }}</div>
                        </td>
                        <td class="c-img cell-muted">{{ imageOf(row.service) }}</td>
                        <td class="c-state">
                            <span class="badge state-badge" :class="stateBadgeClass(row.status)">{{ row.status }}</span>
                            <div class="cell-sub">
                                <span class="restart-policy" :title="restartPolicyTip(row.restart)">{{ row.restart }}</span>
                            </div>
                        </td>
                        <td v-if="serviceActions" class="c-ctl">
                            <!-- docker compose acts on a service, so the controls
                                 show once per service, on its first row -->
                            <ServiceControls
                                v-if="row.first"
                                :status="row.status"
                                :processing="processing"
                                @start="askServiceAction('start', row.service)"
                                @stop="askServiceAction('stop', row.service)"
                                @restart="askServiceAction('restart', row.service)"
                            />
                        </td>
                        <td class="c-up mono">{{ row.uptime ?? "—" }}</td>
                        <td class="c-addr mono">
                            <div v-if="row.ip">{{ row.ip }}</div>
                            <div v-for="link in row.portLinks" :key="link.text" class="cell-muted">
                                <a v-if="link.url" :href="link.url" target="_blank" rel="noopener" class="port-link">{{ link.text }}</a><span v-else>{{ link.text }}</span>
                            </div>
                            <template v-if="!row.ip && row.portLinks.length === 0">—</template>
                        </td>
                        <td class="c-num mono">{{ row.stat?.CPUPerc ?? "—" }}</td>
                        <td class="c-num mono" :title="memoryTitleOf(row.stat)">
                            <template v-if="row.memUsed">
                                <div>{{ row.memUsed }}</div>
                                <div v-if="row.memPerc" class="cell-muted">{{ row.memPerc }}</div>
                            </template>
                            <template v-else>—</template>
                        </td>
                        <td class="c-num c-net mono cell-muted">
                            <template v-if="row.net">
                                <div><span class="io-k">I</span>{{ row.net.in }}</div>
                                <div><span class="io-k">O</span>{{ row.net.out }}</div>
                            </template>
                            <template v-else>—</template>
                        </td>
                        <td class="c-num c-blk mono cell-muted">
                            <template v-if="row.blk">
                                <div><span class="io-k">I</span>{{ row.blk.in }}</div>
                                <div><span class="io-k">O</span>{{ row.blk.out }}</div>
                            </template>
                            <template v-else>—</template>
                        </td>
                        <td class="c-act">
                            <!-- Actions are service-scoped (docker compose has no per-replica
                             stop), so they render once per service, on its first row. -->
                            <div v-if="row.first" class="act-row">
                                <button v-if="showLogs" type="button" class="mini-btn" :disabled="processing" @click="$emit('service-logs', row.service)">
                                    {{ $t("serviceLogs") }}
                                </button>
                                <ContainerActions :status="row.status" :bash-to="bashLink(row.service)" />
                            </div>
                            <span v-else class="cell-muted">—</span>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>

        <!-- Narrow screens: stacked cards -->
        <div v-else>
            <div v-for="row in containerRows" :key="row.key" class="mcard">
                <div class="mcard-top">
                    <span class="status-dot" :class="'dot-' + row.color"></span>
                    <strong class="text-truncate">{{ row.service }}</strong>
                    <span class="badge state-badge" :class="stateBadgeClass(row.status)">{{ row.status }}</span>
                    <button v-if="row.first && showLogs" type="button" class="mini-btn ms-auto" :disabled="processing" @click="$emit('service-logs', row.service)">
                        {{ $t("serviceLogs") }}
                    </button>
                    <ServiceControls
                        v-if="row.first && serviceActions"
                        :class="{ 'ms-auto': !showLogs }"
                        :status="row.status"
                        :processing="processing"
                        @start="askServiceAction('start', row.service)"
                        @stop="askServiceAction('stop', row.service)"
                        @restart="askServiceAction('restart', row.service)"
                    />
                    <ContainerActions v-if="row.first" :status="row.status" :bash-to="bashLink(row.service)" />
                </div>
                <div class="mcard-img cell-muted">{{ imageOf(row.service) }}</div>
                <div class="mcard-grid">
                    <span class="k">{{ $t("restartPolicy") }}</span><span><span class="restart-policy" :title="restartPolicyTip(row.restart)">{{ row.restart }}</span></span>
                    <span class="k">{{ $t("uptime") }}</span><span class="mono">{{ row.uptime ?? "—" }}</span>
                    <span class="k">{{ $t("ip") }}</span><span class="mono">{{ row.ip || "—" }}</span>
                    <span class="k">{{ $tc("port", 2) }}</span><span class="mono">
                        <template v-if="row.portLinks.length">
                            <div v-for="link in row.portLinks" :key="link.text">
                                <a v-if="link.url" :href="link.url" target="_blank" rel="noopener" class="port-link">{{ link.text }}</a><span v-else>{{ link.text }}</span>
                            </div>
                        </template>
                        <template v-else>—</template>
                    </span>
                    <span class="k">{{ $t("CPU") }}</span><span class="mono">{{ row.stat?.CPUPerc ?? "—" }}</span>
                    <span class="k">{{ $t("memory") }}</span><span class="mono">{{ row.stat?.MemUsage ?? "—" }}</span>
                    <span class="k">{{ $t("networkIO") }}</span><span class="mono">{{ row.stat?.NetIO ?? "—" }}</span>
                    <span class="k">{{ $t("blockIO") }}</span><span class="mono">{{ row.stat?.BlockIO ?? "—" }}</span>
                </div>
            </div>
        </div>

        <Confirm
            ref="confirmServiceAction"
            :btn-style="pendingAction.type === 'stop' ? 'btn-danger' : 'btn-primary'"
            :title="pendingAction.title"
            :yes-text="pendingAction.yesText"
            :no-text="$t('cancel')"
            @yes="runServiceAction"
        >
            <p>{{ pendingAction.message }}</p>
            <p v-if="pendingAction.count > 1" class="mb-0">{{ $t("serviceActionReplicas", [ pendingAction.count ]) }}</p>
        </Confirm>
    </div>
</template>

<script>
import { parseDockerPort } from "../../../common/util-common";
import { formatPorts, formatUptime, isWebUrl } from "../util-frontend";
import Confirm from "./Confirm.vue";
import ContainerActions from "./ContainerActions.vue";
import ServiceControls from "./ServiceControls.vue";

/**
 * The containers of a stack in view mode: a dense table, or stacked
 * cards on a narrow window. The page keeps the service actions and gets
 * one event for each of them.
 */
export default {
    components: {
        Confirm,
        ContainerActions,
        ServiceControls,
    },
    props: {
        /** The services of the compose file */
        services: {
            type: Object,
            default: () => ({}),
        },
        /** The services after env substitution. The image comes from here. */
        envsubstServices: {
            type: Object,
            default: () => ({}),
        },
        /** The container instances of each service */
        serviceStatusList: {
            type: Object,
            default: () => ({}),
        },
        /** The docker stats of each container, by container name */
        dockerStats: {
            type: Object,
            default: () => ({}),
        },
        stack: {
            type: Object,
            required: true,
        },
        endpoint: {
            type: String,
            default: "",
        },
        processing: {
            type: Boolean,
            default: false,
        },
        /** True when the agent has the service log events */
        showLogs: {
            type: Boolean,
            default: false,
        },
        /** True when the agent has the start, stop, and restart service events */
        serviceActions: {
            type: Boolean,
            default: false,
        },
    },
    emits: [
        "start-service",
        "stop-service",
        "restart-service",
        "service-logs",
    ],
    data() {
        return {
            // True when the container table fits. Below this the page shows
            // cards instead. Only one of the two renders at a time.
            wideLayout: true,
            wideLayoutQuery: null,
            // The start, stop, or restart that waits for the user to confirm
            pendingAction: {
                type: "",
                service: "",
                count: 0,
                title: "",
                message: "",
                yesText: "",
            },
        };
    },
    computed: {
        /**
         * One row per container instance of every service, joined with the
         * docker stats when the container is running. Services that have no
         * container yet still get a placeholder row.
         * @return {object[]}
         */
        containerRows() {
            const rows = [];
            for (const service of Object.keys(this.services ?? {})) {
                const restart = this.restartPolicyOf(service);
                const instances = this.serviceStatusList[service];
                if (Array.isArray(instances) && instances.length > 0) {
                    for (const [ i, instance ] of instances.entries()) {
                        const stat = this.dockerStats?.[instance.name] ?? null;
                        // A Dockge agent sends no ports; use the compose file then, as Dockge does
                        const ports = instance.ports !== undefined ? formatPorts(instance.ports) : this.composePorts(service);
                        rows.push({
                            key: `${service}#${i}`,
                            service,
                            // Actions are service-wide, so only the first row carries them
                            first: i === 0,
                            instanceName: instance.name,
                            showInstanceName: instances.length > 1,
                            status: instance.status ?? "N/A",
                            restart,
                            color: this.rowColor(instance.status),
                            uptime: formatUptime(instance.uptime),
                            ip: instance.ip ?? "",
                            portLinks: this.portLinks(ports),
                            stat,
                            memUsed: stat?.MemUsage ? stat.MemUsage.split(" /")[0] : "",
                            memPerc: stat?.MemPerc ?? "",
                            net: this.splitIO(stat?.NetIO),
                            blk: this.splitIO(stat?.BlockIO),
                        });
                    }
                } else {
                    rows.push({
                        key: `${service}#none`,
                        service,
                        first: true,
                        instanceName: "",
                        showInstanceName: false,
                        status: "N/A",
                        restart,
                        color: "secondary",
                        uptime: null,
                        ip: "",
                        portLinks: this.portLinks(this.composePorts(service)),
                        stat: null,
                        memUsed: "",
                        memPerc: "",
                        net: null,
                        blk: null,
                    });
                }
            }
            return rows;
        },
    },
    mounted() {
        // Same value as the bootstrap md breakpoint
        this.wideLayoutQuery = window.matchMedia("(min-width: 768px)");
        this.wideLayout = this.wideLayoutQuery.matches;
        this.wideLayoutQuery.addEventListener("change", this.onWideLayoutChange);
    },
    unmounted() {
        this.wideLayoutQuery?.removeEventListener("change", this.onWideLayoutChange);
    },
    methods: {
        /**
         * Change between the table and the cards when the window changes.
         * @param {MediaQueryListEvent} e the media query change
         * @returns {void}
         */
        onWideLayoutChange(e) {
            this.wideLayout = e.matches;
        },

        /**
         * The restart policy of a service in the compose file. Docker uses
         * "no" when the file sets none.
         * @param {string} service service name
         * @returns {string} for example "unless-stopped"
         */
        restartPolicyOf(service) {
            const value = this.envsubstServices?.[service]?.restart ?? this.services?.[service]?.restart;
            // YAML 1.1 reads an unquoted no as false
            if (value === undefined || value === null || value === false || value === "") {
                return "no";
            }
            return String(value);
        },

        /**
         * What a restart policy does when the server reboots or Docker restarts.
         * @param {string} policy the restart policy
         * @returns {string} the tooltip text
         */
        restartPolicyTip(policy) {
            if (policy === "no") {
                return this.$t("restartPolicyTipNo");
            }
            if (policy === "always") {
                return this.$t("restartPolicyTipAlways");
            }
            if (policy === "unless-stopped") {
                return this.$t("restartPolicyTipUnlessStopped");
            }
            if (policy.startsWith("on-failure")) {
                return this.$t("restartPolicyTipOnFailure");
            }
            return "";
        },

        /**
         * Open the confirm dialog for a start, stop, or restart of a service.
         * @param {string} type start, stop, or restart
         * @param {string} service service name
         * @returns {void}
         */
        askServiceAction(type, service) {
            const instances = this.serviceStatusList[service];
            const yesKeys = {
                start: "startStack",
                stop: "stopStack",
                restart: "restartStack",
            };
            const keys = {
                start: [ "serviceActionStartTitle", "serviceActionStartMsg" ],
                stop: [ "serviceActionStopTitle", "serviceActionStopMsg" ],
                restart: [ "serviceActionRestartTitle", "serviceActionRestartMsg" ],
            };
            this.pendingAction = {
                type,
                service,
                count: Array.isArray(instances) ? instances.length : 0,
                title: this.$t(keys[type][0], [ service ]),
                message: this.$t(keys[type][1], [ service ]),
                yesText: this.$t(yesKeys[type]),
            };
            this.$refs.confirmServiceAction.show();
        },

        /**
         * Send the confirmed action to the page, which runs it.
         * @returns {void}
         */
        runServiceAction() {
            // Another action can start while the dialog is open
            if (this.processing) {
                return;
            }
            const { type, service } = this.pendingAction;
            this.$emit(`${type}-service`, service);
        },

        /**
         * Resolved image of a service after env substitution.
         * @param {string} service service name
         * @returns {string} image reference
         */
        imageOf(service) {
            return this.envsubstServices?.[service]?.image ?? "";
        },

        /**
         * Full memory usage for the cell tooltip. The cell has no room for
         * the limit, but the limit is what makes the percentage meaningful.
         * @param {object|null} stat docker stats entry
         * @returns {string} usage and limit, for example "2.77MiB / 3.822GiB"
         */
        memoryTitleOf(stat) {
            return stat?.MemUsage ?? "";
        },

        /**
         * Divide a docker "in / out" value into its two parts, so the cell
         * can show them on two lines and stay narrow.
         * @param {string|undefined} value for example "2.4kB / 126B"
         * @returns {object|null} the in and out parts, or null when no value
         */
        splitIO(value) {
            if (!value) {
                return null;
            }
            const parts = value.split("/").map((part) => part.trim());
            return {
                in: parts[0] || "—",
                out: parts[1] || "—",
            };
        },

        /**
         * The short-syntax ports of a service in the compose file, in the
         * same form as the ports column.
         * @param {string} service the service name
         * @returns {string} ports joined with ", "
         */
        composePorts(service) {
            const ports = this.envsubstServices?.[service]?.ports;
            if (!Array.isArray(ports)) {
                return "";
            }
            return ports
                .filter((port) => typeof port === "string" || typeof port === "number")
                .map((port) => String(port))
                .join(", ");
        },

        /**
         * Make the ports column into links. The Primary Hostname setting
         * says which name to open. A port with its own bind address keeps
         * that address, because the user set it on purpose.
         * @param {string} ports formatted ports column
         * @returns {object[]} text and url for each port
         */
        portLinks(ports) {
            if (!ports) {
                return [];
            }
            const hostname = this.stack.endpoint
                ? this.stack.primaryHostname
                : (this.$root.info.primaryHostname || location.hostname);

            // The ports text can come from an agent. Only web URLs become links.
            return ports.split(", ").map((port) => {
                const url = parseDockerPort(port, hostname).url;
                return {
                    text: port,
                    url: isWebUrl(url) ? url : null,
                };
            });
        },

        /**
         * Status dot colour for a container state.
         * @param {string} status container state
         * @returns {string} success | danger | secondary
         */
        rowColor(status) {
            if (status === "running" || status === "healthy") {
                return "success";
            }
            if (status === "unhealthy" || status === "exited" || (status ?? "").startsWith("restarting")) {
                return "danger";
            }
            return "secondary";
        },

        /**
         * Theme-adaptive badge classes for a container state.
         * @param {string} status container state
         * @returns {string} badge classes
         */
        stateBadgeClass(status) {
            const color = this.rowColor(status);
            return `bg-${color}-subtle text-${color}-emphasis`;
        },

        /**
         * Route of the Bash terminal for a service.
         * @param {string} service service name
         * @returns {object} router location
         */
        bashLink(service) {
            if (this.endpoint) {
                return {
                    name: "containerTerminalEndpoint",
                    params: {
                        endpoint: this.endpoint,
                        stackName: this.stack.name,
                        serviceName: service,
                        type: "bash",
                    },
                };
            }
            return {
                name: "containerTerminal",
                params: {
                    stackName: this.stack.name,
                    serviceName: service,
                    type: "bash",
                },
            };
        },
    },
};
</script>

<style scoped lang="scss">
/* ---------- containers table ----------
   .state-badge is global (main.scss); .actions-btn lives in ContainerActions. */
.cell-muted {
    color: var(--bs-secondary-color);
}

.cell-sub {
    font-size: 12px;
    color: var(--bs-secondary-color);
}

// The restart policy explains itself in a tooltip
.restart-policy {
    cursor: help;
    text-decoration: underline dotted;
    text-underline-offset: 2px;
}

.c-state .cell-sub {
    margin-top: 0.2rem;
    line-height: 1.2;
}

// A very long service name must not widen the nowrap column past the panel;
// the full name is in the cell tooltip.
.svc-name {
    display: inline-block;
    max-width: 220px;
    overflow: hidden;
    text-overflow: ellipsis;
    vertical-align: bottom;

    @media (max-width: 1400px) {
        max-width: 140px;
    }
}

.ctable {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;

    th {
        text-align: left;
        font-size: 12px;
        font-weight: 500;
        color: var(--bs-secondary-color);
        padding: 0.5rem 0.75rem;
        white-space: nowrap;
    }

    td {
        padding: 0.55rem 0.75rem;
        border-top: 1px solid var(--bs-border-color);
        vertical-align: middle;
    }

    th:first-child,
    td:first-child {
        padding-left: 1rem;
    }

    th:last-child,
    td:last-child {
        padding-right: 1rem;
    }

    tbody tr:hover {
        background-color: var(--bs-tertiary-bg);
    }

    th.c-num,
    td.c-num {
        text-align: right;
    }

    // Cells that must never wrap
    .c-svc,
    .c-state,
    .c-ctl,
    .c-up,
    .c-addr,
    .c-act {
        white-space: nowrap;
    }

    // Stacked cells: two short lines are narrower than one long line
    .c-num div,
    .c-addr div {
        line-height: 1.3;
    }
}

// The logs button and the actions menu on one line
.act-row {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.3rem;
}

// Marks the in line and the out line of a two line I/O cell
.io-k {
    display: inline-block;
    min-width: 1.1em;
    margin-right: 0.15rem;
    color: var(--bs-secondary-color);
    font-size: 0.85em;
}

// A narrow window scrolls the table sideways. To hide the columns instead
// puts them out of reach, because the cards start below 768px only.
.ctable-scroll {
    overflow-x: auto;
}

.port-link {
    color: inherit;
    text-decoration: none;

    &:hover {
        color: var(--bs-link-color);
        text-decoration: underline;
    }
}

/* ---------- mobile cards ---------- */
.mcard {
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--bs-border-color);

    &:last-child {
        border-bottom: 0;
    }
}

.mcard-top {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    min-width: 0;
}

.mcard-img {
    font-size: 12px;
    margin: 0.1rem 0 0.25rem 1.05rem;
}

.mcard-grid {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.1rem 0.7rem;
    font-size: 12px;
    margin-left: 1.05rem;
    overflow-wrap: anywhere;

    .k {
        color: var(--bs-secondary-color);
    }
}
</style>
