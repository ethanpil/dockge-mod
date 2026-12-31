<template>
    <div class="shadow-box">
        <div v-pre ref="terminal" class="main-terminal"></div>

        <!-- Right click menu. Ctrl+C and Ctrl+V go to the shell, so the
             terminal needs another way to reach the clipboard. -->
        <div v-if="menuOpen" ref="menu" class="term-menu" :style="{ top: menuY + 'px', left: menuX + 'px' }">
            <button type="button" class="term-menu-item" :disabled="!menuSelection" @click="menuCopy">
                <font-awesome-icon icon="copy" fixed-width class="me-2" />{{ $t("copy") }}
            </button>
            <button v-if="canInput" type="button" class="term-menu-item" @click="menuPaste">
                <font-awesome-icon icon="paste" fixed-width class="me-2" />{{ $t("paste") }}
            </button>
            <button type="button" class="term-menu-item" @click="menuSelectAll">
                <font-awesome-icon icon="check-double" fixed-width class="me-2" />{{ $t("selectAll") }}
            </button>
            <hr class="term-menu-line">
            <button type="button" class="term-menu-item" @click="menuSave">
                <font-awesome-icon icon="file-arrow-down" fixed-width class="me-2" />{{ $t("saveOutput") }}
            </button>
            <button type="button" class="term-menu-item" @click="menuClear">
                <font-awesome-icon icon="eraser" fixed-width class="me-2" />{{ $t("clearTerminal") }}
            </button>
        </div>
    </div>
</template>

<script>
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { TERMINAL_COLS, TERMINAL_ROWS } from "../../../common/util-common";

// The marks around a bracketed paste
const PASTE_START = "\u001B[200~";
const PASTE_END = "\u001B[201~";

const FONT_SIZE = 14;

export default {
    /**
     * @type {Terminal}
     */
    terminal: null,
    components: {

    },
    props: {
        name: {
            type: String,
            required: true,
        },

        endpoint: {
            type: String,
            required: true,
        },

        // Require if mode is interactive
        stackName: {
            type: String,
            default: "",
        },

        // Require if mode is interactive
        serviceName: {
            type: String,
            default: "",
        },

        // Require if mode is interactive
        shell: {
            type: String,
            default: "bash",
        },

        rows: {
            type: Number,
            default: TERMINAL_ROWS,
        },

        cols: {
            type: Number,
            default: TERMINAL_COLS,
        },

        // Mode
        // displayOnly: Only display terminal output
        // mainTerminal: The console of the server. Free input and output
        // interactive: The shell of a container. Free input and output
        mode: {
            type: String,
            default: "displayOnly",
        }
    },
    emits: [ "has-data" ],
    data() {
        return {
            first: true,
            lastSentRows: null,
            lastSentCols: null,
            menuOpen: false,
            menuX: 0,
            menuY: 0,
            // Text that was selected when the menu opened. The menu takes the
            // focus, and the terminal drops its selection when that happens.
            menuSelection: "",
        };
    },
    computed: {
        /** The link status of the agent of this terminal */
        agentStatus() {
            return this.$root.agentStatusList[this.endpoint];
        },

        /** True for the modes that send what the user types to a shell */
        canInput() {
            return this.mode === "mainTerminal" || this.mode === "interactive";
        },
    },
    watch: {
        // Report the size again when the name arrives after the mount
        name() {
            this.resendSize();
        },
        /**
         * A login after a reconnect gives a new socket. The server removed
         * the old socket from the terminal, thus this one must join again.
         * @returns {void}
         */
        "$root.socketIO.loginCount"() {
            this.scheduleRejoin();
        },

        /**
         * The link between this server and an agent came back. The agent
         * dropped this client from its terminals, and closes a shell that
         * has no client after 10 seconds, so join again.
         * @param {string} status the new status of the agent
         * @param {string} old the status before
         * @returns {void}
         */
        agentStatus(status, old) {
            if (this.endpoint && status === "online" && old && old !== "online") {
                this.scheduleRejoin();
            }
        },
    },
    created() {

    },
    mounted() {
        let cursorBlink = true;

        if (this.mode === "displayOnly") {
            cursorBlink = false;
        }

        this.terminal = new Terminal({
            fontSize: FONT_SIZE,
            fontFamily: "monospace",
            cursorBlink,
            cols: this.cols,
            rows: this.rows,
        });

        if (this.canInput) {
            this.sendKeysToShell();
        }

        // Bind to a div
        this.terminal.open(this.$refs.terminal);
        this.terminal.focus();

        // Add right-click context menu handler for paste
        this.$refs.terminal.addEventListener("contextmenu", this.handleContextMenu);

        // Ctrl+V reaches the hidden textarea of xterm as a paste event. The
        // component reads keys with onKey, which a paste does not raise.
        // Capture: xterm stops the event before it bubbles up to this box.
        this.$refs.terminal.addEventListener("paste", this.handleNativePaste, true);

        // Add selection handler for copy to clipboard
        this.terminal.onSelectionChange(() => {
            this.handleSelection();
        });

        // Notify parent component when data is received
        this.terminal.onCursorMove(() => {
            console.debug("onData triggered");
            if (this.first) {
                this.$emit("has-data");
                this.first = false;
            }
        });

        this.joinServerTerminal();

        // Fit the terminal width to the div container size after terminal is created.
        this.updateTerminalSize();

        this.useWebFont();
    },

    unmounted() {
        this.gone = true;
        clearTimeout(this.rejoinTimer);
        this.boxObserver?.disconnect();
        this.$root.unbindTerminal(this.name);
        this.terminal.dispose();
        this.$refs.terminal?.removeEventListener("contextmenu", this.handleContextMenu);
        this.$refs.terminal?.removeEventListener("paste", this.handleNativePaste, true);
        this.closeMenu();
    },

    methods: {
        /**
         * Change to the web font when it is loaded. xterm keeps the width of
         * each character that it measures. If it measures before the font
         * arrives, it mixes the widths of two fonts, and columns do not line
         * up. A new font family makes it measure again.
         * @returns {Promise<void>}
         */
        async useWebFont() {
            try {
                await document.fonts.load(`${FONT_SIZE}px 'JetBrains Mono'`);
            } catch (error) {
                console.error("Failed to load the terminal font:", error);
                return;
            }
            if (this.gone) {
                return;
            }
            this.terminal.options.fontFamily = "'JetBrains Mono', monospace";
            this.updateTerminalSize();
        },

        /**
         * Bind the output, and make or join the terminal on the server.
         * @returns {void}
         */
        joinServerTerminal() {
            this.bind();

            if (this.mode === "mainTerminal") {
                this.$root.emitAgent(this.endpoint, "mainTerminal", this.name, (res) => {
                    if (!res.ok) {
                        this.$root.toastRes(res);
                    }
                });
            } else if (this.mode === "interactive") {
                console.debug("Create Interactive terminal:", this.name);
                this.$root.emitAgent(this.endpoint, "interactiveTerminal", this.stackName, this.serviceName, this.shell, (res) => {
                    if (!res.ok) {
                        this.$root.toastRes(res);
                    }
                });
            }
        },

        bind(endpoint, name) {
            // Workaround: normally this.name should be set, but it is not sometimes, so we use the parameter, but eventually this.name and name must be the same name
            if (name) {
                this.$root.unbindTerminal(name);
                this.$root.bindTerminal(endpoint, name, this.terminal);
                console.debug("Terminal bound via parameter: " + name);
            } else if (this.name) {
                this.$root.unbindTerminal(this.name);
                this.$root.bindTerminal(this.endpoint, this.name, this.terminal);
                console.debug("Terminal bound: " + this.name);
            } else {
                console.debug("Terminal name not set");
            }
        },

        /**
         * Send each key to the shell. The shell does the line editing, the
         * history, and the completion.
         * @returns {void}
         */
        sendKeysToShell() {
            this.terminal.onKey(e => {
                // Handle Ctrl+V for paste
                if (e.key === "\u0016" || (e.domEvent?.ctrlKey && e.key.toLowerCase() === "v")) {
                    this.handlePaste();
                    return;
                }

                this.$root.emitAgent(this.endpoint, "terminalInput", this.name, e.key, (res) => {
                    if (!res.ok) {
                        this.$root.toastRes(res);
                    }
                });
            });
        },

        /**
         * Update the terminal size to fit the container size.
         *
         * The first call makes the fit addon and starts to watch the box.
         */
        updateTerminalSize() {
            if (!Object.hasOwn(this, "terminalFitAddOn")) {
                this.terminalFitAddOn = new FitAddon();
                this.terminal.loadAddon(this.terminalFitAddOn);

                // Watch the box, not the window. The box also changes width
                // when the user drags the panel divider, hides a panel, or
                // shows a panel that was hidden. None of those change the
                // window, so a window event misses them and the text then
                // goes past the edge of the box.
                this.boxObserver = new ResizeObserver(() => this.updateTerminalSize());
                this.boxObserver.observe(this.$refs.terminal);
            }

            // A panel that is collapsed or hidden has no size. To fit to it
            // gives almost no rows and columns, and the server uses the
            // smallest size of all clients, so it would make the shared pty
            // too small for everybody.
            const box = this.$refs.terminal;
            if (!box || !box.clientWidth || !box.clientHeight) {
                return;
            }

            this.terminalFitAddOn.fit();

            // Push the fitted size to the backend. Without this the pty keeps the
            // hardcoded default width until the user happens to resize the window,
            // which makes output wrap mid-word on any wider viewport.
            this.emitResize();
        },
        /**
         * Join the server terminal again after a reconnect. A reconnect of
         * this client also reconnects its agents, so both watchers fire;
         * one rejoin must run, or the buffer is written two times.
         * @returns {void}
         */
        scheduleRejoin() {
            clearTimeout(this.rejoinTimer);
            this.rejoinTimer = setTimeout(() => {
                // The join writes the full buffer of the server again. An
                // empty terminal then shows the text one time only.
                this.terminal.reset();
                this.joinServerTerminal();
                // The server dropped the size of the old socket
                this.resendSize();
            }, 300);
        },

        /**
         * Send the size even when it did not change, for a new socket or a
         * new terminal name that has no size on the server.
         * @returns {void}
         */
        resendSize() {
            this.lastSentRows = null;
            this.lastSentCols = null;
            this.emitResize();
        },

        /**
         * Report the fitted size, skipping the send when it has not changed —
         * a window resize event fires on every mounted terminal, including
         * ones whose box did not move.
         */
        emitResize() {
            // The parent can set the name after this component mounts, which
            // bind() also works around. A size for an empty name goes to a
            // terminal that does not exist, and it must not stop the correct
            // message that the name watcher sends later.
            if (!this.name) {
                return;
            }

            const rows = this.terminal.rows;
            const cols = this.terminal.cols;
            if (rows === this.lastSentRows && cols === this.lastSentCols) {
                return;
            }
            this.lastSentRows = rows;
            this.lastSentCols = cols;
            this.$root.emitAgent(this.endpoint, "terminalResize", this.name, rows, cols);
        },

        /**
         * Read the clipboard and send what it holds.
         *
         * Only a page on https or on localhost has navigator.clipboard. On
         * any other page the browser gives the clipboard to a paste event
         * only, so tell the user to use the keyboard.
         * @returns {Promise<void>}
         */
        async handlePaste() {
            if (!navigator.clipboard?.readText) {
                this.$root.toastError(this.$t("pasteNeedsKeyboard"));
                return;
            }

            try {
                const text = await navigator.clipboard.readText();
                if (text) {
                    this.pasteText(text);
                }
            } catch (error) {
                console.error("Failed to read from clipboard:", error);
                this.$root.toastError(this.$t("pasteNeedsKeyboard"));
            }
        },

        /**
         * Send pasted text to the shell. A shell that asked for bracketed
         * paste gets the marks, so it holds the lines until the user presses
         * Enter. Without the marks, each line runs at once.
         * @param {string} text the text to paste
         * @returns {void}
         */
        pasteText(text) {
            let input = text;
            if (this.terminal.modes.bracketedPasteMode) {
                // An end mark in the text would end the paste too early
                input = PASTE_START + text.replaceAll(PASTE_END, "") + PASTE_END;
            }

            this.$root.emitAgent(this.endpoint, "terminalInput", this.name, input, (res) => {
                if (!res.ok) {
                    this.$root.toastRes(res);
                }
            });
        },

        /**
         * Open the right click menu at the pointer.
         * @param {MouseEvent} event the contextmenu event
         * @returns {void}
         */
        handleContextMenu(event) {
            event.preventDefault();

            // Read the selection now. The menu button takes the focus, and
            // the terminal clears its selection when it loses the focus.
            this.menuSelection = this.terminal.getSelection() ?? "";
            this.menuX = event.clientX;
            this.menuY = event.clientY;
            this.menuOpen = true;

            document.addEventListener("mousedown", this.closeMenu);
            document.addEventListener("keydown", this.onMenuKeydown);
            window.addEventListener("resize", this.closeMenu);
            window.addEventListener("scroll", this.closeMenu, true);
        },

        /**
         * Close the right click menu.
         * @param {Event} [e] the event that closes the menu
         * @returns {void}
         */
        closeMenu(e) {
            // A press on the menu must reach the button. mousedown comes
            // before click, and the button is gone if the menu closes first.
            if (e?.type === "mousedown" && this.$refs.menu?.contains(e.target)) {
                return;
            }

            if (!this.menuOpen) {
                return;
            }
            this.menuOpen = false;
            document.removeEventListener("mousedown", this.closeMenu);
            document.removeEventListener("keydown", this.onMenuKeydown);
            window.removeEventListener("resize", this.closeMenu);
            window.removeEventListener("scroll", this.closeMenu, true);
        },

        /**
         * Close the menu with Escape.
         * @param {KeyboardEvent} e the keydown event
         * @returns {void}
         */
        onMenuKeydown(e) {
            if (e.key === "Escape") {
                this.closeMenu();
            }
        },

        /**
         * Copy the selected text from the menu.
         * @returns {void}
         */
        menuCopy() {
            const text = this.menuSelection;
            this.closeMenu();
            if (text) {
                this.copyToClipboard(text);
            }
        },

        /**
         * Paste from the menu.
         * @returns {Promise<void>}
         */
        async menuPaste() {
            this.closeMenu();
            await this.handlePaste();
        },

        /**
         * Select everything in the buffer. The selection handler then copies
         * it, which is the quick way to take a full log.
         * @returns {void}
         */
        menuSelectAll() {
            this.closeMenu();
            this.terminal.selectAll();
        },

        /**
         * Save what the terminal holds to a text file.
         *
         * xterm has no method for the full text, but its buffer gives each
         * line. A line that the terminal wrapped continues the line above
         * it, so it must not start a new line in the file, and the line
         * above it must keep the spaces at its end.
         * @returns {void}
         */
        menuSave() {
            this.closeMenu();

            const buffer = this.terminal.buffer.active;
            const lines = [];

            for (let i = 0; i < buffer.length; i++) {
                const line = buffer.getLine(i);
                if (!line) {
                    continue;
                }

                const next = buffer.getLine(i + 1);
                const text = line.translateToString(!next?.isWrapped);

                if (line.isWrapped && lines.length > 0) {
                    lines[lines.length - 1] += text;
                } else {
                    lines.push(text);
                }
            }

            // The buffer keeps the empty rows below the last output
            while (lines.length > 0 && lines[lines.length - 1] === "") {
                lines.pop();
            }

            const url = URL.createObjectURL(new Blob([ lines.join("\n") + "\n" ], { type: "text/plain" }));
            const link = document.createElement("a");
            link.href = url;
            link.download = `${this.name || "terminal"}.log`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        },

        /**
         * Empty the terminal on this client. The shell does not see this,
         * and the text that other clients hold stays as it is.
         * @returns {void}
         */
        menuClear() {
            this.closeMenu();
            this.terminal.clear();
        },

        /**
         * Send text that the browser pasted. A page that is not on https has
         * no clipboard object, so this event is the only way to paste there.
         * @param {ClipboardEvent} e the paste event
         * @returns {void}
         */
        handleNativePaste(e) {
            if (!this.canInput) {
                return;
            }
            const text = e.clipboardData?.getData("text");
            if (text) {
                e.preventDefault();
                this.pasteText(text);
            }
        },

        /**
         * Handle text selection in terminal - copy to clipboard
         */
        handleSelection() {
            const selectedText = this.terminal.getSelection();
            if (selectedText && selectedText.length > 0) {
                this.copyToClipboard(selectedText);
            }
        },

        /**
         * Copy text to the clipboard.
         *
         * A page that is not on https has no navigator.clipboard. The old
         * execCommand still works there, so use it as a second choice.
         * @param {string} text the text to copy
         * @returns {Promise<void>}
         */
        async copyToClipboard(text) {
            if (navigator.clipboard?.writeText) {
                try {
                    await navigator.clipboard.writeText(text);
                    return;
                } catch (error) {
                    console.error("Failed to copy to clipboard:", error);
                }
            }

            const box = document.createElement("textarea");
            box.value = text;
            box.setAttribute("readonly", "");
            box.style.position = "fixed";
            box.style.opacity = "0";
            document.body.appendChild(box);
            box.select();
            try {
                document.execCommand("copy");
            } catch (error) {
                console.error("Failed to copy to clipboard:", error);
            }
            document.body.removeChild(box);
        },
    }
};
</script>

<style scoped lang="scss">
.shadow-box {
    padding: 0.5rem;
}

.main-terminal {
    height: 100%;
}

// Fixed, so a terminal inside a box that scrolls cannot cut the menu off
.term-menu {
    position: fixed;
    z-index: 1080;
    min-width: 140px;
    padding: 0.25rem 0;
    background-color: var(--bs-body-bg);
    border: 1px solid var(--bs-border-color);
    border-radius: var(--bs-border-radius);
    box-shadow: 0 0.5rem 1rem rgb(0 0 0 / 18%);
}

.term-menu-item {
    display: block;
    width: 100%;
    padding: 0.3rem 0.9rem;
    border: 0;
    background: transparent;
    text-align: left;
    font-size: 13px;
    color: var(--bs-body-color);

    &:hover:not(:disabled) {
        background-color: var(--bs-tertiary-bg);
    }

    &:disabled {
        color: var(--bs-secondary-color);
    }
}

.term-menu-line {
    margin: 0.25rem 0;
    border-top: 1px solid var(--bs-border-color);
    opacity: 1;
}
</style>

<style lang="scss">
.terminal {
    background-color: black !important;
    height: 100%;
}
</style>
