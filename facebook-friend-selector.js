(() => {
    'use strict';

    if (window.__WIN_FB_UNFRIENDER__) {
        alert('Facebook Friend Selector is already running.');
        return;
    }

    window.__WIN_FB_UNFRIENDER__ = true;

    const state = {
        selected: new Map(),
        running: false,
        stopRequested: false
    };

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

    function normalizeProfileUrl(href) {
        try {
            const url = new URL(href, location.href);
            if (!url.hostname.includes('facebook.com')) return null;

            url.search = '';
            url.hash = '';
            url.pathname = url.pathname.replace(/\/+$/, '');
            return `${url.origin}${url.pathname}`;
        } catch {
            return null;
        }
    }

    function isVisible(element) {
        if (!element) return false;
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return (
            rect.width > 0 &&
            rect.height > 0 &&
            style.display !== 'none' &&
            style.visibility !== 'hidden'
        );
    }

    async function waitFor(fn, timeout = 5000, interval = 100) {
        const started = Date.now();
        while (Date.now() - started < timeout) {
            const result = fn();
            if (result) return result;
            await sleep(interval);
        }
        return null;
    }

    function getFriendInfo(menuButton) {
        const ariaLabel = menuButton.getAttribute('aria-label') || '';
        const prefix = 'More options for ';

        if (!ariaLabel.startsWith(prefix)) return null;

        const name = ariaLabel.slice(prefix.length).trim();
        let current = menuButton;

        // Walk upward until the profile link matching the displayed name is found.
        // This avoids relying on Facebook's generated CSS class names.
        for (let depth = 0; depth < 15 && current; depth++, current = current.parentElement) {
            const profileLink = [...current.querySelectorAll('a[href]')].find(link => {
                if (link.textContent.trim() !== name) return false;
                if (!link.href || link.href.includes('/friends_mutual')) return false;
                return link.href.includes('facebook.com');
            });

            if (profileLink) {
                return {
                    name,
                    profileUrl: normalizeProfileUrl(profileLink.href),
                    menuButton
                };
            }
        }

        return {
            name,
            profileUrl: `name://${name}`,
            menuButton
        };
    }

    const style = document.createElement('style');
    style.textContent = `
        .win-friend-checkbox-container {
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            margin-right: 12px !important;
            flex-shrink: 0 !important;
        }

        .win-friend-checkbox {
            width: 23px !important;
            height: 23px !important;
            cursor: pointer !important;
            accent-color: #0866ff !important;
        }

        #win-friend-panel {
            position: fixed;
            right: 24px;
            bottom: 24px;
            width: 300px;
            z-index: 2147483647;
            background: #242526;
            color: #fff;
            border: 1px solid #3e4042;
            border-radius: 14px;
            padding: 16px;
            font-family: Arial, Helvetica, sans-serif;
            box-shadow: 0 10px 35px rgba(0, 0, 0, .55);
        }

        #win-friend-panel * { box-sizing: border-box; }

        #win-friend-panel .win-title {
            font-size: 13px;
            font-weight: 700;
            opacity: .65;
            margin-bottom: 4px;
        }

        #win-selected-count {
            font-size: 25px;
            font-weight: 700;
            margin-bottom: 12px;
        }

        #win-friend-panel button {
            border: 0;
            cursor: pointer;
            border-radius: 8px;
            padding: 9px 11px;
            font-weight: 600;
        }

        .win-normal-button {
            background: #3a3b3c;
            color: #fff;
        }

        #win-start-button {
            display: block;
            width: 100%;
            margin-top: 10px;
            background: #e41e3f;
            color: #fff;
            font-size: 14px;
        }

        #win-stop-button {
            display: none;
            width: 100%;
            margin-top: 8px;
            background: #f0f2f5;
            color: #111;
        }

        #win-status {
            font-size: 12px;
            line-height: 1.45;
            margin-top: 12px;
            padding-top: 10px;
            border-top: 1px solid #3e4042;
            opacity: .8;
        }

        #win-progress {
            height: 6px;
            background: #3a3b3c;
            border-radius: 20px;
            overflow: hidden;
            margin-top: 10px;
        }

        #win-progress-bar {
            width: 0%;
            height: 100%;
            background: #2374e1;
            transition: width .25s ease;
        }

        .win-checkbox-row {
            margin-top: 10px;
            display: flex;
            align-items: center;
            gap: 7px;
            font-size: 13px;
        }

        .win-checkbox-row input {
            width: 17px;
            height: 17px;
        }
    `;
    document.head.appendChild(style);

    const panel = document.createElement('div');
    panel.id = 'win-friend-panel';
    panel.innerHTML = `
        <div class="win-title">FACEBOOK FRIEND SELECTOR</div>
        <div id="win-selected-count">0 selected</div>

        <div>
            <button id="win-select-loaded" class="win-normal-button">Select Loaded</button>
            <button id="win-clear-selection" class="win-normal-button">Clear</button>
        </div>

        <label class="win-checkbox-row">
            <input type="checkbox" id="win-dry-run" checked>
            Dry run
        </label>

        <button id="win-start-button">Unfriend Selected</button>
        <button id="win-stop-button">STOP</button>

        <div id="win-progress"><div id="win-progress-bar"></div></div>
        <div id="win-status">Ready. Scroll through your friends list and select people.</div>
    `;
    document.body.appendChild(panel);

    const countEl = panel.querySelector('#win-selected-count');
    const statusEl = panel.querySelector('#win-status');
    const progressBar = panel.querySelector('#win-progress-bar');
    const dryRunEl = panel.querySelector('#win-dry-run');
    const startButton = panel.querySelector('#win-start-button');
    const stopButton = panel.querySelector('#win-stop-button');

    function updateCount() {
        countEl.textContent = `${state.selected.size} selected`;
    }

    function setStatus(message) {
        statusEl.textContent = message;
        console.log('[Facebook Friend Selector]', message);
    }

    function setProgress(current, total) {
        const percent = total ? Math.round((current / total) * 100) : 0;
        progressBar.style.width = `${percent}%`;
    }

    function injectCheckboxes() {
        const buttons = document.querySelectorAll(
            'div[role="button"][aria-label^="More options for "]'
        );

        buttons.forEach(menuButton => {
            if (menuButton.dataset.winProcessed === '1') return;

            const info = getFriendInfo(menuButton);
            if (!info || !info.profileUrl) return;

            menuButton.dataset.winProcessed = '1';

            const wrapper = document.createElement('div');
            wrapper.className = 'win-friend-checkbox-container';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'win-friend-checkbox';
            checkbox.dataset.profileUrl = info.profileUrl;
            checkbox.dataset.friendName = info.name;
            checkbox.checked = state.selected.has(info.profileUrl);

            checkbox.addEventListener('click', event => event.stopPropagation());
            checkbox.addEventListener('change', () => {
                if (checkbox.checked) {
                    state.selected.set(info.profileUrl, {
                        name: info.name,
                        profileUrl: info.profileUrl,
                        menuButton
                    });
                } else {
                    state.selected.delete(info.profileUrl);
                }
                updateCount();
            });

            wrapper.appendChild(checkbox);
            menuButton.parentElement?.insertBefore(wrapper, menuButton);
        });

        if (!state.running) {
            const detected = document.querySelectorAll('.win-friend-checkbox').length;
            setStatus(`${detected} loaded friend entries detected.`);
        }
    }

    function locateFriend(entry) {
        if (entry.menuButton?.isConnected) return entry.menuButton;

        const menuButtons = [
            ...document.querySelectorAll(
                'div[role="button"][aria-label^="More options for "]'
            )
        ];

        for (const button of menuButtons) {
            const info = getFriendInfo(button);
            if (info?.profileUrl === entry.profileUrl) {
                entry.menuButton = button;
                return button;
            }
        }

        return null;
    }

    function findVisibleUnfriendMenuItem() {
        return [...document.querySelectorAll('[role="menuitem"]')].find(item =>
            isVisible(item) && item.textContent.trim() === 'Unfriend'
        );
    }

    function findUnfriendDialog(name) {
        return [
            ...document.querySelectorAll('div[role="dialog"][aria-label^="Unfriend "]')
        ].find(dialog => {
            if (!isVisible(dialog)) return false;
            const label = dialog.getAttribute('aria-label');
            return label === `Unfriend ${name}` || label?.startsWith('Unfriend ');
        });
    }

    async function unfriendOne(entry, dryRun) {
        if (state.stopRequested) return { success: false, stopped: true };

        const menuButton = locateFriend(entry);
        if (!menuButton) {
            return { success: false, error: 'Friend card is no longer loaded' };
        }

        menuButton.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await sleep(600);

        if (dryRun) {
            console.log('[DRY RUN]', entry.name, entry.profileUrl);
            return { success: true, dryRun: true };
        }

        menuButton.click();

        const unfriendMenuItem = await waitFor(findVisibleUnfriendMenuItem, 4000);
        if (!unfriendMenuItem) {
            return { success: false, error: 'Could not find Unfriend menu item' };
        }

        if (state.stopRequested) return { success: false, stopped: true };

        unfriendMenuItem.click();

        const dialog = await waitFor(() => findUnfriendDialog(entry.name), 5000);
        if (!dialog) {
            return { success: false, error: 'Confirmation dialog did not appear' };
        }

        const confirmButton = dialog.querySelector(
            'div[role="button"][aria-label="Confirm"]'
        );

        if (!confirmButton) {
            return { success: false, error: 'Confirm button not found' };
        }

        if (state.stopRequested) return { success: false, stopped: true };

        confirmButton.click();

        await waitFor(() => !document.body.contains(dialog), 5000);
        await sleep(1200);

        return { success: true };
    }

    async function startProcessing() {
        if (state.running) return;

        const entries = [...state.selected.values()];
        if (!entries.length) {
            alert('Select at least one friend first.');
            return;
        }

        const dryRun = dryRunEl.checked;
        const message = dryRun
            ? `Dry run ${entries.length} selected friend(s)?\n\nNobody will be unfriended.`
            : `UNFRIEND ${entries.length} selected friend(s)?\n\nThis will actually remove them from your Facebook friends list.`;

        if (!confirm(message)) return;

        state.running = true;
        state.stopRequested = false;
        startButton.disabled = true;
        stopButton.style.display = 'block';
        dryRunEl.disabled = true;

        let completed = 0;
        let successful = 0;
        let failed = 0;
        const total = entries.length;

        setProgress(0, total);

        for (let i = 0; i < entries.length; i++) {
            if (state.stopRequested) break;

            const entry = entries[i];
            setStatus(`${dryRun ? 'Checking' : 'Unfriending'} ${i + 1}/${total}: ${entry.name}`);

            try {
                const result = await unfriendOne(entry, dryRun);

                if (result.stopped) break;

                if (result.success) {
                    successful++;
                    if (!dryRun) state.selected.delete(entry.profileUrl);
                } else {
                    failed++;
                    console.warn('Failed:', entry.name, result.error);
                }
            } catch (error) {
                failed++;
                console.error('Error processing:', entry.name, error);
            }

            completed++;
            setProgress(completed, total);
            updateCount();

            if (!dryRun) await sleep(1200);
        }

        state.running = false;
        startButton.disabled = false;
        stopButton.style.display = 'none';
        dryRunEl.disabled = false;

        if (state.stopRequested) {
            setStatus(`Stopped. ${successful} completed, ${failed} failed/skipped.`);
        } else if (dryRun) {
            setStatus(
                `Dry run complete. ${successful}/${total} friends located successfully. ` +
                `${failed} could not be located.`
            );
        } else {
            setStatus(`Finished. ${successful} unfriended. ${failed} failed/skipped.`);
        }
    }

    panel.querySelector('#win-select-loaded').addEventListener('click', () => {
        document.querySelectorAll('.win-friend-checkbox').forEach(checkbox => {
            if (checkbox.checked) return;
            checkbox.checked = true;
            checkbox.dispatchEvent(new Event('change'));
        });
    });

    panel.querySelector('#win-clear-selection').addEventListener('click', () => {
        if (state.running) return;

        state.selected.clear();
        document.querySelectorAll('.win-friend-checkbox').forEach(checkbox => {
            checkbox.checked = false;
        });
        updateCount();
    });

    startButton.addEventListener('click', startProcessing);

    stopButton.addEventListener('click', () => {
        state.stopRequested = true;
        setStatus('Stop requested. Finishing the current action...');
    });

    let observerTimer = null;
    const observer = new MutationObserver(() => {
        clearTimeout(observerTimer);
        observerTimer = setTimeout(injectCheckboxes, 200);
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    injectCheckboxes();

    window.WinFacebookFriendSelector = {
        state,
        stop() {
            state.stopRequested = true;
        },
        selected() {
            return [...state.selected.values()].map(entry => ({
                name: entry.name,
                profileUrl: entry.profileUrl
            }));
        }
    };

    console.log('✅ Facebook Friend Selector loaded.');
    console.log('View selected entries with WinFacebookFriendSelector.selected()');
})();
