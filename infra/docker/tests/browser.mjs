import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

// Chrome DevTools Protocol avoids adding browser dependencies to the applications.
export async function browserSmoke({ base, email, password, conversationId, fixtureChat = false, cloudDemo = false }) {
  const checks = [];
  const route = '/chat/' + (conversationId ?? randomUUID());
  const profile = await mkdtemp(join(tmpdir(), 'giga-browser-smoke-'));
  const chrome = spawn(process.env.CHROME_BIN ?? 'google-chrome', [
    '--headless=new', '--no-sandbox', '--disable-dev-shm-usage',
    '--no-first-run', '--disable-background-networking',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'], detached: process.platform !== 'win32' });
  let socket;
  try {
    const endpoint = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Chrome startup timed out')), 20000);
      chrome.once('error', () => { clearTimeout(timer); reject(new Error('Chrome executable unavailable')); });
      let text = '';
      chrome.stderr.on('data', chunk => {
        text += chunk;
        const match = text.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match) { clearTimeout(timer); resolve(match[1]); }
      });
    });
    const debugOrigin = endpoint.replace('ws:', 'http:').split('/devtools/')[0];
    const targets = await (await fetch(debugOrigin + '/json/list')).json();
    const target = targets.find(item => item.type === 'page');
    assert.ok(target, 'Chrome page target exists');
    socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', () => reject(new Error('Chrome protocol connection failed')), { once: true });
    });
    let nextId = 0;
    const pending = new Map();
    socket.addEventListener('message', event => {
      const response = JSON.parse(String(event.data));
      const waiter = pending.get(response.id);
      if (waiter) {
        clearTimeout(waiter.timer); pending.delete(response.id);
        response.error ? waiter.reject(new Error('Chrome protocol command failed')) : waiter.resolve(response.result);
      }
    });
    function send(method, params = {}) {
      const id = ++nextId;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { pending.delete(id); reject(new Error('Chrome command timed out')); }, 15000);
        pending.set(id, { resolve, reject, timer });
        socket.send(JSON.stringify({ id, method, params }));
      });
    }
    async function evaluate(expression) {
      const result = await send('Runtime.evaluate', { expression: '(async () => (' + expression + '))()', returnByValue: true, awaitPromise: true });
      assert.ok(!result.exceptionDetails, 'Browser script executes successfully');
      return result.result.value;
    }
    async function waitFor(expression, label) {
      const deadline = Date.now() + 20000;
      while (Date.now() < deadline) {
        try { if (await evaluate(expression)) return; } catch {}
        await delay(150);
      }
      throw new Error('Browser timed out: ' + label);
    }
    const query = selector => 'document.querySelector(' + JSON.stringify(selector) + ')';
    const byTest = id => '[data-testid="' + id + '"]';
    const text = expression => expression + '?.textContent?.trim()';
    const buttonText = (label, parent = 'document') =>
      '[...' + parent + '.querySelectorAll("button")].find(button => button.textContent.trim() === ' +
      JSON.stringify(label) + ' && !button.disabled && button.getClientRects().length > 0)';
    const buttonByLabel = label =>
      '[...document.querySelectorAll("button[aria-label]")].find(button => button.getAttribute("aria-label") === ' +
      JSON.stringify(label) + ' && !button.disabled && button.getClientRects().length > 0)';
    const locationIs = path => 'location.pathname === ' + JSON.stringify(path);
    async function click(expression, label) {
      await waitFor('!!(' + expression + ')', label);
      await evaluate('(' + expression + ').click()');
    }
    async function fill(selector, value) {
      const field = query(selector);
      await waitFor('!!' + field + ' && !' + field + '.disabled', selector + ' is editable');
      // Real keyboard insertion triggers the same input event as user typing in controlled fields.
      await evaluate('(' + field + '.focus(), ' + field + '.select())');
      await send('Input.insertText', { text: value });
    }
    async function select(selector, value) {
      const field = query(selector);
      await waitFor('!!' + field + ' && !' + field + '.disabled', selector + ' is selectable');
      await evaluate('(' + field + '.value = ' + JSON.stringify(value) + ', ' + field + '.dispatchEvent(new Event("change", { bubbles: true })))');
    }
    async function goto(path, ready, label) {
      // Navigate through a blank page so same-route calls exercise browser reload and session restoration.
      await send('Page.navigate', { url: 'about:blank' });
      await waitFor('location.href === "about:blank"', 'intermediate page');
      await send('Page.navigate', { url: base + path });
      await waitFor(ready, label);
    }
    const signedIn = '!!' + query('.g-avatar, button[aria-label="Account menu"]');
    const loginReady = locationIs('/login') + ' && !!' + query('#email');
    const sessionStatus = '(await fetch("/api/v1/auth/me", { cache: "no-store" })).status';

    async function signIn() {
      await fill('#email', email);
      await fill('#password', password);
      await click(query('button[type="submit"]:not(:disabled)'), 'submit login form');
      await waitFor('!(' + locationIs('/login') + ') && ' + signedIn, 'real login completes');
      assert.equal(await evaluate(sessionStatus), 200, 'Browser sends real session cookie');
    }
    async function viewport(width, height) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    }
    await send('Page.enable');
    await viewport(1440, 900);
    await send('Page.navigate', { url: base + route });
    await waitFor(loginReady, 'protected deep link redirects to login');
    assert.equal(await evaluate('localStorage.getItem("giga_api_mode")'), null, 'Built application removes the retired API selector');
    assert.equal(await evaluate('!!' + query('.g-mode')), false, 'Built application has no API source switch');
    assert.equal(await evaluate(sessionStatus), 401, 'Protected route starts with no session');
    checks.push('real-only startup', 'protected deep link');

    if (fixtureChat) {
      await click(buttonText('Create account'), 'registration form opens');
      await fill('#displayName', 'Browser smoke');
      await fill('#email', email);
      await fill('#password', password);
      await click(query('button[type="submit"]:not(:disabled)'), 'submit registration form');
      await waitFor('!' + query('#displayName') + ' && ' + loginReady, 'registration returns to login');
      checks.push('form registration');
    }
    await signIn();
    assert.equal(await evaluate('document.cookie.includes("giga_session")'), false, 'HttpOnly session is inaccessible to browser JavaScript');
    checks.push('form login', 'HttpOnly cookie');

    if (fixtureChat) {
      async function createChat() {
        const beforeCreate = await evaluate('location.pathname');
        await click(buttonText('New Chat'), 'create chat from sidebar');
        await waitFor('location.pathname.startsWith("/chat/") && !(' + locationIs(beforeCreate) + ') && ' + signedIn, 'created conversation is selected');
        return evaluate('location.pathname');
      }
      const model = '[aria-label="Select model"]';
      const reasoning = '[aria-label="Reasoning effort"]';
      const composer = 'textarea[aria-label="Message Giga"]';
      const sendButton = 'button[aria-label="Send Message"]:not(:disabled)';
      const stopButton = 'button[aria-label="Stop Generating"]:not(:disabled)';
      const assistant = '.g-message--assistant .g-message-content';
      const contents = '[...document.querySelectorAll(' + JSON.stringify(assistant) + ')].at(-1)';
      const generationStatus = query('[aria-label="Latest turn controls"] [role="status"]');
      const reply = JSON.stringify('Deterministic Docker fixture.');

      // Exercise the built full App's first-send route transition, without a
      // pre-created conversation that would hide boundary remount regressions.
      await goto('/chat', signedIn + ' && !!' + query(composer), 'fresh account opens blank Chat');
      await waitFor('document.body.textContent.includes(\'No discussions yet. Click "New Chat" to begin.\')', 'fresh account has no conversations');
      await waitFor(query(model) + '?.value === "giga-chat-default"', 'default model is selected');
      await select(model, 'giga-chat-reasoning-fixture');
      await waitFor('!!' + query(reasoning + ' option[value="high"]') + ' && !' + query(reasoning + ' option[value="medium"]'), 'reasoning options match model capabilities');
      await select(reasoning, 'high');
      await waitFor(query(reasoning) + '?.value === "high"', 'select supported reasoning');

      await fill(composer, 'First browser fixture prompt');
      await click(query(sendButton), 'send first message');
      await waitFor('location.pathname.startsWith("/chat/")', 'first send creates and selects a conversation');
      const created = await evaluate('location.pathname');
      await waitFor(text(contents) + ' === "Deterministic" && !!' + query(stopButton), 'first delta renders while streaming');
      await waitFor(text(contents) + ' === ' + reply + ' && !' + query(stopButton), 'first response completes');
      await waitFor(text(generationStatus) + ' === "completed"', 'first turn reaches a durable terminal state');
      await goto(created, locationIs(created) + ' && ' + text(contents) + ' === ' + reply, 'first-send response survives a real browser reload');
      assert.equal(await evaluate('document.querySelectorAll(".g-message--user").length'), 1, 'Reload restores the first user turn');
      assert.equal(await evaluate('document.querySelectorAll(".g-message--assistant").length'), 1, 'Reload restores one complete first response');
      checks.push('fresh-account first-send route transition and persisted reload');

      await select(model, 'giga-chat-default');
      await waitFor('(!' + query(reasoning) + ' || ' + query(reasoning) + '.disabled) && !' + query(reasoning + ' option[value="high"]'), 'model without reasoning support cannot request it');
      await fill(composer, 'Second browser fixture prompt');
      await click(query(sendButton), 'send second message');
      await waitFor(text(contents) + ' === "Deterministic" && !!' + query(stopButton), 'second turn starts with a partial response');
      await click(query(stopButton), 'stop active generation');
      await waitFor(text(generationStatus) + ' === "Response stopped by user"', 'stop reaches a durable terminal state');
      await click(buttonText('Retry', query('[aria-label="Latest turn controls"]')), 'retry stopped response');
      await waitFor(text(contents) + ' === ' + reply + ' && ' + text(generationStatus) + ' === "completed"', 'retry completes');
      await click(buttonText('Regenerate', query('[aria-label="Latest turn controls"]')), 'regenerate completed response');
      const versions = query('[aria-label="Latest turn controls"] details > summary');
      await waitFor(text(versions) + ' === "Previous completed answers" && ' + text(generationStatus) + ' === "completed"', 'regeneration produces a second completed variant');
      await goto(created, locationIs(created) + ' && ' + text(contents) + ' === ' + reply, 'chat messages survive a real browser reload');
      assert.equal(await evaluate('document.querySelectorAll(".g-message--user").length'), 2, 'Reload restores both user turns');
      checks.push('new conversation', 'incremental SSE', 'multi-turn history', 'model and reasoning', 'Stop', 'Retry', 'Regenerate', 'persisted chat reload');

      for (const [width, height] of [[320, 568], [390, 844], [1440, 900]]) {
        await viewport(width, height);
        const layout = await evaluate(`(() => {
          const box = selector => document.querySelector(selector).getBoundingClientRect();
          return {
            fits: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
            rowsSeparated: box('.g-composer-input').bottom <= box('.g-composer-controls').top &&
              box('.g-composer-controls').bottom <= box('.g-composer-skills > summary').top,
            actionHeight: box('[aria-label="Send Message"]').height,
          };
        })()`);
        assert.ok(layout.fits && layout.rowsSeparated && layout.actionHeight >= 44,
          `Composer controls fit without overlap at ${width}x${height}`);
      }
      await viewport(1440, 900);
      checks.push('composer layout at 320, 390 and 1440 pixels');

      await fill(composer, 'Browser fixture rate limit');
      await click(query(sendButton), 'send a fixture request that the provider rate-limits');
      await waitFor(text(generationStatus) + ' === "failed" && !!' + query('[role="alert"]'), 'provider error reaches a durable failed state and is shown inline');
      assert.equal(await evaluate('document.body.textContent.includes("Fixture internal provider diagnostic")'), false, 'Provider diagnostics stay private');
      checks.push('fixture provider rate-limit recovery feedback');

      if (cloudDemo) {
        const input = '[role="dialog"] input';
        const activeTitle = query('.g-history-title[aria-current="page"]');
        await waitFor('!!' + activeTitle, 'active conversation appears in history');
        const beforeRename = await evaluate(text(activeTitle));
        await click(buttonByLabel('Rename ' + beforeRename), 'rename active conversation');
        await fill(input, 'Renamed browser discussion');
        await click(buttonText('Save name', query('[role="dialog"]')), 'save conversation name');
        await waitFor(text(activeTitle) + ' === "Renamed browser discussion"', 'conversation title is updated');
        await goto(created, locationIs(created) + ' && ' + text(activeTitle) + ' === "Renamed browser discussion"', 'conversation name survives reload');
        checks.push('rename conversation');
      }

      const search = 'input[aria-label="Search conversations"]';
      const activeTitle = query('.g-history-title[aria-current="page"]');
      await waitFor('!!' + activeTitle, 'active conversation remains in history');
      const title = await evaluate(text(activeTitle));
      await fill(search, 'no-browser-fixture-match');
      await waitFor('!' + activeTitle, 'history search excludes the active title');
      await fill(search, title);
      await waitFor(text(activeTitle) + ' === ' + JSON.stringify(title), 'history search finds the active title');
      await click(buttonByLabel('Delete ' + title), 'open delete confirmation');
      await click(buttonText('Delete Permanently', query('[role="dialog"]')), 'confirm conversation deletion');
      await waitFor(locationIs('/chat'), 'deleting active conversation returns to chat');
      assert.equal(await evaluate('(await fetch("/api/v1" + ' + JSON.stringify(created.replace('/chat/', '/conversations/')) + ')).status'), 404, 'Deleted conversation is gone from persistence');
      checks.push('conversation search', 'confirmed conversation deletion');

      const test = id => query(byTest(id));
      await goto('/skills', '!!' + test('create-skill-button'), 'Skills library loads');
      await click(test('create-skill-button'), 'open custom Skill creation');
      await fill(byTest('skill-title-input'), 'Browser fixture skill');
      await fill(byTest('skill-description-input'), 'Browser smoke validation skill instructions');
      await fill(byTest('skill-instructions-input'), 'Use a concise summary.');
      await click(test('save-skill-button'), 'save custom Skill');
      const skill = 'browser-fixture-skill';
      await waitFor('!!' + test('skill-card-' + skill), 'created Skill appears in library');
      const toggle = test('toggle-skill-' + skill);
      const install = test('install-skill-' + skill);
      if (await evaluate('!!' + install)) await click(install, 'install custom Skill');
      await waitFor(toggle + '?.getAttribute("aria-checked") === "true"', 'custom Skill is enabled');
      await click(toggle, 'disable custom Skill');
      await waitFor(toggle + '?.getAttribute("aria-checked") === "false"', 'Skill toggle succeeds');
      await goto('/skills', toggle + '?.getAttribute("aria-checked") === "false"', 'Skill toggle persists after reload');
      await viewport(320, 568);
      const skillLayout = await evaluate(`['skills-view', 'skills-grid'].map(id => {
        const element = document.querySelector('[data-testid="' + id + '"]');
        return { id, width: element?.clientWidth ?? 0, scrollWidth: element?.scrollWidth ?? 0 };
      })`);
      assert.ok(skillLayout.every(element => element.width > 0 && element.scrollWidth <= element.width + 2),
        'Populated Skills grid fits a 320 pixel viewport: ' + JSON.stringify(skillLayout));
      await viewport(1440, 900);
      checks.push('populated Skills grid has no nested horizontal overflow');
      if (cloudDemo) {
        await click(toggle, 're-enable the Skill for Chat');
        await waitFor(toggle + '?.getAttribute("aria-checked") === "true"', 'Skill becomes available for Chat selection');
      }
      await click(test('tab-personalization'), 'open Personalization');
      const customization = 'Use concise browser fixture responses.';
      await fill(byTest('pref-instructions-input'), customization);
      await click(test('save-preferences-btn'), 'save custom instructions');
      await waitFor('document.body.textContent.includes("Preferences saved")', 'custom instructions save succeeds');
      await goto('/personalization', test('pref-instructions-input') + '?.value === ' + JSON.stringify(customization), 'custom instructions persist after reload');
      checks.push('create and toggle Skill', 'save and reload custom instructions');

      await goto('/settings', '!!' + test('no-credential-state'), 'provider settings show no saved key');
      const fakeKey = 'browser-fixture-' + randomBytes(12).toString('hex');
      await click(test('empty-add-key-btn'), 'open BYOK credential form');
      await fill(byTest('gemini-api-key-input'), fakeKey);
      await click(test('submit-save-credential-btn'), 'save encrypted fixture credential');
      const hint = JSON.stringify('••••' + fakeKey.slice(-4));
      await waitFor(text(test('masked-credential-hint')) + ' === ' + hint, 'saved credential shows only a masked hint');
      assert.ok(await evaluate('!document.body.textContent.includes(' + JSON.stringify(fakeKey) + ')'), 'Saved credential is never rendered in plaintext');
      const byokRadio = test('radio-mode-byok');
      await click(byokRadio, 'select the user-provided Chat credential');
      await waitFor(byokRadio + '?.checked && !' + byokRadio + '.disabled', 'BYOK preference finishes saving');
      await goto('/chat', '!!' + buttonText('New Chat'), 'return to Chat with the saved BYOK preference');
      await createChat();
      if (cloudDemo) {
        await click(query('details.g-composer-skills > summary'), 'open the Chat Skills picker');
        const checkbox = '[...document.querySelectorAll(".g-composer-skill-option")]' +
          '.find(label => label.querySelector("strong")?.textContent?.trim() === "Browser fixture skill")?.querySelector("input:not(:disabled)")';
        await click(checkbox, 'select the enabled Skill for this chat');
        await waitFor(checkbox + '?.checked', 'the Skill is selected');
      }
      await fill(composer, cloudDemo ? 'Verify browser Chat instructions and credential precedence' : 'Verify browser BYOK selection');
      await click(query(sendButton), 'send a Chat request using stored user preferences');
      const generationState = text(generationStatus);
      await waitFor(generationState + ' === "completed" || ' + generationState + ' === "failed"',
        'fixture Chat request reaches a terminal state');
      const fixtureStatus = await evaluate(generationState);
      const fixtureText = await evaluate(text(contents));
      assert.equal(fixtureStatus, 'completed', `Fixture Chat request failed; rendered assistant text: ${fixtureText}`);
      assert.equal(fixtureText, 'Deterministic Docker fixture.', 'Fixture response text is rendered completely');
      checks.push('persisted BYOK preference used for Chat');
      if (cloudDemo) checks.push('selected Skill and saved personalization reach the provider');
      await goto('/settings', text(test('masked-credential-hint')) + ' === ' + hint + ' && ' + byokRadio + '?.checked', 'BYOK metadata and preference remain after Chat');
      await click(test('validate-key-btn'), 'validate fixture credential');
      await waitFor(text(test('credential-status-badge')) + ' === "Invalid"', 'invalid credential feedback is visible');
      await goto('/settings', text(test('masked-credential-hint')) + ' === ' + hint + ' && ' + text(test('credential-status-badge')) + ' === "Invalid"', 'masked credential and validation status persist');
      await click(test('delete-key-btn'), 'open credential delete confirmation');
      await click(test('confirm-delete-credential-btn'), 'confirm credential removal');
      await waitFor('!!' + test('no-credential-state'), 'saved key is removed');
      checks.push('masked BYOK create and reload', 'invalid BYOK feedback', 'confirmed BYOK removal');

      await viewport(390, 844);
      const drawer = buttonByLabel('Toggle navigation drawer');
      await click(drawer, 'open mobile navigation');
      const mobileNavigation = query('#mobile-navigation');
      await waitFor('!!' + mobileNavigation, 'mobile navigation is visible');
      await evaluate(mobileNavigation + '.querySelector("button").focus()');
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      await waitFor('!' + mobileNavigation, 'Escape closes mobile navigation');
      const theme = 'document.documentElement.dataset.theme';
      const nextTheme = (await evaluate(theme)) === 'dark' ? 'light' : 'dark';
      await click(buttonByLabel('Switch to ' + nextTheme + ' mode'), 'toggle theme from mobile navigation');
      await goto('/settings', '!!' + test('no-credential-state') + ' && ' + theme + ' === ' + JSON.stringify(nextTheme), 'theme persists after reload');
      await viewport(1440, 900);
      checks.push('mobile navigation and keyboard dismissal', 'theme switch and reload');

      // Revoke the browser's own disposable session without changing React auth state.
      const revoke = '(await fetch("/api/v1/auth/logout", { method: "POST" })).status';
      assert.equal(await evaluate(revoke), 204, 'Fixture session was revoked on the server');
      await click(test('nav-skills'), 'request protected Skills after revocation');
      await waitFor(loginReady, 'expired session returns to sign-in');
      await signIn();
      checks.push('session invalidation and sign-in recovery');
    } else {
      await goto(route, locationIs(route) + ' && ' + signedIn, 'authenticated deep link and reload');
      checks.push('authenticated reload');
      if (cloudDemo) {
        const composer = query('textarea[aria-label="Message Giga"]');
        const unavailable = query('.g-chat-capability-error [role="alert"]');
        await waitFor(composer + '?.disabled === true && ' + composer + '?.placeholder === "No streaming model available" && ' +
          text(unavailable) + '?.includes("No streaming models are currently available")',
          'Cloud Demo Chat disabled profile explains why the composer is disabled');
        checks.push('disabled Chat composer');
      }
    }

    if (cloudDemo) {
      assert.equal(await evaluate('!!' + query('button[aria-label="Coding Agent Workspace"]')), true, 'Authenticated Agent control-plane navigation is available');
      await evaluate('localStorage.setItem("giga_api_mode", "mock")');
      await goto('/agent/runs/' + randomUUID(), '!!' + query('[data-testid="agent-run-not-found"]'), 'Unknown Agent deep link shows the authoritative API failure');
      assert.equal(await evaluate('!!' + query('.g-mode')), false, 'Agent cannot switch to synthetic fixtures');
      assert.equal(await evaluate('localStorage.getItem("giga_api_mode")'), null, 'A retired fixture preference is removed on reload');
      const capabilities = await evaluate('(await (await fetch("/api/v1/agent/capabilities", { cache: "no-store" })).json()).capabilities');
      assert.equal(capabilities.runExecution.available, false, 'Cloud run execution stays unavailable');
      assert.equal(capabilities.execute.available, false, 'Execute stays unavailable');
      assert.equal(capabilities.cloudRuntime.available, false, 'No live sandbox runtime is enabled');
      assert.equal(await evaluate('document.body.textContent.includes("React Task Manager")'), false, 'Unknown run does not substitute a workspace fixture');
      checks.push('real Agent deep link', 'retired selector cleanup', 'Cloud Execute capability gates');
    }

    const account = query('button[aria-label="Account menu"]');
    if (await evaluate('!!' + account)) {
      await click(account, 'open account menu');
      assert.equal(await evaluate(sessionStatus), 200, 'Opening the account menu preserves the session');
      await click(buttonText('Sign out'), 'request sign out');
      await click(buttonText('Sign out', query('[role="dialog"]')), 'confirm sign out');
      checks.push('account menu and sign-out confirmation');
    } else {
      await click(query('button[title*="sign out"]'), 'sign out');
    }
    await waitFor(loginReady, 'real logout completes');
    assert.equal(await evaluate(sessionStatus), 401, 'Logout revokes browser session');
    checks.push('logout');
    return { checks };
  } finally {
    socket?.close();
    const exited = chrome.exitCode !== null || chrome.signalCode !== null
      ? Promise.resolve()
      : new Promise(resolve => chrome.once('exit', resolve));
    const signalChrome = signal => {
      try {
        if (process.platform !== 'win32' && chrome.pid) process.kill(-chrome.pid, signal);
        else chrome.kill(signal);
      } catch {}
    };
    if (chrome.exitCode === null && chrome.signalCode === null) signalChrome('SIGTERM');
    await Promise.race([exited, delay(5000)]);
    if (chrome.exitCode === null && chrome.signalCode === null) signalChrome('SIGKILL');
    await Promise.race([exited, delay(5000)]);
    await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 });
  }
}
