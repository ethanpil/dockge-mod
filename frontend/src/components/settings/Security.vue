<template>
    <div>
        <div v-if="settingsLoaded" class="my-3">
            <!-- Change Password -->
            <template v-if="!settings.disableAuth">
                <p>
                    {{ $t("Current User") }}: <strong>{{ $root.username }}</strong>
                    <button v-if="! settings.disableAuth" id="logout-btn" class="btn btn-danger ms-4 me-2 mb-2" @click="$root.logout">{{ $t("Logout") }}</button>
                </p>

                <h5 class="my-3 settings-subheading">{{ $t("Change Password") }}</h5>
                <form class="mb-3" @submit.prevent="savePassword">
                    <div class="mb-3">
                        <label for="current-password" class="form-label">
                            {{ $t("Current Password") }}
                        </label>
                        <input
                            id="current-password"
                            v-model="password.currentPassword"
                            type="password"
                            class="form-control"
                            autocomplete="current-password"
                            required
                        />
                    </div>

                    <div class="mb-3">
                        <label for="new-password" class="form-label">
                            {{ $t("New Password") }}
                        </label>
                        <input
                            id="new-password"
                            v-model="password.newPassword"
                            type="password"
                            class="form-control"
                            autocomplete="new-password"
                            required
                        />
                    </div>

                    <div class="mb-3">
                        <label for="repeat-new-password" class="form-label">
                            {{ $t("Repeat New Password") }}
                        </label>
                        <input
                            id="repeat-new-password"
                            v-model="password.repeatNewPassword"
                            type="password"
                            class="form-control"
                            :class="{ 'is-invalid': invalidPassword }"
                            autocomplete="new-password"
                            required
                        />
                        <div class="invalid-feedback">
                            {{ $t("passwordNotMatchMsg") }}
                        </div>
                    </div>

                    <div>
                        <button class="btn btn-primary" type="submit">
                            {{ $t("Update Password") }}
                        </button>
                    </div>
                </form>
            </template>

            <div class="my-3">
                <!-- Advanced -->
                <h5 class="my-3 settings-subheading">{{ $t("Advanced") }}</h5>

                <div class="mb-3">
                    <button v-if="settings.disableAuth" id="enableAuth-btn" class="btn btn-outline-primary me-2 mb-2" @click="enableAuth">{{ $t("Enable Auth") }}</button>
                    <button v-if="! settings.disableAuth" id="disableAuth-btn" class="btn btn-primary me-2 mb-2" @click="confirmDisableAuth">{{ $t("Disable Auth") }}</button>
                </div>
            </div>

            <!-- Console -->
            <div class="my-3">
                <h5 class="my-3 settings-subheading">{{ $t("console") }}</h5>
                <div class="form-check form-switch mb-2">
                    <input
                        id="enableConsole"
                        class="form-check-input"
                        type="checkbox"
                        :checked="settings.enableConsole || settings.enableConsoleByEnv"
                        :disabled="settings.enableConsoleByEnv || consoleBusy"
                        @click.prevent="toggleConsole"
                    >
                    <label class="form-check-label" for="enableConsole">{{ $t("enableConsole") }}</label>
                </div>
                <div class="form-text">
                    {{ settings.enableConsoleByEnv ? $t("enableConsoleByEnv") : $t("enableConsoleNote") }}
                </div>
            </div>
        </div>

        <Confirm ref="confirmEnableConsole" btn-style="btn-danger" :yes-text="$t('enableConsoleYes')" :no-text="$t('cancel')" @yes="setConsole(true)">
            <p>{{ $t("ConsoleNotEnabledMSG1", { docker: "docker", rm: "rm" }) }}</p>
            <p>{{ $t("ConsoleNotEnabledMSG2", { rmRf: "rm -rf" }) }}</p>
            <div v-if="!settings.disableAuth" class="mb-3">
                <label for="current-password3" class="form-label">
                    {{ $t("Current Password") }}
                </label>
                <input
                    id="current-password3"
                    v-model="consolePassword"
                    type="password"
                    class="form-control"
                    autocomplete="current-password"
                    required
                />
            </div>
        </Confirm>

        <Confirm ref="confirmDisableAuth" btn-style="btn-danger" :yes-text="$t('I understand, please disable')" :no-text="$t('Leave')" @yes="disableAuth">
            <i18n-t keypath="disableauth.message1" tag="p">
                <template #disableAuth>
                    <strong>{{ $t('disableAuth') }}</strong>
                </template>
            </i18n-t>

            <i18n-t keypath="disableauth.message2" tag="p">
                <template #scenarios>
                    <strong>{{ $t('scenarios') }}</strong>
                </template>
            </i18n-t>

            <p>{{ $t("Please use this option carefully!") }}</p>

            <div class="mb-3">
                <label for="current-password2" class="form-label">
                    {{ $t("Current Password") }}
                </label>
                <input
                    id="current-password2"
                    v-model="password.currentPassword"
                    type="password"
                    class="form-control"
                    required
                />
            </div>
        </Confirm>
    </div>
</template>

<script>
import Confirm from "../../components/Confirm.vue";

export default {
    components: {
        Confirm,
    },

    data() {
        return {
            invalidPassword: false,
            consolePassword: "",
            consoleBusy: false,
            password: {
                currentPassword: "",
                newPassword: "",
                repeatNewPassword: "",
            }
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
        }
    },

    watch: {
        "password.repeatNewPassword"() {
            this.invalidPassword = false;
        },
    },

    methods: {
        /** Check new passwords match before saving them */
        savePassword() {
            if (this.password.newPassword !== this.password.repeatNewPassword) {
                this.invalidPassword = true;
            } else {
                this.$root
                    .getSocket()
                    .emit("changePassword", this.password, (res) => {
                        this.$root.toastRes(res);
                        if (res.ok) {
                            this.password.currentPassword = "";
                            this.password.newPassword = "";
                            this.password.repeatNewPassword = "";
                        }
                    });
            }
        },

        /** Disable authentication for web app access */
        disableAuth() {
            this.settings.disableAuth = true;

            // Need current password to disable auth
            // Set it to empty if done
            this.saveSettings(() => {
                this.password.currentPassword = "";
                this.$root.username = null;
                this.$root.socketIO.token = "autoLogin";
            }, this.password.currentPassword);
        },

        /** Enable authentication for web app access */
        enableAuth() {
            this.settings.disableAuth = false;
            this.saveSettings();
            this.$root.storage().removeItem("token");
            location.reload();
        },

        /** Show confirmation dialog for disable auth */
        confirmDisableAuth() {
            this.$refs.confirmDisableAuth.show();
        },

        /**
         * Turning the console on asks first; turning it off does not.
         * @returns {void}
         */
        toggleConsole() {
            if (this.settings.enableConsole) {
                this.setConsole(false);
            } else {
                this.consolePassword = "";
                this.$refs.confirmEnableConsole.show();
            }
        },

        /**
         * Save the console switch, then load the settings again.
         * @param {boolean} enabled the new state
         * @returns {void}
         */
        setConsole(enabled) {
            this.consoleBusy = true;
            this.$root.getSocket().emit("setConsoleEnabled", enabled, this.consolePassword, (res) => {
                this.consoleBusy = false;
                this.consolePassword = "";
                this.$root.toastRes(res);
                this.settingsPage.loadSettings();
            });
        },

    },
};
</script>
