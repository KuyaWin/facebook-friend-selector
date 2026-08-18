# Facebook Friend Selector

A lightweight browser script that adds checkbox selection to Facebook's Friends page and lets you review and sequentially unfriend selected friends through Facebook's existing UI.

> **Repository description:** Checkbox-based Facebook friend selector with dry-run and sequential bulk-unfriend controls, available as a DevTools script and Tampermonkey userscript.

## Features

- Adds a checkbox beside detected friend entries
- Keeps track of selected friends while you scroll
- Supports Facebook's lazy-loaded friend list using `MutationObserver`
- Select all currently loaded entries or clear the selection
- Dry-run mode to verify selections without unfriending anyone
- Sequential unfriend flow using Facebook's visible UI
- Confirmation before destructive actions
- Progress indicator and Stop button
- Avoids relying on Facebook's generated CSS class names where practical
- Includes both a DevTools Console script and a Tampermonkey userscript

## Files

- `facebook-friend-selector.js` - paste-and-run version for the browser DevTools Console
- `facebook-friend-selector.user.js` - Tampermonkey userscript version
- `LICENSE` - MIT License

## Important warning

This project automates actions in Facebook's web interface. Facebook can change its HTML, accessibility labels, dialogs, or behavior at any time, which may break the script.

Bulk or automated account actions may also be limited or restricted by Meta/Facebook. Use this project only on your own account, review your selections carefully, start with dry-run mode, and proceed at your own risk. This project is not affiliated with, endorsed by, or supported by Meta or Facebook.

## Option 1: Use with Tampermonkey

### 1. Install Tampermonkey

Install the Tampermonkey browser extension for your browser.

### 2. Create a new userscript

Open Tampermonkey, choose **Create a new script**, then replace the default contents with the contents of:

`facebook-friend-selector.user.js`

Save the userscript.

### 3. Open your Facebook Friends page

Open your own Facebook profile, then go to **Friends**.

Typical URLs look like:

```text
https://www.facebook.com/YOUR_USERNAME/friends
```

Refresh the Friends page after enabling the userscript.

### 4. Select friends

A checkbox should appear beside friend entries that expose Facebook's **More options for ...** control.

Use the floating panel to select individual friends, select all currently loaded entries, clear your selection, and see the selected count.

### 5. Test with Dry run first

**Dry run is enabled by default.**

Select a few friends, keep **Dry run** checked, then click **Unfriend Selected**.

Dry run verifies that the script can still locate the selected friend cards without clicking Facebook's Unfriend or Confirm actions.

### 6. Run the real action

After a successful dry run:

1. Select the friends you want to remove.
2. Uncheck **Dry run**.
3. Click **Unfriend Selected**.
4. Read the confirmation prompt carefully.
5. Confirm only if the selected count is correct.

The script processes friends sequentially rather than firing all actions at once.

## Option 2: Use from DevTools Console

1. Open your Facebook Friends page.
2. Open browser DevTools.
3. Open the **Console** tab.
4. Copy the contents of `facebook-friend-selector.js`.
5. Paste the script into the Console and run it.
6. Keep **Dry run** enabled for your first test.

Some browsers display a warning before allowing code to be pasted into DevTools. Read the browser's warning and only continue if you understand that pasted scripts execute with access to the currently open page.

## How it works

The script intentionally prefers semantic/accessibility attributes over Facebook's frequently changing generated class names.

At the time this version was built, the important UI anchors included:

```js
// Friend's More Options button
div[role="button"][aria-label^="More options for "]

// Unfriend menu action
[role="menuitem"] // with textContent === "Unfriend"

// Unfriend confirmation dialog
div[role="dialog"][aria-label^="Unfriend "]

// Final confirmation button
div[role="button"][aria-label="Confirm"]
```

Facebook may change any of these without notice.

## Safety behavior

The script includes several safeguards:

- Dry-run mode is on by default.
- The real run requires an additional confirmation prompt.
- Friends are processed one at a time.
- If a selected friend can no longer be found in the loaded DOM, the script skips that entry instead of guessing.
- The Stop button requests that processing stop before the next action.
- Selected entries are keyed by profile URL when available rather than relying only on list position.

Even with these safeguards, verify every selection yourself before running destructive actions.

## Troubleshooting

### No checkboxes appear

Facebook may have changed its markup, or the page may not have finished loading. Try refreshing the Friends page, scrolling until several friend cards are visible, then re-running the Console version or refreshing with Tampermonkey enabled.

You can also inspect a friend card and check whether the More Options button still has an `aria-label` beginning with `More options for `.

### Some selected friends are skipped

Facebook can re-render or unload older cards while you scroll. The script intentionally skips an entry if it cannot confidently locate the correct friend again.

### The Unfriend menu or Confirm dialog is not detected

Facebook likely changed the visible text, accessibility label, menu structure, or dialog structure. The selectors in the script will need to be updated.

## Contributing

Issues and pull requests are welcome. If Facebook changes its DOM, include the relevant non-sensitive HTML structure or accessibility attributes when reporting a selector breakage. Do not post session cookies, access tokens, authentication headers, or other private account credentials.

## Development assistance

This project was created by **KuyaWin** with development assistance from **ChatGPT by OpenAI (GPT-5.6 Sol)**. ChatGPT assisted with reviewing the supplied Facebook DOM structure, designing safer selectors, structuring the selection workflow, implementing the dry-run and sequential processing behavior, and preparing the repository documentation and userscript packaging.

## License

Licensed under the **MIT License**. See [`LICENSE`](LICENSE) for details.
