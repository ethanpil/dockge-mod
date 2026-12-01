<template>
    <div>
        <form class="my-3" autocomplete="off" @submit.prevent="saveGeneral">
            <!-- Client side Timezone -->
            <div v-if="false" class="mb-3">
                <label for="timezone" class="form-label">
                    {{ $t("Display Timezone") }}
                </label>
                <select id="timezone" v-model="$root.userTimezone" class="form-select">
                    <option value="auto">
                        {{ $t("Auto") }}: {{ guessTimezone }}
                    </option>
                    <option
                        v-for="(timezone, index) in timezoneList"
                        :key="index"
                        :value="timezone.value"
                    >
                        {{ timezone.name }}
                    </option>
                </select>
            </div>

            <!-- Server Timezone -->
            <div v-if="false" class="mb-3">
                <label for="timezone" class="form-label">
                    {{ $t("Server Timezone") }}
                </label>
                <select id="timezone" v-model="settings.serverTimezone" class="form-select">
                    <option value="UTC">UTC</option>
                    <option
                        v-for="(timezone, index) in timezoneList"
                        :key="index"
                        :value="timezone.value"
                    >
                        {{ timezone.name }}
                    </option>
                </select>
            </div>

            <!-- Primary Hostname -->
            <div class="mb-3">
                <label class="form-label" for="primaryBaseURL">
                    {{ $t("primaryHostname") }}
                </label>

                <div class="input-group mb-1">
                    <input
                        v-model="settings.primaryHostname"
                        class="form-control"
                        :placeholder="$t(`CurrentHostname`)"
                    />
                    <button class="btn btn-outline-primary" type="button" @click="autoGetPrimaryHostname">
                        {{ $t("autoGet") }}
                    </button>
                </div>

                <div class="form-text">{{ $t("primaryHostnameNote") }}</div>
            </div>

            <!-- Shared proxy network -->
            <div class="mb-3">
                <label class="form-label" for="proxyNetwork">
                    {{ $t("proxyNetwork") }}
                </label>
                <input
                    id="proxyNetwork"
                    v-model="settings.proxyNetwork"
                    class="form-control mono"
                    list="proxyNetworkList"
                    :placeholder="$t('proxyNetworkPlaceholder')"
                    autocomplete="off"
                />
                <datalist id="proxyNetworkList">
                    <option v-for="name in networkList" :key="name" :value="name" />
                </datalist>
                <div class="form-text">{{ $t("proxyNetworkNote") }}</div>
            </div>

            <!-- Save Button -->
            <div>
                <button class="btn btn-primary" type="submit">
                    {{ $t("Save") }}
                </button>
            </div>
        </form>
    </div>
</template>

<script>

import dayjs from "dayjs";
import { timezoneList } from "../../util-frontend";

export default {
    components: {

    },

    data() {
        return {
            timezoneList: timezoneList(),
            // Networks of this server, as suggestions for the proxy network
            networkList: [],
        };
    },

    inject: [ "settingsPage" ],

    computed: {
        settings() {
            return this.settingsPage.settings;
        },
        saveSettings() {
            return this.settingsPage.saveSettings;
        },
        settingsLoaded() {
            return this.settingsPage.settingsLoaded;
        },
        guessTimezone() {
            return dayjs.tz.guess();
        }
    },

    mounted() {
        this.$root.emitAgent("", "getDockerNetworkList", (res) => {
            if (res?.ok && Array.isArray(res.dockerNetworkList)) {
                this.networkList = res.dockerNetworkList.filter((name) => ![ "bridge", "host", "none" ].includes(name));
            }
        });
    },

    methods: {
        /** Save the settings */
        saveGeneral() {
            localStorage.timezone = this.$root.userTimezone;
            this.saveSettings();
        },
        /** Get the base URL of the application */
        autoGetPrimaryHostname() {
            this.settings.primaryHostname = location.hostname;
        },
    },
};
</script>

