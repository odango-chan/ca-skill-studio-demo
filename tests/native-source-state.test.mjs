import test from "node:test";
import assert from "node:assert/strict";
import { registerNativeSourceState } from "../experiments/ide-host/vscode/src/native-source-state.mjs";

function harness(savedMode) {
  const commands = new Map();
  const preferences = new Map(savedMode ? [["skillStudio.workspaceMode", savedMode]] : []);
  const procedure = {
    uri: { path: "/skills/demo/assurance/procedure.yaml", toString() { return this.path; } },
    version: 4, isDirty: true, isClosed: false,
  };
  const contract = {
    uri: { path: "/skills/demo/assurance/contract.yaml", toString() { return this.path; } },
    version: 7, isDirty: true, isClosed: false,
  };
  const procedureEditor = { document: procedure, selection: { anchor: 3 }, viewColumn: 1 };
  const contractEditor = { document: contract, selection: { anchor: 9 }, viewColumn: 1 };
  let onEditor;
  const vscode = {
    ViewColumn: { One: 1 },
    Uri: { parse: value => ({ toString: () => value }) },
    workspace: { textDocuments: [procedure, contract] },
    window: {
      activeTextEditor: procedureEditor,
      visibleTextEditors: [procedureEditor],
      onDidChangeActiveTextEditor(listener) {
        onEditor = listener;
        return { dispose() { onEditor = undefined; } };
      },
    },
    commands: {
      registerCommand(id, handler) {
        commands.set(id, handler);
        return { dispose() {} };
      },
    },
  };
  const context = {
    globalState: {
      get: key => preferences.get(key),
      update: async (key, value) => preferences.set(key, value),
    },
    subscriptions: [],
  };
  const state = registerNativeSourceState(vscode, context);
  return {
    commands, preferences, vscode, procedure, contract, procedureEditor, contractEditor, state,
    activateEditor(editor) {
      vscode.window.activeTextEditor = editor;
      vscode.window.visibleTextEditors = editor ? [editor] : [];
      onEditor?.(editor);
    },
    emitEditorEvent(editor) { onEditor?.(editor); },
  };
}

test("native Source is always the default and obsolete saved AI mode is ignored", async () => {
  const host = harness("ai");
  assert.equal(await host.state.restore(), false);
  assert.equal(host.commands.has("skillStudio.openAiAuthoring"), false);
  assert.equal(host.commands.has("skillStudio.openConsole"), false);
  assert.equal(host.preferences.get("skillStudio.workspaceMode"), "ai");
  assert.equal(host.commands.has("skillStudio.internal.workspaceModeDiagnostics"), false);
  const diagnostics = host.commands.get("skillStudio.internal.nativeSourceDiagnostics")();
  assert.equal(diagnostics.sourceEditor.uri, host.procedure.uri.toString());
});

test("native Source tracking follows normal file navigation", async () => {
  const host = harness(undefined);
  await host.state.restore();
  host.activateEditor(host.contractEditor);
  const diagnostics = host.commands.get("skillStudio.internal.nativeSourceDiagnostics")();
  assert.equal(diagnostics.nativeShellBridgeSeen, false);
  assert.equal(diagnostics.sourceEditor.uri, host.contract.uri.toString());
  assert.equal(diagnostics.sourceEditor.dirty, true);
});

test("Theia current Source URI overrides stale VS Code active-editor state", async () => {
  const host = harness(undefined);
  await host.state.restore();
  assert.equal(await host.commands.get("skillStudio.internal.nativeSourceActivated")(
    host.contract.uri.toString()), true);
  host.emitEditorEvent(host.procedureEditor);
  const diagnostics = host.commands.get("skillStudio.internal.nativeSourceDiagnostics")();
  assert.equal(diagnostics.nativeShellBridgeSeen, true);
  assert.equal(diagnostics.nativeShellSourceUri, host.contract.uri.toString());
  assert.equal(diagnostics.sourceEditor.uri, host.contract.uri.toString());
  assert.equal(diagnostics.activeTextEditor.uri, host.procedure.uri.toString());
});

test("native Source sync never reopens a missing dirty TextDocument from disk", async () => {
  const host = harness(undefined);
  await host.state.restore();
  assert.equal(await host.commands.get("skillStudio.internal.nativeSourceActivated")(
    "file:///skills/demo/assurance/missing.yaml"), false);
  const diagnostics = host.commands.get("skillStudio.internal.nativeSourceDiagnostics")();
  assert.equal(diagnostics.nativeShellBridgeSeen, false);
  assert.equal(diagnostics.sourceEditor.uri, host.procedure.uri.toString());
});
