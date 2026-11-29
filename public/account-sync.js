(function () {
  "use strict";
  let options = null, client = null, user = null, status = "offline", mode = "signin";
  let timer = null, lastLoadedUser = null, suppressSave = false, ready = Promise.resolve(), ui = null;
  function byId(id) { return document.getElementById(id); }
  function showMessage(text, isError) {
    if (!ui) return;
    ui.message.textContent = text || "";
    ui.message.classList.toggle("is-error", Boolean(isError));
  }
  function accountLabel() {
    if (!client) return "Sign in";
    if (!user) return "Sign in";
    if (status === "syncing") return "Syncing…";
    if (status === "error") return "Sync issue";
    return "My account";
  }
  function updateButton() {
    if (!ui) return;
    ui.button.textContent = accountLabel();
    ui.button.title = user ? "Manage your account and saved data" : "Sign in or create an account to sync your data";
  }
  function updateForm() {
    if (!ui) return;
    const signedIn = Boolean(user), recovery = mode === "recovery";
    ui.form.hidden = !client;
    ui.setup.hidden = Boolean(client);
    ui.title.textContent = recovery ? "Choose a new password" : signedIn ? "Account connected" : mode === "signup" ? "Create your account" : "Save across devices";
    ui.copy.textContent = recovery ? "Choose a new password for this account." : signedIn ? "Signed in as " + user.email + ". Your changes sync to this account when online." : mode === "signup" ? "Create an account with your email. You may need to confirm it before signing in." : "Sign in to load your saved " + options.label + " and sync future changes.";
    ui.emailField.hidden = signedIn || recovery;
    ui.email.required = !signedIn && !recovery;
    ui.passwordField.hidden = signedIn && !recovery;
    ui.password.required = !signedIn || recovery;
    ui.password.autocomplete = mode === "signup" || recovery ? "new-password" : "current-password";
    ui.passwordLabel.textContent = recovery ? "New password" : "Password";
    ui.submit.hidden = signedIn && !recovery;
    ui.submit.textContent = recovery ? "Update password" : mode === "signup" ? "Create account" : "Sign in";
    ui.toggle.hidden = signedIn || recovery;
    ui.toggle.textContent = mode === "signin" ? "Create account" : "Use existing account";
    ui.forgot.hidden = signedIn || mode !== "signin";
    ui.sync.hidden = !signedIn;
    ui.signOut.hidden = !signedIn;
    updateButton();
  }
  function createStyles() {
    if (document.getElementById("app-account-styles")) return;
    const style = document.createElement("style");
    style.id = "app-account-styles";
    style.textContent = ".app-account-trigger{min-height:44px;display:inline-flex;align-items:center;justify-content:center;margin-left:auto;padding:0 14px;border:1px solid #59756b;border-radius:999px;background:#1e392e;color:#f3fff7;font:600 12px/1.2 system-ui,sans-serif;white-space:nowrap;cursor:pointer}.app-account-trigger:hover{background:#294a3c}.app-account-dialog{width:min(430px,calc(100% - 28px));max-height:92vh;padding:0;overflow:auto;border:1px solid #d8e4dc;border-radius:18px;background:#fff;color:#1d3026;box-shadow:0 24px 70px #101e1833;font:14px/1.5 system-ui,sans-serif}.app-account-dialog::backdrop{background:#07120ccc;backdrop-filter:blur(4px)}.app-account-card{padding:22px}.app-account-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.app-account-kicker{color:#62786b;font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase}.app-account-head h2{margin:5px 0 0;font-size:22px;letter-spacing:-.6px}.app-account-close{width:44px;height:44px;border:1px solid #dce5de;border-radius:11px;background:#fff;color:#4a5b50;font-size:22px;cursor:pointer}.app-account-copy{margin:11px 0 17px;color:#617267;font-size:12px}.app-account-form{display:grid;gap:12px}.app-account-form[hidden],.app-account-setup[hidden],.app-account-field[hidden],.app-account-form [hidden]{display:none!important}.app-account-field{display:grid;gap:6px;color:#405548;font-size:12px;font-weight:600}.app-account-field input{width:100%;min-height:46px;padding:0 12px;border:1px solid #cbd8cf;border-radius:10px;background:#fff;color:#1d3026;font:14px system-ui,sans-serif}.app-account-message{margin:0;color:#287653;font-size:12px;line-height:1.5}.app-account-message:empty{display:none}.app-account-message.is-error{color:#a33d32}.app-account-actions{display:flex;flex-wrap:wrap;gap:8px;padding-top:13px;border-top:1px solid #e5ece7}.app-account-actions button,.app-account-links button{min-height:44px;padding:0 13px;border:1px solid #d0ddd4;border-radius:10px;background:#fff;color:#30493a;font:600 12px system-ui,sans-serif;cursor:pointer}.app-account-actions .app-account-primary{border-color:#28684a;background:#28684a;color:#fff}.app-account-links{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:9px}.app-account-links button{border-color:transparent;background:transparent;color:#28684a}.app-account-setup{padding:13px;border:1px solid #ead9aa;border-radius:11px;background:#fff9e8;color:#6b5524;font-size:12px;line-height:1.55}.app-account-setup p{margin:4px 0 0}@media(max-width:600px){.app-account-trigger{padding:0 10px;font-size:10px}.app-account-dialog{width:calc(100% - 20px)}.app-account-card{padding:18px}}";
    document.head.append(style);
  }
  function createUi() {
    createStyles();
    const button = document.createElement("button");
    button.type = "button";
    button.className = "app-account-trigger";
    button.textContent = "Sign in";
    const host = document.querySelector(options.slotSelector || options.headerSelector || "header");
    if (host) {
      const before = options.beforeSelector ? host.querySelector(options.beforeSelector) : null;
      if (before) host.insertBefore(button, before);
      else host.append(button);
    } else {
      button.style.position = "fixed";
      button.style.zIndex = "1000";
      button.style.top = "14px";
      button.style.right = "14px";
      document.body.append(button);
    }
    const dialog = document.createElement("dialog");
    dialog.id = "appAccountDialog";
    dialog.className = "app-account-dialog";
    dialog.setAttribute("aria-labelledby", "appAccountTitle");
    dialog.innerHTML = '<div class="app-account-card"><div class="app-account-head"><div><span class="app-account-kicker">Optional cloud sync</span><h2 id="appAccountTitle">Save across devices</h2></div><button class="app-account-close" type="button" aria-label="Close">×</button></div><p id="appAccountCopy" class="app-account-copy"></p><div id="appAccountSetup" class="app-account-setup" hidden><b>Cloud sync is not connected.</b><p>Contact the app owner to finish the Supabase setup.</p></div><form id="appAccountForm" class="app-account-form" hidden><label id="appAccountEmailField" class="app-account-field">Email address<input id="appAccountEmail" type="email" autocomplete="email" required></label><label id="appAccountPasswordField" class="app-account-field"><span id="appAccountPasswordLabel">Password</span><input id="appAccountPassword" type="password" minlength="8" autocomplete="current-password" required></label><p id="appAccountMessage" class="app-account-message" role="status" aria-live="polite"></p><div class="app-account-actions"><button id="appAccountSubmit" class="app-account-primary" type="submit">Sign in</button><button id="appAccountToggle" type="button">Create account</button></div><div class="app-account-links"><button id="appAccountForgot" type="button">Forgot password?</button><button id="appAccountSync" type="button" hidden>Save now</button><button id="appAccountSignOut" type="button" hidden>Sign out</button></div></form></div>';
    document.body.append(dialog);
    ui = {
      button, dialog, title: byId("appAccountTitle"), copy: byId("appAccountCopy"), setup: byId("appAccountSetup"),
      form: byId("appAccountForm"), emailField: byId("appAccountEmailField"), email: byId("appAccountEmail"),
      passwordField: byId("appAccountPasswordField"), password: byId("appAccountPassword"), passwordLabel: byId("appAccountPasswordLabel"),
      message: byId("appAccountMessage"), submit: byId("appAccountSubmit"), toggle: byId("appAccountToggle"),
      forgot: byId("appAccountForgot"), sync: byId("appAccountSync"), signOut: byId("appAccountSignOut")
    };
    button.addEventListener("click", () => { showMessage(""); updateForm(); dialog.showModal(); });
    dialog.querySelector(".app-account-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    ui.form.addEventListener("submit", submitAuth);
    ui.toggle.addEventListener("click", () => { mode = mode === "signin" ? "signup" : "signin"; showMessage(""); updateForm(); });
    ui.forgot.addEventListener("click", resetPassword);
    ui.sync.addEventListener("click", saveNow);
    ui.signOut.addEventListener("click", signOut);
  }
  function parseLocalStorage() {
    if (!options.storageKey) return null;
    try { const raw = localStorage.getItem(options.storageKey); return raw === null ? null : JSON.parse(raw); }
    catch (error) { return null; }
  }
  async function readLocal() {
    if (typeof options.readState === "function") return await options.readState();
    return parseLocalStorage();
  }
  function hasLocalData(data) {
    if (typeof options.hasLocalData === "function") return Boolean(options.hasLocalData(data));
    return data !== null && data !== undefined;
  }
  function stable(value) {
    if (value === null || value === undefined) return String(value);
    if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
    if (typeof value === "object") return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + stable(value[key])).join(",") + "}";
    return JSON.stringify(value);
  }
  async function writeLocal(data, incomingUser) {
    suppressSave = true;
    try {
      if (typeof options.writeState === "function") await options.writeState(data, incomingUser, client);
      else if (options.storageKey) localStorage.setItem(options.storageKey, JSON.stringify(data));
      if (typeof options.onStateLoaded === "function") await options.onStateLoaded(data, incomingUser, client);
      window.dispatchEvent(new CustomEvent("app-account-state-loaded", { detail: { appId: options.appId, state: data } }));
    } finally { suppressSave = false; }
  }
  async function cloudRow(userId) {
    const result = await client.from("user_app_state").select("app_state,updated_at").eq("user_id", userId).eq("app_id", options.appId).maybeSingle();
    if (result.error) throw result.error;
    return result.data;
  }
  async function reconcile(incomingUser) {
    status = "syncing";
    updateButton();
    try {
      const row = await cloudRow(incomingUser.id);
      const local = await readLocal();
      const localExists = hasLocalData(local);
      if (row && localExists && stable(local) !== stable(row.app_state)) {
        const keepLocal = window.confirm("This device and your account have different " + options.label + " data. Choose OK to replace the cloud copy with this device's data. Choose Cancel to load the cloud copy here.");
        if (keepLocal) { const saved = await saveNow(); if (!saved) throw new Error("Cloud save failed"); }
        else await writeLocal(row.app_state, incomingUser);
      } else if (row) {
        await writeLocal(row.app_state, incomingUser);
      } else if (localExists) {
        await saveNow();
      } else {
        showMessage("Signed in. Your " + options.label + " data will sync when you make changes.");
      }
      status = "saved";
      updateButton();
    } catch (error) {
      lastLoadedUser = null;
      status = "error";
      updateButton();
      showMessage("Sign-in worked, but cloud data could not load. Your local data is still here. Check the Supabase database setup.", true);
    }
  }
  async function handleAuthEvent(event, session) {
    user = session && session.user ? session.user : null;
    if (!user) {
      lastLoadedUser = null;
      status = "offline";
      updateButton();
      updateForm();
      window.dispatchEvent(new CustomEvent("app-account-change", { detail: { appId: options.appId, user: null } }));
      return;
    }
    updateButton();
    if (event === "PASSWORD_RECOVERY") {
      mode = "recovery";
      if (ui && !ui.dialog.open) ui.dialog.showModal();
      showMessage("Choose a new password for your account.");
      updateForm();
    }
    if (lastLoadedUser !== user.id && ["INITIAL_SESSION", "SIGNED_IN", "PASSWORD_RECOVERY"].includes(event)) {
      lastLoadedUser = user.id;
      await reconcile(user);
    }
    window.dispatchEvent(new CustomEvent("app-account-change", { detail: { appId: options.appId, user } }));
  }
  async function saveNow() {
    if (!client || !user) return false;
    if (timer) { clearTimeout(timer); timer = null; }
    status = "syncing";
    updateButton();
    try {
      let state = await readLocal();
      if (state === null || state === undefined) { status = "saved"; updateButton(); showMessage("There are no saved changes to sync yet."); return true; }
      if (typeof options.prepareCloudState === "function") state = await options.prepareCloudState(state, user, client);
      const result = await client.from("user_app_state").upsert({
        user_id: user.id,
        app_id: options.appId,
        app_state: state,
        updated_at: new Date().toISOString()
      }, { onConflict: "user_id,app_id" });
      if (result.error) throw result.error;
      status = "saved";
      updateButton();
      showMessage("Your " + options.label + " data is saved to your account and remains on this device.");
      return true;
    } catch (error) {
      status = "error";
      updateButton();
      showMessage("Cloud save failed. Your data is still on this device; check the connection and storage setup.", true);
      return false;
    }
  }
  function scheduleSave() {
    if (!client || !user || suppressSave) return;
    clearTimeout(timer);
    status = "syncing";
    updateButton();
    timer = setTimeout(saveNow, 900);
  }
  function watchLocalStorage() {
    if (!options.storageKey || !window.Storage || window.Storage.prototype.__appAccountWrapped) return;
    const originalSet = Storage.prototype.setItem;
    const originalRemove = Storage.prototype.removeItem;
    Storage.prototype.setItem = function (key, value) {
      originalSet.call(this, key, value);
      if (this === window.localStorage && key === options.storageKey) scheduleSave();
    };
    Storage.prototype.removeItem = function (key) {
      originalRemove.call(this, key);
      if (this === window.localStorage && key === options.storageKey) scheduleSave();
    };
    Storage.prototype.__appAccountWrapped = true;
  }
  async function submitAuth(event) {
    event.preventDefault();
    if (!client) return;
    const email = ui.email.value.trim(), password = ui.password.value;
    ui.submit.disabled = true;
    try {
      if (mode === "recovery") {
        const result = await client.auth.updateUser({ password });
        if (result.error) throw result.error;
        mode = "signin";
        updateForm();
        showMessage("Password updated. You are signed in.");
        return;
      }
      if (mode === "signup") {
        const result = await client.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + window.location.pathname } });
        if (result.error) throw result.error;
        showMessage(result.data.session ? "Account created. Loading your saved data…" : "Check your email to confirm your account, then sign in here.");
        return;
      }
      const result = await client.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      showMessage("Signed in. Loading your saved data…");
    } catch (error) {
      showMessage(error.message || "Sign-in failed. Try again.", true);
    } finally { ui.submit.disabled = false; }
  }
  async function resetPassword() {
    const email = ui.email.value.trim();
    if (!email) { showMessage("Enter your email address first.", true); ui.email.focus(); return; }
    const result = await client.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname });
    if (result.error) showMessage(result.error.message, true);
    else showMessage("If this email has an account, a password reset link is on its way.");
  }
  async function signOut() {
    if (timer) await saveNow();
    const result = await client.auth.signOut();
    if (result.error) showMessage("Sign out failed. Try again.", true);
    else showMessage("Signed out. Your local copy remains on this device.");
  }
  function init(nextOptions) {
    if (options) { options = nextOptions; return { ready, getUser: () => user, getClient: () => client, syncNow: saveNow, scheduleSave }; }
    options = nextOptions;
    createUi();
    watchLocalStorage();
    if (window.supabase && window.supabase.createClient && window.FLOWCUE_SUPABASE_URL && window.FLOWCUE_SUPABASE_KEY) {
      client = window.supabase.createClient(window.FLOWCUE_SUPABASE_URL, window.FLOWCUE_SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      client.auth.onAuthStateChange((event, session) => { setTimeout(() => handleAuthEvent(event, session), 0); });
      ready = client.auth.getSession().then(async (result) => {
        if (result.error) throw result.error;
        await handleAuthEvent("INITIAL_SESSION", result.data.session);
      }).catch(() => { status = "error"; updateButton(); });
    } else {
      ready = Promise.resolve();
    }
    updateForm();
    return { ready, getUser: () => user, getClient: () => client, syncNow: saveNow, scheduleSave };
  }
  window.AppAccount = { init, getUser: () => user, getClient: () => client, syncNow: saveNow, scheduleSave };
})();